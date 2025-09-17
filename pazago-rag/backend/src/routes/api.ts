// src/routes/api.ts
import express from "express";
import { spawn } from "child_process";
import path from "path";
import fs from "fs/promises";
import multer from "multer";

const router = express.Router();
const upload = multer({ dest: path.join(process.cwd(), "tmp_uploads") });

import { weatherAgent } from "../mastra/agents/weather-agent.js";
import { berkshireAgent } from "../mastra/agents/berkshire-agent.js"; // new agent


/**
 * Simple in-memory status for ingestion runs.
 * For production you might persist this in DB or a file.
 */
let lastIngest = {
  running: false,
  lastRunAt: null as string | null,
  lastExitCode: null as number | null,
  lastError: null as string | null,
};

router.post("/ingest", async (_req, res) => {
  if (lastIngest.running) {
    return res.status(409).json({ message: "Ingest already running" });
  }

  lastIngest.running = true;
  lastIngest.lastError = null;

  // run the existing script: `npm run ingest`
  const proc = spawn(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "ingest"], {
    cwd: process.cwd(),
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
  });

  let stdout = "", stderr = "";
  proc.stdout.on("data", (d) => (stdout += d.toString()));
  proc.stderr.on("data", (d) => (stderr += d.toString()));

  proc.on("close", (code) => {
    lastIngest.running = false;
    lastIngest.lastRunAt = new Date().toISOString();
    lastIngest.lastExitCode = code ?? null;
    if (code === 0) {
      lastIngest.lastError = null;
    } else {
      lastIngest.lastError = stderr || `exit code ${code}`;
    }
    console.log("Ingest finished:", { code, stderr });
  });

  // Return immediately (ingest runs in background)
  res.json({ message: "Ingestion started", startedAt: new Date().toISOString() });
});

router.get("/ingest/status", (_req, res) => {
  res.json(lastIngest);
});

/**
 * Upload PDFs to /data (your Mastra ingestion can read from data/)
 * Accepts field name `file` (multipart/form-data)
 */
router.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "No file uploaded" });

  const allowed = [".pdf", ".txt", ".md"];
  const destDir = path.join(process.cwd(), "data");
  await fs.mkdir(destDir, { recursive: true });

  const originalName = req.file.originalname || `upload-${Date.now()}`;
  const ext = path.extname(originalName).toLowerCase();
  if (!allowed.includes(ext)) {
    // remove temp file
    await fs.unlink(req.file.path);
    return res.status(400).json({ message: "Only PDF/TXT/MD files allowed" });
  }

  const targetPath = path.join(destDir, originalName);
  await fs.rename(req.file.path, targetPath);

  res.json({ message: "Uploaded", path: `data/${originalName}` });
});

/**
 * /api/query
 * POST { question: string }
 *
 * Uses your Mastra weatherAgent to answer queries.
 */
router.post("/query", async (req, res) => {
  const { question } = req.body;
  if (!question || typeof question !== "string") {
    return res.status(400).json({ message: "`question` is required in body" });
  }

  try {
    //Ask Mastra agent
    const result = await weatherAgent.run({
      input: question,
      stream: false, // if you want to add SSE/WebSocket streaming later, flip this
    });

    return res.json({
      answer: result.output,
      metadata: result.metadata ?? null,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Agent query error:", err);
    return res.status(500).json({
      message: "Error while querying agent",
      error: String(err),
    });
  }
});

router.post("/query/weather", async (req, res) => {
  const { question } = req.body;
  if (!question) return res.status(400).json({ message: "question required" });

  try {
    const result = await weatherAgent.run({ input: question, stream: false });
    return res.json({ answer: result.output, metadata: result.metadata ?? null });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "agent error", error: String(err) });
  }
});

router.post("/query/finance", async (req, res) => {
  const { question } = req.body;
  if (!question) return res.status(400).json({ message: "question required" });

  try {
    // if your Agent API requires a tool call pattern, adapt to it.
    const result = await berkshireAgent.run({ input: question, stream: false });
    return res.json({ answer: result.output, metadata: result.metadata ?? null });
  } catch (err) {
    console.error("finance agent error:", err);
    return res.status(500).json({ message: "agent error", error: String(err) });
  }
});

/**
 * SSE Streaming endpoint for finance queries
 *
 * Client: fetch("/api/query/stream", { method: "POST", body: JSON.stringify({ question }), headers: { 'Content-Type': 'application/json' }})
 * This will keep connection open and send chunks as data: <json>\n\n
 */
router.post("/query/stream", async (req, res) => {
  const { question } = req.body;
  if (!question) return res.status(400).json({ message: "question required" });

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  let closed = false;
  req.on("close", () => {
    closed = true;
  });

  try {
    // Some Mastra/OpenAI libs support streaming with callbacks.
    // Below is a generic pattern: if your Agent supports stream:true and an onDelta callback, use that.

    const streamResult = await berkshireAgent.run({
      input: question,
      stream: true,
      onDelta: (delta: any) => {
        if (closed) return;
        // send progress chunk as SSE
        res.write(`data: ${JSON.stringify({ type: "delta", delta })}\n\n`);
      },
      onFinish: (final: any) => {
        if (closed) return;
        res.write(`data: ${JSON.stringify({ type: "final", final })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
      },
    });

    // If your Agent.run doesn't accept these callbacks, adapt to your actual library's streaming API.
  } catch (err) {
    console.error("stream error", err);
    if (!res.headersSent) {
      res.status(500).json({ message: "stream error", error: String(err) });
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", error: String(err) })}\n\n`);
      res.end();
    }
  }
});

export default router;
