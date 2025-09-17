import express from "express";
import morgan from "morgan";
import apiRouter from "./routes/api.js";
import { pool, ensureTables } from "./lib/vector-store.js";
import { runIngest } from "./ingest.js";

const PORT = process.env.PORT ? Number(process.env.PORT) : 4112;

const app = express();
app.use(morgan("dev"));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/api", apiRouter);

app.use(morgan("dev"));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/api", apiRouter);

app.get("/", (_req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

app.listen(PORT, () => {
  console.log(`🌐 REST server running on http://localhost:${PORT}`);

  (async () => {
    try {
      const res = await pool.query("SELECT NOW()");
      console.log("✅ Database connected at:", res.rows[0].now);

      await ensureTables();
      console.log("✅ Tables ready");

      console.log("💡 Running ingestion...");
      runIngest().catch(err => console.error("❌ runIngest error:", err));
    } catch (err) {
      console.error("❌ DB connection failed:", err);
    }
  })();
});

