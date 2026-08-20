import { Pinecone } from "@pinecone-database/pinecone";
import { createOpenAI } from "@ai-sdk/openai";
import { embed } from "ai";

const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
const index = pc.index("rsi", process.env.PINECONE_HOST);

const queries = [
  "Dimensions.xlsx Project Program dimension code RSI Business Central",
  "What is the Project/Program field in Business Central for RSI?",
  "RSI dimension PROJECT PROGRAM values setup",
  "BC Table Information Project Program dimension",
];

for (const q of queries) {
  const { embedding } = await embed({
    model: openai.embedding("text-embedding-3-large"),
    value: q,
    providerOptions: { openai: { dimensions: 1024 } },
  });

  const res = await index.query({
    vector: embedding,
    topK: 20,
    includeMetadata: true,
  });

  console.log("\n===", q, "===");
  for (const m of res.matches ?? []) {
    const filename = String(m.metadata?.filename ?? "");
    const text = String(m.metadata?.text ?? "");
    const hit =
      /dimension|project|program|PROJECT|PROGRAM/i.test(text) ||
      /dimension/i.test(filename);
    if (hit) {
      console.log(`\n--- ${m.score?.toFixed(3)} ${filename} ---`);
      console.log(text.slice(0, 3000));
    }
  }
}

// Also filter specifically for Dimensions.xlsx chunks
const { embedding: dimEmbed } = await embed({
  model: openai.embedding("text-embedding-3-large"),
  value: "Dimensions.xlsx Business Central table export",
  providerOptions: { openai: { dimensions: 1024 } },
});

const dimRes = await index.query({
  vector: dimEmbed,
  topK: 30,
  includeMetadata: true,
  filter: { filename: { $eq: "Dimensions.xlsx" } },
});

console.log("\n=== ALL Dimensions.xlsx chunks ===");
for (const m of dimRes.matches ?? []) {
  console.log(`\n--- ${m.score?.toFixed(3)} ---`);
  console.log(String(m.metadata?.text ?? "").slice(0, 4000));
}
