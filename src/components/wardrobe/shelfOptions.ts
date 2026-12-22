export function shelfOptions(shelfLimit: number, rod: boolean) {
  return Array.from({ length: shelfLimit + 1 }, (_, i) => ({
    value: String(i),
    label: i === 0 ? 'Без полок' : rod ? (i === 1 ? 'Полка сверху' : 'Полки сверху и снизу') : String(i),
  }))
}
