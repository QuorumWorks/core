export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < source.length; index++) {
    const character = source[index]!
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        field += '"'
        index++
      } else if (character === '"') quoted = false
      else field += character
      continue
    }

    if (character === '"') {
      if (field.length) throw new Error('A quote appeared in the middle of a CSV field.')
      quoted = true
    } else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\n' || character === '\r') {
      row.push(field)
      field = ''
      if (row.some((value) => value.trim())) rows.push(row)
      row = []
      if (character === '\r' && source[index + 1] === '\n') index++
    } else field += character
  }

  if (quoted) throw new Error('The CSV file has an unclosed quoted field.')
  row.push(field)
  if (row.some((value) => value.trim())) rows.push(row)
  if (!rows.length) throw new Error('The CSV file is empty.')
  return rows
}
