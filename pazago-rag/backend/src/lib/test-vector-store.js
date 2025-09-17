// import { pool, ensureTables, upsertChunk, similaritySearch } fro./vector-store.js.js';

// async function testDb() {
//   try {
//     // Test connection
//     const res = await pool.query("SELECT NOW()");
//     console.log("✅ DB connected successfully. Current time:", res.rows[0]);

//     // Ensure tables exist
//     await ensureTables();

//     // Optional: insert a test chunk
//     const testChunk = await upsertChunk({
//       docId: "test-doc",
//       chunkIndex: 0,
//       content: "Hello world, this is a test chunk.",
//       embedding: Array(1536).fill(0).map(() => Math.random()), // random embedding
//       metadata: { source: "unit-test" },
//     });
//     console.log("✅ Test chunk inserted:", testChunk);

//     // Optional: similarity search
//     const results = await similaritySearch(testChunk.embedding, 3);
//     console.log("✅ Similarity search results:", results);

//   } catch (err) {
//     console.error("❌ Test failed:", err);
//   } finally {
//     await pool.end();
//   }
// }

// testDb();

// src/lib/test-db.js
import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error("DATABASE_URL not set");

const pool = new Pool({ connectionString: DATABASE_URL });

async function testDb() {
  try {
    const res = await pool.query("SELECT NOW()");
    console.log("✅ DB connected successfully. Current time:", res.rows[0]);
  } catch (err) {
    console.error("❌ Test failed:", err);
  } finally {
    await pool.end();
  }
}

testDb();

