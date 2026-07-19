import type { SupabaseClient } from "@supabase/supabase-js";

export interface BcCatalogEntry {
  table_no: number;
  table_name: string;
  record_count: number;
  company_name: string;
}

export interface BcColumnLink {
  column_name: string;
  links_to_table_name: string;
  links_to_field: string;
  source_filename: string;
  source_sheet: string;
  source_bc_table_name: string | null;
}

export interface BcMatchedRow {
  filename: string;
  sheet_name: string;
  bc_table_name: string | null;
  bc_table_no: number | null;
  data: Record<string, unknown>;
}

export interface BcStructuredResult {
  catalogMatches: BcCatalogEntry[];
  columnLinks: BcColumnLink[];
  matchedRows: BcMatchedRow[];
  relatedTables: { table_name: string; table_no: number; record_count: number }[];
}

const TABLE_NAME_ALIASES: Record<string, string[]> = {
  vendor: ["vendor", "vendors", "supplier", "suppliers", "accounts payable", "ap"],
  customer: ["customer", "customers", "accounts receivable", "ar"],
  dimension: ["dimension", "dimensions", "project", "program"],
  item: ["item", "items", "inventory", "sku", "stock"],
  "g/l account": ["g/l account", "gl account", "chart of accounts", "coa", "general ledger"],
  "purchase header": ["purchase order", "purchase orders", "purchase invoice", "purchase header", "p2p"],
  "sales header": ["sales order", "sales orders", "sales invoice", "sales header", "q2c", "order to cash"],
  "payment terms": ["payment terms", "payment term"],
  "bank account": ["bank account", "bank accounts"],
};

function normalizeTerm(term: string): string {
  return term.toLowerCase().replace(/[^a-z0-9/ ]+/g, " ").replace(/\s+/g, " ").trim();
}

function extractTableTerms(query: string): string[] {
  const normalized = normalizeTerm(query);
  const terms = new Set<string>();

  for (const [canonical, aliases] of Object.entries(TABLE_NAME_ALIASES)) {
    if (aliases.some((alias) => normalized.includes(alias))) {
      terms.add(canonical);
    }
  }

  const explicit = normalized.match(
    /\b(vendor|customer|dimension|item|purchase(?:\s+order)?|sales(?:\s+order)?|payment terms|bank account|g\/l account|chart of accounts)\b/g
  );
  for (const match of explicit ?? []) {
    terms.add(normalizeTerm(match));
  }

  return [...terms];
}

function extractSearchCodes(query: string): string[] {
  const codes = new Set<string>();
  for (const match of query.match(/\b[A-Z]{2,10}[-_]?\d{2,6}\b/g) ?? []) {
    codes.add(match);
  }
  for (const match of query.match(/\b\d{4,6}\b/g) ?? []) {
    codes.add(match);
  }
  for (const match of query.match(/\b[A-Z]{2,12}\b/g) ?? []) {
    if (!/^(BC|RSI|ERP|SQL|THE|AND|FOR|WHAT|HOW|WHO)$/i.test(match)) {
      codes.add(match);
    }
  }
  return [...codes];
}

async function queryCatalog(
  db: SupabaseClient,
  terms: string[]
): Promise<BcCatalogEntry[]> {
  if (terms.length === 0) return [];

  const filters = terms
    .map((term) => `table_name.ilike.%${term}%`)
    .join(",");

  const { data } = await db
    .from("bc_table_catalog")
    .select("table_no, table_name, record_count, company_name")
    .or(filters)
    .order("record_count", { ascending: false })
    .limit(15);

  return (data ?? []) as BcCatalogEntry[];
}

async function queryColumnLinks(
  db: SupabaseClient,
  terms: string[]
): Promise<BcColumnLink[]> {
  if (terms.length === 0) return [];

  const tableFilters = terms
    .map((term) => `links_to_table_name.ilike.%${term}%`)
    .join(",");

  const { data: links } = await db
    .from("bc_column_links")
    .select("column_name, links_to_table_name, links_to_field, source_table_id")
    .or(tableFilters)
    .limit(30);

  if (!links?.length) return [];

  const tableIds = [...new Set(links.map((link) => link.source_table_id))];
  const { data: tables } = await db
    .from("bc_tables")
    .select("id, filename, sheet_name, bc_table_name")
    .in("id", tableIds);

  const tableById = new Map((tables ?? []).map((table) => [table.id, table]));

  return links
    .map((row) => {
      const table = tableById.get(row.source_table_id);
      if (!table) return null;
      return {
        column_name: row.column_name,
        links_to_table_name: row.links_to_table_name,
        links_to_field: row.links_to_field,
        source_filename: table.filename,
        source_sheet: table.sheet_name,
        source_bc_table_name: table.bc_table_name,
      };
    })
    .filter((row): row is BcColumnLink => row !== null);
}

