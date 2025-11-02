// Node tarafında XLSX okuma yardımcıları (server-only)
import "server-only";
import * as XLSX from "xlsx";


// Her sheet için: dizi (satırlar) döndürür
export type SheetJSON = Record<string, any>[];

/**
 * XLSX dosyasını okur ve tüm sheet'leri JSON olarak döndürür.
 * 
 * @example
 * const sheets = await readXlsxFile(file);
 * console.log(sheets["Players"]); // [{full_name:"Ada",gender:"F"}, ...]
 */
export async function readXlsxFile(file: File): Promise<Record<string, SheetJSON>> {
  const ab = await file.arrayBuffer();
  const wb = XLSX.read(Buffer.from(ab), { type: "buffer" });
  const out: Record<string, SheetJSON> = {};

  wb.SheetNames.forEach((sheetName) => {
    const ws = wb.Sheets[sheetName];
    out[sheetName] = XLSX.utils.sheet_to_json(ws, { defval: null });
  });

  return out;
}
