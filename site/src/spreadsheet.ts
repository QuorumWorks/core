import * as XLSX from 'xlsx'

export async function parseXlsx(file: File): Promise<string[][]> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const firstSheet = workbook.SheetNames[0]
  if (!firstSheet) throw new Error('The Excel workbook does not contain a worksheet.')

  const worksheet = workbook.Sheets[firstSheet]
  if (!worksheet) throw new Error('The first worksheet could not be read.')

  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    raw: false,
    defval: '',
  })
  const stringRows = rows.map((row) => row.map((value) => String(value ?? '')))
  if (!stringRows.some((row) => row.some((value) => value.trim()))) {
    throw new Error('The first worksheet is empty.')
  }
  return stringRows
}
