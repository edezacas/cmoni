export const fmt = {
  currency: (n) =>
    new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n ?? 0),
  date: (d) =>
    d ? new Intl.DateTimeFormat('es-ES').format(new Date(d)) : '—',
}

export const todayISO = () => new Date().toISOString().split('T')[0]
