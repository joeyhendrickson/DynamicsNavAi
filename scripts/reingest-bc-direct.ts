import { createClient } from "@supabase/supabase-js";
import { vectorizeFile } from "../src/lib/vectorize";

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

function isBcFile(filename: string): boolean {
  return BC_CATALOG_PATTERN.test(filename) || BC_EXPORTS.has(filename);
}

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  const { data: files, error } = await db
    .from("uploaded_files")
    .select("id, filename")
    .order("filename");

  if (error) {
    console.error("Supabase error:", error.message);
    process.exit(1);
  }

  const bcFiles = (files ?? [])
    .filter((file) => isBcFile(file.filename))
    .sort((a, b) => {
      const aCatalog = BC_CATALOG_PATTERN.test(a.filename) ? 0 : 1;
      const bCatalog = BC_CATALOG_PATTERN.test(b.filename) ? 0 : 1;
      return aCatalog - bCatalog || a.filename.localeCompare(b.filename);
    });

  console.log(`Re-vectorizing ${bcFiles.length} BC spreadsheet files...\n`);

  let ok = 0;
  let fail = 0;

  for (const file of bcFiles) {
    const start = Date.now();
    process.stdout.write(`${file.filename}... `);
    const result = await vectorizeFile(file.id);
    const secs = ((Date.now() - start) / 1000).toFixed(1);
    if (result.ok) {
      ok++;
      console.log(`ok (${result.file?.chunk_count ?? "?"} chunks, ${secs}s)`);
    } else {
      fail++;
      console.log(`FAIL: ${result.error} (${secs}s)`);
    }
  }

  console.log(`\nFinished: ${ok} ok, ${fail} failed`);

  const { count: catalogCount } = await db
    .from("bc_table_catalog")
    .select("*", { count: "exact", head: true });
  const { count: tableCount } = await db
    .from("bc_tables")
    .select("*", { count: "exact", head: true });
  const { count: rowCount } = await db
    .from("bc_rows")
    .select("*", { count: "exact", head: true });
  const { count: linkCount } = await db
    .from("bc_column_links")
    .select("*", { count: "exact", head: true });

  console.log("\nSupabase structured counts:");
  console.log(`  bc_table_catalog: ${catalogCount ?? "?"}`);
  console.log(`  bc_tables:        ${tableCount ?? "?"}`);
  console.log(`  bc_rows:          ${rowCount ?? "?"}`);
  console.log(`  bc_column_links:  ${linkCount ?? "?"}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
