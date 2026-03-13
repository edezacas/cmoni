/**
 * db.js — Capa de base de datos usando Dexie.js (IndexedDB)
 *
 * Dexie es un wrapper Promise-based sobre la IndexedDB nativa del navegador.
 * Toda la persistencia ocurre localmente: sin servidor, sin costes, sin cuenta.
 *
 * Esquema:
 *   transactions  — movimientos (ingresos, gastos, ahorro, inversión)
 *   banks         — entidades bancarias configurables por el usuario
 *   categories    — categorías de movimientos
 */

import Dexie from 'dexie';

export const db = new Dexie('FinanzasPersonales');

db.version(1).stores({
  // ++id: clave primaria auto-incremental
  // Los demás campos listados son índices para consultas rápidas
  transactions: '++id, type, categoryId, date, bankId, periodicity',
  banks:        '++id, name',
  categories:   '++id, name, type',
});

// ── SEED: datos iniciales extraídos del Excel ────────────────────────────────
/**
 * Puebla la BD con bancos y categorías del archivo Finanzas_Personales_v3.xlsx.
 * Solo se ejecuta cuando la BD está vacía (primera carga).
 */
export async function seedInitialData() {
  const count = await db.banks.count();
  if (count > 0) return; // Ya inicializado

  await db.banks.bulkAdd([
    { name: 'Santander',  color: '#EC0000' },
    { name: 'CaixaBank',  color: '#007BC4' },
    { name: 'Revolut',    color: '#191C1F' },
    { name: 'EBN Banco',  color: '#FF6B35' },
  ]);

  await db.categories.bulkAdd([
    // ── Ingresos ──
    { name: 'Sueldo',              type: 'ingreso'   },
    { name: 'Otros ingresos',      type: 'ingreso'   },
    // ── Gastos (categorías del Excel) ──
    { name: 'Vivienda',            type: 'gasto'     },
    { name: 'Parking & Vehículos', type: 'gasto'     },
    { name: 'Niños',               type: 'gasto'     },
    { name: 'Autónomo',            type: 'gasto'     },
    { name: 'Varios',              type: 'gasto'     },
    // ── Ahorro ──
    { name: 'Ahorro',              type: 'ahorro'    },
    // ── Inversión ──
    { name: 'Inversión',           type: 'inversion' },
  ]);
}

// ── EXPORTACIÓN / IMPORTACIÓN ─────────────────────────────────────────────────

/** Serializa toda la BD a un objeto plano listo para JSON. */
export async function exportData() {
  const [transactions, banks, categories] = await Promise.all([
    db.transactions.toArray(),
    db.banks.toArray(),
    db.categories.toArray(),
  ]);
  return {
    version:     1,
    exportedAt:  new Date().toISOString(),
    transactions,
    banks,
    categories,
  };
}

/**
 * Reemplaza toda la BD con los datos del JSON importado.
 * Mantiene los IDs originales para que las FK (categoryId, bankId) sigan siendo válidas.
 */
export async function importData(data) {
  if (!data.banks || !data.categories || !data.transactions) {
    throw new Error('Formato inválido. Usa un archivo exportado desde esta app.');
  }
  await db.transaction('rw', db.transactions, db.banks, db.categories, async () => {
    await db.transactions.clear();
    await db.banks.clear();
    await db.categories.clear();
    await db.banks.bulkAdd(data.banks);
    await db.categories.bulkAdd(data.categories);
    await db.transactions.bulkAdd(data.transactions);
  });
}
