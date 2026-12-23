/**
 * summary.js — what the views show about a set of transactions, without Vue.
 * Works on the occurrences that expandTransactions() gives, unless it says otherwise.
 */
import {expandTransactions} from './recurrence.js'

/** Reads an amount as typed on a Spanish keyboard: '1.234,56', '12,5' or '12.5'. NaN if it is not one. */
export function parseAmount(text) {
    let s = String(text).replace(/[\s€]/g, '')
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN
}

/** Totals by type and what was set aside (savings plus investment). */
export function monthTotals(occurrences) {
    const t = {ingreso: 0, gasto: 0, ahorro: 0, inversion: 0}
    for (const o of occurrences) t[o.type] += o.amount || 0
    return {...t, apartado: t.ahorro + t.inversion}
}

/**
 * monthTotals of a month (0 = the whole year) from the stored transactions, plus
 * the money available to spend in it and what is left of that. Income of a
 * category with spent_next_month is available the month after its date.
 */
export function periodTotals(transactions, categories, year, month) {
    const spentNext = new Set(categories.filter((c) => c.spent_next_month).map((c) => c.id))
    const isSalary = (o) => o.type === 'ingreso' && spentNext.has(o.categoryId)
    const current = expandTransactions(transactions, year, month)
    const months = month === 0 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [month]
    const salaries = months
        .flatMap((m) => expandTransactions(transactions, m === 1 ? year - 1 : year, m === 1 ? 12 : m - 1))
        .filter(isSalary)

    const totals = monthTotals(current)
    const disponible = monthTotals([...salaries, ...current.filter((o) => !isSalary(o))]).ingreso
    return {...totals, disponible, left: disponible - totals.gasto - totals.apartado}
}

/** Expenses by category name, largest first. */
export function spendingByCategory(occurrences, categories) {
    const names = new Map(categories.map((c) => [c.id, c.name]))
    const acc = new Map()
    for (const o of occurrences) {
        if (o.type !== 'gasto') continue
        const name = names.get(o.categoryId) ?? 'Sin categoría'
        acc.set(name, (acc.get(name) ?? 0) + o.amount)
    }
    return [...acc].map(([name, amount]) => ({name, amount})).sort((a, b) => b.amount - a.amount)
}

/**
 * The occurrences of recurring transactions in a month that are still to come
 * on `today` (an ISO date), soonest first: all of them in a future month, none in a past one.
 */
export function upcomingFixed(transactions, year, month, today) {
    const recurring = transactions.filter((t) => t.periodicity !== 'unico')
    return expandTransactions(recurring, year, month)
        .filter((o) => o.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
}

/** The next date a recurring transaction falls on, from `today` (an ISO date) on; null if none in two years. */
export function nextOccurrence(tx, today) {
    let year = Number(today.slice(0, 4))
    let month = Number(today.slice(5, 7))
    for (let i = 0; i < 25; i++) {
        const next = expandTransactions([tx], year, month).map((o) => o.date).filter((d) => d >= today).sort()[0]
        if (next) return next
        if (++month > 12) { month = 1; year++ }
    }
    return null
}

/** The latest distinct concepts used with a type, with the category and bank of their last use. */
export function recentConcepts(transactions, type, limit) {
    const sorted = transactions
        .filter((t) => t.type === type && t.conceptId != null)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    const seen = new Map()
    for (const t of sorted) {
        if (!seen.has(t.conceptId)) seen.set(t.conceptId, {conceptId: t.conceptId, categoryId: t.categoryId, bankId: t.bankId})
        if (seen.size === limit) break
    }
    return [...seen.values()]
}

/** Signed amount: income adds, expenses and money set aside subtract. */
export const signed = (o) => (o.type === 'ingreso' ? o.amount : -o.amount)

/** Occurrences grouped by date, newest day first, each day with its net total. */
export function groupByDay(occurrences) {
    const days = new Map()
    for (const o of occurrences) {
        if (!days.has(o.date)) days.set(o.date, [])
        days.get(o.date).push(o)
    }
    return [...days]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([date, items]) => ({date, items, total: round(items.reduce((s, o) => s + signed(o), 0))}))
}

const round = (n) => Math.round(n * 100) / 100
const fold = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Whether an occurrence matches a search by concept, category, notes or amount. */
export function matchesSearch(o, text, names) {
    const q = fold(text).trim()
    if (!q) return true
    if ([names.concept, names.category, o.notes].some((s) => fold(s).includes(q))) return true
    const amount = parseAmount(q)
    return !Number.isNaN(amount) && String(o.amount).startsWith(String(amount))
}
