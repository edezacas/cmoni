export const fmt = {
  currency: (n) =>
    new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n ?? 0),
  date: (d) =>
    d ? new Intl.DateTimeFormat('es-ES').format(new Date(d)) : '—',
  /** An amount without the currency, as the lists show it: '1.234,50'. */
  amount: (n) =>
    new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }).format(n ?? 0),
  /** How long ago a moment was: 'ahora mismo', 'hace 2 min', 'hace 3 h', 'hace 2 días'. */
  ago: (date, now = new Date()) => {
    const minutes = Math.floor((now - date) / 60000)
    if (minutes < 1) return 'ahora mismo'
    if (minutes < 60) return `hace ${minutes} min`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `hace ${hours} h`
    const days = Math.floor(hours / 24)
    return `hace ${days} día${days === 1 ? '' : 's'}`
  },
}

/** Today's date in the device's time zone, as 'YYYY-MM-DD'. */
export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