async function queryRowsByCodes(
  db: SupabaseClient,
  codes: string[]
): Promise<BcMatchedRow[]> {
  if (codes.length === 0) return [];

  const tsQuery = codes.map((code) => `"${code}"`).join(" | ");

  const { data: rows } = await db
    .from("bc_rows")
    .select("data, table_id")
    .textSearch("search_text", tsQuery, { type: "websearch", config: "english" })
    .limit(25);

  if (!rows?.length) return [];

  const tableIds = [...new Set(rows.map((row) => row.table_id))];
  const { data: tables } = await db
    .from("bc_tables")
    .select("id, filename, sheet_name, bc_table_name, bc_table_no")
    .in("id", tableIds);

  const tableById = new Map((tables ?? []).map((table) => [table.id, table]));

  return rows
    .map((row) => {
      const table = tableById.get(row.table_id);
      if (!table) return null;
      return {
        filename: table.filename,
        sheet_name: table.sheet_name,
        bc_table_name: table.bc_table_name,
        bc_table_no: table.bc_table_no,
        data: row.data as Record<string, unknown>,
      };
    })
    .filter((row): row is BcMatchedRow => row !== null);
}

async function queryRowsByTableTerms(
  db: SupabaseClient,
  terms: string[]
): Promise<BcMatchedRow[]> {
  if (terms.length === 0) return [];

  const filters = terms
    .flatMap((term) => [
      `bc_table_name.ilike.%${term}%`,
      `sheet_name.ilike.%${term}%`,
      `filename.ilike.%${term}%`,
    ])
    .join(",");

  const { data: tables } = await db
    .from("bc_tables")
    .select("id, filename, sheet_name, bc_table_name, bc_table_no")
    .or(filters)
    .limit(5);

  if (!tables?.length) return [];

  const results: BcMatchedRow[] = [];

  for (const table of tables) {
    const { data: rows } = await db
      .from("bc_rows")
      .select("data")
      .eq("table_id", table.id)
      .order("row_index", { ascending: true })
      .limit(8);

    for (const row of rows ?? []) {
      results.push({
        filename: table.filename,
        sheet_name: table.sheet_name,
        bc_table_name: table.bc_table_name,
        bc_table_no: table.bc_table_no,
        data: row.data as Record<string, unknown>,
      });
    }
  }

  return results;
}

/**
 * Runs structured Supabase queries for BC setup questions.
 */
export async function queryBcStructured(
  query: string,
  db: SupabaseClient
): Promise<BcStructuredResult> {
  const terms = extractTableTerms(query);
  const codes = extractSearchCodes(query);

  const [catalogMatches, columnLinks, codeRows, tableRows] = await Promise.all([
    queryCatalog(db, terms),
    queryColumnLinks(db, terms),
    queryRowsByCodes(db, codes),
    codes.length === 0 ? queryRowsByTableTerms(db, terms) : Promise.resolve([]),
  ]);

  const matchedRows = dedupeRows([...codeRows, ...tableRows]).slice(0, 25);

  const relatedTableNames = new Set<string>();
  for (const link of columnLinks) {
    relatedTableNames.add(link.links_to_table_name);
    if (link.source_bc_table_name) relatedTableNames.add(link.source_bc_table_name);
  }
  for (const entry of catalogMatches) {
    relatedTableNames.add(entry.table_name);
  }

  let relatedTables: BcStructuredResult["relatedTables"] = [];
  if (relatedTableNames.size > 0) {
    const filters = [...relatedTableNames]
      .map((name) => `table_name.ilike.%${name}%`)
      .join(",");
    const { data } = await db
      .from("bc_table_catalog")
      .select("table_name, table_no, record_count")
      .or(filters)
      .limit(20);
    relatedTables = (data ?? []) as BcStructuredResult["relatedTables"];
  }

  return {
    catalogMatches,
    columnLinks,
    matchedRows,
    relatedTables,
  };
}

function dedupeRows(rows: BcMatchedRow[]): BcMatchedRow[] {
  const seen = new Set<string>();
  const out: BcMatchedRow[] = [];
  for (const row of rows) {
    const key = `${row.filename}|${row.sheet_name}|${JSON.stringify(row.data)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

export function hasBcStructuredData(result: BcStructuredResult): boolean {
  return (
    result.catalogMatches.length > 0 ||
    result.columnLinks.length > 0 ||
    result.matchedRows.length > 0 ||
    result.relatedTables.length > 0
  );
}
