const http = require("http");
const { Pool } = require("pg");
const Redis = require("ioredis");
const url = new URL(process.env.DATABASE_URL);
if (process.env.POSTGRES_HOBBY === "1" && url.searchParams.get("sslmode") === "require") {
  url.searchParams.set("uselibpqcompat", "true");
}
const pool = new Pool({ connectionString: url.href });
const redis = process.env.REDIS_URL ? new Redis(process.env.REDIS_URL) : null;
if (redis) redis.on("error", (e) => console.error("redis", e.code || e.message));
http.createServer(async (req, res) => {
  if (req.url === "/health") return res.end("ok");
  const out = { greeting: process.env.APP_GREETING, secret_set: Boolean(process.env.SESSION_SECRET) };
  try {
    const r = await pool.query("select (select count(*) from customers)::int customers, (select count(*) from orders)::int orders, (select sum(cents) from orders)::int cents");
    Object.assign(out, r.rows[0]);
  } catch (e) { out.db_error = e.code || e.message; console.error("db", out.db_error); }
  try { if (redis) out.hits = await redis.incr("hits"); } catch (e) { out.redis_error = e.message; }
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(out) + "\n");
}).listen(process.env.PORT || 3000, "0.0.0.0", () => console.log("listening"));
