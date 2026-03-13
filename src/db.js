import Dexie from 'dexie'

export const db = new Dexie('cMoni')

db.version(1).stores({
  transactions: '++id, type, categoryId, date, bankId, periodicity',
  banks:        '++id, name',
  categories:   '++id, name, type',
})

export async function seedInitialData() {
  const count = await db.banks.count()
  if (count > 0) return

  await db.banks.bulkAdd([
    { name: 'Santander',  color: '#EC0000' },
    { name: 'CaixaBank',  color: '#007BC4' },
    { name: 'Revolut',    color: '#191C1F' },
    { name: 'EBN Banco',  color: '#FF6B35' },
  ])

  await db.categories.bulkAdd([
    { name: 'Sueldo',               type: 'ingreso'   },
    { name: 'Otros ingresos',       type: 'ingreso'   },
    { name: 'Vivienda',             type: 'gasto'     },
    { name: 'Parking & Vehículos',  type: 'gasto'     },
    { name: 'Niños',                type: 'gasto'     },
    { name: 'Autónomo',             type: 'gasto'     },
    { name: 'Varios',               type: 'gasto'     },
    { name: 'Ahorro',               type: 'ahorro'    },
    { name: 'Inversión',            type: 'inversion' },
  ])
}

export async function exportData() {
  const [transactions, banks, categories] = await Promise.all([
    db.transactions.toArray(),
    db.banks.toArray(),
    db.categories.toArray(),
  ])
  return { version: 1, exportedAt: new Date().toISOString(), transactions, banks, categories }
}

export async function importData(data) {
  if (!data.banks || !data.categories || !data.transactions) {
    throw new Error('Formato inválido. Usa un archivo exportado desde cMoni.')
  }
  await db.transaction('rw', db.transactions, db.banks, db.categories, async () => {
    await db.transactions.clear()
    await db.banks.clear()
    await db.categories.clear()
    await db.banks.bulkAdd(data.banks)
    await db.categories.bulkAdd(data.categories)
    await db.transactions.bulkAdd(data.transactions)
  })
}
