/**
 * Re-vectorize BC spreadsheet files so structured Supabase tables are populated.
 *
 * Prerequisites:
 * 1. Run supabase/bc-tables-migration.sql in the Supabase SQL editor
 * 2. Dev server running: npm run dev
 *
 * Usage:
 *   node scripts/reingest-bc-exports.mjs
 *   ADVISOR_BASE_URL=https://your-app.vercel.app node scripts/reingest-bc-exports.mjs
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf-8")
    .split("\n")
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const idx = line.indexOf("=");
      return [line.slice(0, idx), line.slice(idx + 1)];
    })
);

const baseUrl = process.env.ADVISOR_BASE_URL ?? "http://localhost:3000";
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const BC_CATALOG_PATTERN = /^BC Table Information.*\.xlsx$/i;
const BC_EXPORTS = new Set([
  "Bank Accounts.xlsx",
  "Cash Receipt Journals.xlsx",
  "Chart of Accounts.xlsx",
  "Customers.xlsx",
  "Dimensions.xlsx",
  "Financial Reports.xlsx",
  "G_L Account Categories.xlsx",
  "General Journal Batches.xlsx",
  "General Journal Batches (1).xlsx",
  "General Journal Batches (2).xlsx",
  "Items.xlsx",
  "Payment Terms.xlsx",
  "Posted Purchase Invoices.xlsx",
  "Posted Purchase Receipts.xlsx",
  "Posted Sales Credit Memos.xlsx",
  "Posted Sales Invoices.xlsx",
  "Posted Sales Shipments.xlsx",
  "Purchase Invoices.xlsx",
  "Purchase Orders.xlsx",
  "Sales Invoices.xlsx",
  "Sales Orders.xlsx",
  "Vendors.xlsx",
]);

function isBcFile(filename) {
  return BC_CATALOG_PATTERN.test(filename) || BC_EXPORTS.has(filename);
}

function sortBcFiles(files) {
  return [...files].sort((a, b) => {
    const aCatalog = BC_CATALOG_PATTERN.test(a.filename) ? 0 : 1;
    const bCatalog = BC_CATALOG_PATTERN.test(b.filename) ? 0 : 1;
    return aCatalog - bCatalog || a.filename.localeCompare(b.filename);
  });
}

async function vectorizeFile(fileId, filename) {
  const res = await fetch(`${baseUrl}/api/vectorize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileId }),
  });
  const body = await res.json();
  if (!res.ok || !body.ok) {
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  console.log(`✓ ${filename} → vectorized (${body.file?.chunk_count ?? "?"} chunks)`);
}

const { data: files, error } = await db
  .from("uploaded_files")
  .select("id, filename, status")
  .order("filename");

if (error) {
  console.error("Supabase error:", error.message);
  process.exit(1);
}

const bcFiles = sortBcFiles((files ?? []).filter((file) => isBcFile(file.filename)));

if (bcFiles.length === 0) {
  console.log("No BC spreadsheet files found in uploaded_files. Upload/sync from the Vectorize tab first.");
  process.exit(0);
}

console.log(`Re-ingesting ${bcFiles.length} BC files via ${baseUrl}/api/vectorize\n`);

for (const file of bcFiles) {
  try {
    await vectorizeFile(file.id, file.filename);
  } catch (err) {
    console.error(`✗ ${file.filename}:`, err.message);
  }
}

console.log("\nDone. Verify in Supabase:");
console.log("  select count(*) from bc_table_catalog;");
console.log("  select filename, sheet_name, row_count from bc_tables order by filename;");
console.log("  select count(*) from bc_column_links;");
