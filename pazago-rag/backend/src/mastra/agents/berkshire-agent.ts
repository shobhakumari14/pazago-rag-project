import { openai } from "@ai-sdk/openai"; // or use 'openai' package depending on your imports
import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import { LibSQLStore } from "@mastra/libsql";

import { similaritySearch } from "../../../src/lib/vector-store";

// persistent memory store (you already used LibSQLStore earlier)
export const memory = new Memory({
  storage: new LibSQLStore({
    url: "file:../mastra.db", // adapt path; or use Postgres-backed memory if you want
  }),
});

// finance retrieval tool
export async function financeTool(query: string, options?: { k?: number }) {
  // get embedding for query
  const client = new (await import("openai")).default({ apiKey: process.env.OPENAI_API_KEY });
  const model = "text-embedding-3-small";
  const embResp = await client.embeddings.create({ model, input: query });
  const qEmb = embResp.data[0].embedding as number[];

  const results = await similaritySearch(qEmb, options?.k ?? 5);
  // return structured results
  return results.map((r: any) => ({
    score: r.score ?? null,
    content: r.content,
    metadata: r.metadata,
    doc_id: r.doc_id,
    chunk_index: r.chunk_index,
  }));
}

export const berkshireAgent = new Agent({
  name: "Berkshire RAG Agent",
  instructions: `
    You are an expert analyst on Berkshire Hathaway shareholder letters.
    Always ground your answers in the documents retrieved by the vector search.
    Provide citations in this format: [file.pdf#chunk_index]
    If the documents don't contain the answer, say "I don't know based on the documents provided".
    Keep answers concise and cite sources.
  `,
  model: openai("gpt-4o"), // use same pattern as your weatherAgent
  tools: {
    financeTool,
  },
  memory,
});
