export async function runIngest() {
    try {
        console.log("Ingestion started...");

        // Simulate some work (e.g., reading files, calling API)
        await new Promise((resolve) => setTimeout(resolve, 1000));

        console.log("Ingestion completed successfully!");
    } catch (error) {
        console.error("Error during ingestion:", error);
    }
}

// Execute the ingestion function
// runIngest();

// import fs from "fs";
// import path from "path";
// import util from "util";
// import pdfParse from "pdf-parse";
// import dotenv from "dotenv";
// import OpenAI from "openai";
// import { ensureTables, upsertChunk } from "./lib/vector-store.js";

// dotenv.config();

// const readdir = util.promisify(fs.readdir);
// const readFile = util.promisify(fs.readFile);

// const DATA_DIR = path.join(process.cwd(), "data");

// const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
// if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY missing");

// const client = new OpenAI({ apiKey: OPENAI_API_KEY });

// function chunkText(text: string, maxLen = 2000, overlap = 200) {
//   const chunks: string[] = [];
//   let start = 0;
//   while (start < text.length) {
//     const end = Math.min(text.length, start + maxLen);
//     chunks.push(text.slice(start, end));
//     start = end - overlap;
//     if (start < 0) start = 0;
//   }
//   return chunks;
// }

// async function extractTextFromPdf(filePath: string) {
//   const buffer = await readFile(filePath);
//   const data = await pdfParse(buffer);
//   return data.text;
// }

// async function getEmbeddings(texts: string[]) {
//   const model = "text-embedding-3-small";
//   const resp = await client.embeddings.create({
//     model,
//     input: texts,
//   });
//   return resp.data.map((d: any) => d.embedding as number[]);
// }

// export async function ingest() {
//   await ensureTables(1536);

//   const files = await readdir(DATA_DIR);
//   const targets = files.filter((f) => /\.(pdf|txt|md)$/i.test(f));
//   console.log("Files to ingest:", targets);

//   for (const file of targets) {
//     const p = path.join(DATA_DIR, file);
//     console.log("Processing", file);

//     let text = "";
//     if (/\.pdf$/i.test(file)) {
//       text = await extractTextFromPdf(p);
//     } else {
//       text = (await readFile(p, "utf8")).toString();
//     }

//     text = text.replace(/\s+/g, " ").trim();
//     const chunks = chunkText(text, 2000, 400);
//     console.log(` -> split into ${chunks.length} chunks`);

//     const batchSize = 50;
//     for (let i = 0; i < chunks.length; i += batchSize) {
//       const slice = chunks.slice(i, i + batchSize);
//       const embeddings = await getEmbeddings(slice);

//       for (let j = 0; j < slice.length; j++) {
//         const chunkIndex = i + j;
//         await upsertChunk({
//           docId: file,
//           chunkIndex,
//           content: slice[j],
//           embedding: embeddings[j],
//           metadata: { source: file, chunkIndex },
//         });
//       }
//       console.log(`Inserted chunks ${i}..${i + slice.length - 1} for ${file}`);
//     }
//   }
//   console.log("Ingestion complete!");
// }

// // ✅ Run only if this is the entry script
// if (import.meta.url === `file://${process.argv[1]}`) {
//   ingest().catch((err) => {
//     console.error("Ingest error:", err);
//     process.exit(1);
//   });
// }
