import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL not set in env");
}

// Create a connection pool
export const pool = new Pool({ connectionString: DATABASE_URL });

// Ensure table and extension exist
export async function ensureTables(embeddingDim = 1536) {
  const client = await pool.connect();
  try {
    await client.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS documents (
        id SERIAL PRIMARY KEY,
        doc_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding vector(${embeddingDim}),
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
      );
    `);
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relname = 'idx_documents_embedding'
        ) THEN
          CREATE INDEX idx_documents_embedding ON documents USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
        END IF;
      END$$;
    `);
    console.log("✅ Tables and extensions are ready.");
  } finally {
    client.release();
  }
}

// Insert or update a chunk
export async function upsertChunk(params: {
  docId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
  metadata?: Record<string, any>;
}) {
  const { docId, chunkIndex, content, embedding, metadata } = params;
  const client = await pool.connect();
  try {
    const q = `
      INSERT INTO documents (doc_id, chunk_index, content, embedding, metadata)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const res = await client.query(q, [docId, chunkIndex, content, embedding, metadata ?? {}]);
    return res.rows[0];
  } finally {
    client.release();
  }
}

// Similarity search
export async function similaritySearch(queryEmbedding: number[], k = 5) {
  const client = await pool.connect();
  try {
    const q = `
      SELECT id, doc_id, chunk_index, content, metadata,
        1 - (embedding <#> $1::vector) AS score
      FROM documents
      ORDER BY embedding <#> $1::vector
      LIMIT $2;
    `;
    const res = await client.query(q, [queryEmbedding, k]);
    return res.rows;
  } finally {
    client.release();
  }
}
