import type { SupabaseClient } from "@supabase/supabase-js";
import {
  SHEET_TO_BC_TABLE_NAME,
  isBcCatalogFile,
  isBcTableExport,
} from "./bc-file-classifier";

const ROW_INSERT_BATCH = 500;

/** Column headers that imply a link to another BC table. */
const COLUMN_LINK_PATTERNS: { pattern: RegExp; tableName: string; field?: string }[] = [
  { pattern: /^Buy-from Vendor No\.?$/i, tableName: "Vendor", field: "No." },
  { pattern: /^Pay-to Vendor No\.?$/i, tableName: "Vendor", field: "No." },
  { pattern: /^Vendor No\.?$/i, tableName: "Vendor", field: "No." },
  { pattern: /^Sell-to Customer No\.?$/i, tableName: "Customer", field: "No." },
  { pattern: /^Bill-to Customer No\.?$/i, tableName: "Customer", field: "No." },
  { pattern: /^Customer No\.?$/i, tableName: "Customer", field: "No." },
  { pattern: /^G\/L Account No\.?$/i, tableName: "G/L Account", field: "No." },
  { pattern: /^Bal\. Account No\.?$/i, tableName: "G/L Account", field: "No." },
  { pattern: /^Item No\.?$/i, tableName: "Item", field: "No." },
  { pattern: /^Payment Terms Code$/i, tableName: "Payment Terms", field: "Code" },
  { pattern: /^Dimension Code$/i, tableName: "Dimension", field: "Code" },
  { pattern: /^Global Dimension 1 Code$/i, tableName: "Dimension", field: "Code" },
  { pattern: /^Global Dimension 2 Code$/i, tableName: "Dimension", field: "Code" },
  { pattern: /^Location Code$/i, tableName: "Location", field: "Code" },
  { pattern: /^Responsibility Center$/i, tableName: "Responsibility Center", field: "Code" },
  { pattern: /^Gen\. Bus\. Posting Group$/i, tableName: "Gen. Business Posting Group", field: "Code" },
  { pattern: /^Gen\. Prod\. Posting Group$/i, tableName: "Gen. Product Posting Group", field: "Code" },
  { pattern: /^Vendor Posting Group$/i, tableName: "Vendor Posting Group", field: "Code" },
  { pattern: /^Customer Posting Group$/i, tableName: "Customer Posting Group", field: "Code" },
];

function buildSearchText(row: Record<string, unknown>): string {
  return Object.entries(row)
    .filter(([, value]) => value !== "" && value != null)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(" | ");
}

function inferColumnLinks(columns: string[]): {
  column_name: string;
  links_to_table_name: string;
  links_to_field: string;
}[] {
  const links: {
    column_name: string;
    links_to_table_name: string;
    links_to_field: string;
  }[] = [];

  for (const column of columns) {
    for (const rule of COLUMN_LINK_PATTERNS) {
      if (rule.pattern.test(column)) {
        links.push({
          column_name: column,
          links_to_table_name: rule.tableName,
          links_to_field: rule.field ?? "No.",
        });
        break;
      }
    }
  }

  return links;
}

async function loadCatalogLookup(
  db: SupabaseClient
): Promise<Map<string, { table_no: number; record_count: number }>> {
  const { data } = await db
    .from("bc_table_catalog")
    .select("table_name, table_no, record_count");

  const lookup = new Map<string, { table_no: number; record_count: number }>();
  for (const row of data ?? []) {
    lookup.set(row.table_name.toLowerCase(), {
      table_no: row.table_no,
      record_count: row.record_count,
    });
  }
  return lookup;
}

/**
 * Parses BC Table Information into bc_table_catalog.
 * Sheet: "BC DB Tables 03-02-26" with columns Company Name, Table No., Table Name, etc.
 */
