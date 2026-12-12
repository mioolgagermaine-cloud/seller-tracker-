export function money(n) {
  const value = Math.round(Number(n) || 0)
  return new Intl.NumberFormat('en-US').format(value) + ' RWF'
}

export function dateTime(iso) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export function ymd(d) {
  const x = new Date(d)
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0')
}
export const today = () => ymd(new Date())
export function weekStart() {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return ymd(d)
}
export function monthStart() {
  const d = new Date()
  d.setDate(1)
  return ymd(d)
}
export const sum = (arr, key) => arr.reduce((a, x) => a + (Number(x[key]) || 0), 0)
