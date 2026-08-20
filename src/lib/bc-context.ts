import {
  hasBcStructuredData,
  type BcStructuredResult,
} from "./bc-query";

function formatRowData(data: Record<string, unknown>, maxFields = 12): string {
  const entries = Object.entries(data)
    .filter(([, value]) => value !== "" && value != null)
    .slice(0, maxFields);
  return entries.map(([key, value]) => `${key}: ${String(value)}`).join(" | ");
}

/**
 * Formats structured BC SQL results for injection into the chat system prompt.
 */
export function formatBcStructuredContext(result: BcStructuredResult): string {
  if (!hasBcStructuredData(result)) {
    return "";
  }

  const sections: string[] = [
    "## BC structured data (from Supabase — authoritative for table names, links, and exact records)",
    "Use this section for specific table numbers, record counts, column links, and exact field values.",
    "Prefer these structured results over generic Business Central guidance.\n",
  ];

  if (result.catalogMatches.length > 0) {
    sections.push(
      "### BC tables in the RSI environment (catalog)",
      ...result.catalogMatches.map(
        (entry) =>
          `- Table ${entry.table_no} **${entry.table_name}** — ${entry.record_count} records (${entry.company_name})`
      ),
      ""
    );
  }

  if (result.columnLinks.length > 0) {
    sections.push(
      "### How BC tables link in RSI exports",
      ...result.columnLinks.map(
        (link) =>
          `- **${link.source_bc_table_name ?? link.source_sheet}** (${link.source_filename}) column \`${link.column_name}\` → **${link.links_to_table_name}**.${link.links_to_field}`
      ),
      ""
    );
  }

  if (result.relatedTables.length > 0 && result.columnLinks.length === 0) {
    sections.push(
      "### Related BC tables",
      ...result.relatedTables.map(
        (t) => `- Table ${t.table_no} **${t.table_name}** — ${t.record_count} records`
      ),
      ""
    );
  }

  if (result.matchedRows.length > 0) {
    sections.push("### Matching BC records");
    for (const row of result.matchedRows.slice(0, 15)) {
      const label = row.bc_table_name
        ? `${row.bc_table_name} (Table ${row.bc_table_no ?? "?"})`
        : row.sheet_name;
      sections.push(
        `- [${row.filename} → ${label}] ${formatRowData(row.data)}`
      );
    }
    sections.push("");
  }

  return sections.join("\n");
}
