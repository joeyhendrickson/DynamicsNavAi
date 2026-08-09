import { Pinecone } from "@pinecone-database/pinecone";
import { env } from "./env";

let pineconeClient: Pinecone | null = null;

function getPinecone(): Pinecone {
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: env.pineconeApiKey() });
  }
  return pineconeClient;
}

export function getPineconeIndex(namespace?: string) {
  const pc = getPinecone();
  const host = env.pineconeHost();
  const base = host
    ? pc.index(env.pineconeIndexName(), host)
    : pc.index(env.pineconeIndexName());
  return namespace ? base.namespace(namespace) : base;
}

export interface KnowledgeChunkMetadata {
  text: string;
  filename: string;
  fileId: string;
  chunkIndex: number;
  [key: string]: string | number | boolean;
}
