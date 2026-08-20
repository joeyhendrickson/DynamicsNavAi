export type BcSpreadsheetClass = "bc_export" | "bc_catalog" | "narrative";

/** Excel files that are direct BC table exports from the RSI environment. */
const BC_EXPORT_FILENAMES = new Set([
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

const BC_CATALOG_PATTERN = /^BC Table Information.*\.xlsx$/i;

const NARRATIVE_PATTERNS = [
  /implementation plan/i,
  /assisted setup/i,
  /governance matrix/i,
  /acronyms|terms/i,
  /self.?asses/i,
];

/** Maps export sheet/file names to standard BC table names for catalog linking. */
export const SHEET_TO_BC_TABLE_NAME: Record<string, string> = {
  Vendors: "Vendor",
  Customers: "Customer",
  Dimensions: "Dimension",
  "Chart of Accounts": "G/L Account",
  "G_L Account Categories": "G/L Account Category",
  Items: "Item",
  "Payment Terms": "Payment Terms",
  "Bank Accounts": "Bank Account",
  "Purchase Orders": "Purchase Header",
  "Purchase Invoices": "Purchase Header",
  "Posted Purchase Invoices": "Purch. Inv. Header",
  "Posted Purchase Receipts": "Purch. Rcpt. Header",
  "Sales Orders": "Sales Header",
  "Sales Invoices": "Sales Header",
  "Posted Sales Invoices": "Sales Invoice Header",
  "Posted Sales Shipments": "Sales Shipment Header",
  "Posted Sales Credit Memos": "Sales Cr.Memo Header",
  "Cash Receipt Journals": "Gen. Journal Line",
  "General Journal Batches": "Gen. Journal Batch",
  "Financial Reports": "Financial Report",
};

export function classifyBcSpreadsheet(filename: string): BcSpreadsheetClass {
  if (BC_CATALOG_PATTERN.test(filename)) return "bc_catalog";
  if (NARRATIVE_PATTERNS.some((pattern) => pattern.test(filename))) {
    return "narrative";
  }
  if (BC_EXPORT_FILENAMES.has(filename)) return "bc_export";
  return "narrative";
}

export function isBcTableExport(filename: string): boolean {
  return classifyBcSpreadsheet(filename) === "bc_export";
}

export function isBcCatalogFile(filename: string): boolean {
  return classifyBcSpreadsheet(filename) === "bc_catalog";
}
