export const fmt = {
  currency: (n) =>
    new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n ?? 0),
  date: (d) =>
    d ? new Intl.DateTimeFormat('es-ES').format(new Date(d)) : '—',
}

/** Today's date in the device's time zone, as 'YYYY-MM-DD'. */
export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
