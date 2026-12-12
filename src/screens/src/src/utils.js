// Show money like "12,500 RWF"
export function money(n) {
  const value = Math.round(Number(n) || 0)
  return new Intl.NumberFormat('en-US').format(value) + ' RWF'
}

// Show date and time in a friendly way
export function dateTime(iso) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}
