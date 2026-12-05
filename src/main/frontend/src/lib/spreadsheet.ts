import * as XLSX from 'xlsx';

/**
 * Parse an uploaded .xlsx, .xls, or .csv file into a 2D array of string values (rows x cols).
 */
export async function readSpreadsheetAsRows(file: File): Promise<string[][]> {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: 'array', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });
  return rows.map((row) =>
    row.map((cell) => (cell === null || cell === undefined ? '' : String(cell).trim()))
  );
}

/**
 * Parse raw CSV/TSV text (from textarea paste) into a 2D array of strings.
 */
export function parseCsvTextAsRows(text: string): string[][] {
  if (!text || !text.trim()) return [];
  const workbook = XLSX.read(text, { type: 'string', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });
  return rows.map((row) =>
    row.map((cell) => (cell === null || cell === undefined ? '' : String(cell).trim()))
  );
}

/**
 * Export an array of objects to an Excel (.xlsx) file download.
 */
export function exportObjectsToExcel(
  rows: Record<string, any>[],
  filename: string,
  sheetName = 'Data'
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, safeName);
}

/**
 * Export an array of objects to a CSV (.csv) file download with UTF-8 BOM for Excel compatibility.
 */
export function exportObjectsToCsv(rows: Record<string, any>[], filename: string) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