export async function parseBcTableCatalog(
  buffer: Buffer,
  fileId: string,
  db: SupabaseClient
): Promise<{ catalogRows: number }> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(buffer, { type: "buffer" });

  await db.from("bc_table_catalog").delete().eq("source_file_id", fileId);

  let total = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: "",
    });
    if (rows.length === 0) continue;

    const inserts = rows
      .map((row) => {
        const tableNo = Number(row["Table No."] ?? row["Table No"] ?? "");
        const tableName = String(row["Table Name"] ?? "").trim();
        if (!tableNo || !tableName) return null;

        return {
          source_file_id: fileId,
          company_name: String(row["Company Name"] ?? "Renaissance").trim(),
          table_no: tableNo,
          table_name: tableName,
          record_count: Number(row["No. of Records"] ?? 0) || 0,
          record_size_bytes: Number(row["Record Size (Bytes)"] ?? 0) || null,
          size_kb: Number(row["Size (KB)"] ?? 0) || null,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    for (let i = 0; i < inserts.length; i += ROW_INSERT_BATCH) {
      const { error } = await db
        .from("bc_table_catalog")
        .insert(inserts.slice(i, i + ROW_INSERT_BATCH));
      if (error) throw new Error(`bc_table_catalog insert failed: ${error.message}`);
    }

    total += inserts.length;
  }

  return { catalogRows: total };
}

/**
 * Parses a BC table export workbook into bc_tables, bc_rows, and bc_column_links.
 */
export async function parseBcTableExport(
  buffer: Buffer,
  filename: string,
  fileId: string,
  db: SupabaseClient
): Promise<{ sheets: number; rows: number }> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const catalogLookup = await loadCatalogLookup(db);

  await db.from("bc_tables").delete().eq("source_file_id", fileId);

  let sheetCount = 0;
  let rowCount = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: "",
    });
    if (json.length === 0) continue;

    const columns = Object.keys(json[0]);
    const bcTableName =
      SHEET_TO_BC_TABLE_NAME[sheetName] ??
      SHEET_TO_BC_TABLE_NAME[filename.replace(/\.xlsx$/i, "")] ??
      sheetName;
    const catalogEntry = catalogLookup.get(bcTableName.toLowerCase());

    const { data: table, error: tableError } = await db
      .from("bc_tables")
      .insert({
        source_file_id: fileId,
        filename,
        sheet_name: sheetName,
        bc_table_name: bcTableName,
        bc_table_no: catalogEntry?.table_no ?? null,
        columns,
        row_count: json.length,
      })
      .select("id")
      .single();

    if (tableError || !table) {
      throw new Error(
        `bc_tables insert failed for ${sheetName}: ${tableError?.message ?? "unknown"}`
      );
    }

    const rowInserts = json.map((row, index) => ({
      table_id: table.id,
      row_index: index,
      data: row,
      search_text: buildSearchText(row),
    }));

    for (let i = 0; i < rowInserts.length; i += ROW_INSERT_BATCH) {
      const { error } = await db
        .from("bc_rows")
        .insert(rowInserts.slice(i, i + ROW_INSERT_BATCH));
      if (error) throw new Error(`bc_rows insert failed: ${error.message}`);
    }

    const columnLinks = inferColumnLinks(columns).map((link) => ({
      source_table_id: table.id,
      ...link,
    }));

    if (columnLinks.length > 0) {
      const { error } = await db.from("bc_column_links").insert(columnLinks);
      if (error) throw new Error(`bc_column_links insert failed: ${error.message}`);
    }

    sheetCount += 1;
    rowCount += json.length;
  }

  return { sheets: sheetCount, rows: rowCount };
}

/**
 * Entry point called from vectorize.ts for spreadsheet files.
 */
export async function ingestBcSpreadsheet(
  buffer: Buffer,
  filename: string,
  fileId: string,
  db: SupabaseClient
): Promise<{ kind: string; sheets?: number; rows?: number; catalogRows?: number } | null> {
  if (isBcCatalogFile(filename)) {
    const result = await parseBcTableCatalog(buffer, fileId, db);
    return { kind: "bc_catalog", catalogRows: result.catalogRows };
  }

  if (isBcTableExport(filename)) {
    const result = await parseBcTableExport(buffer, filename, fileId, db);
    return { kind: "bc_export", sheets: result.sheets, rows: result.rows };
  }

  return null;
}
