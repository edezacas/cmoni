/**
 * recurrence.js — Virtual expansion of recurring transactions
 *
 * Converts a list of base transaction records into individual virtual
 * occurrences for a given year/month period. Each occurrence inherits
 * the original record's id so CRUD operations target the right row.
 */

/** Returns the number of days in a given year/month (month is 1-indexed). */
function daysInMonth(year, month) {
    return new Date(year, month, 0).getDate()
}

/** Formats a Date as an ISO date string (YYYY-MM-DD) without TZ drift. */
function toISO(d) {
    const y   = d.getFullYear()
    const m   = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

/** Moves a Date to another year; 29 February becomes 28 February in non-leap years. */
function shiftToYear(d, year) {
    const month = d.getMonth() + 1
    return new Date(year, month - 1, Math.min(d.getDate(), daysInMonth(year, month)))
}

/**
 * For a transaction with repeatsAnnually=true, returns the effective
 * [effStart, effEnd] for the given year by shifting the original pattern.
 * Returns null if the pattern hasn't started yet (year < original year).
 */
function annualRange(tx, year) {
    const origStart = new Date(tx.date    + 'T00:00:00')
    if (year < origStart.getFullYear()) return null
    const origEnd = new Date(tx.endDate + 'T00:00:00')

    return { effStart: shiftToYear(origStart, year), effEnd: shiftToYear(origEnd, year) }
}

/** Returns the number of whole days between two Date objects (a − b). */
function diffDays(a, b) {
    const ms = 86400000
    const aUTC = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
    const bUTC = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
    return Math.round((aUTC - bUTC) / ms)
}

/**
 * Expands recurring transactions into virtual occurrences for a period.
 *
 * @param {Array}  transactions - Base transaction records (camelCase from db.js)
 * @param {number} year  - Target year (0 = no filter → returns records as-is)
 * @param {number} month - Target month 1–12 (0 = all months of the given year)
 * @returns {Array} Virtual occurrences with dates adjusted to each occurrence
 */
export function expandTransactions(transactions, year, month) {
    // Without a year filter there is no bounded range to expand into
    if (year === 0) return [...transactions]

    const occurrences = []
    const months = month === 0 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [month]

    for (const tx of transactions) {
        // Parse dates without TZ drift
        const startDate = new Date(tx.date + 'T00:00:00')
        const endDate   = tx.endDate ? new Date(tx.endDate + 'T00:00:00') : null

        const sY         = startDate.getFullYear()
        const sM         = startDate.getMonth() + 1 // 1-indexed
        const multiplier = tx.periodicityMultiplier ?? 1

        // Determine effective date bounds (shifted to target year for annual patterns)
        let effectiveStart = startDate
        let effectiveEnd   = endDate

        if (tx.repeatsAnnually && tx.endDate) {
            const range = annualRange(tx, year)
            if (!range) continue
            effectiveStart = range.effStart
            effectiveEnd   = range.effEnd
        }

        if (tx.periodicity === 'unico') {
            if (sY !== year) continue
            if (month !== 0 && sM !== month) continue
            occurrences.push({ ...tx })
            continue
        }

        for (const m of months) {
            if (tx.periodicity === 'mensual') {
                const eY = effectiveStart.getFullYear()
                const eM = effectiveStart.getMonth() + 1
                const monthsElapsed = (year - eY) * 12 + (m - eM)
                if (monthsElapsed < 0) continue
                if (monthsElapsed % multiplier !== 0) continue

                const day     = Math.min(startDate.getDate(), daysInMonth(year, m))
                const occDate = new Date(year, m - 1, day)
                if (effectiveEnd && occDate > effectiveEnd) continue

                occurrences.push({ ...tx, date: toISO(occDate) })
            }

            else if (tx.periodicity === 'anual') {
                const yearsElapsed = year - sY
                if (yearsElapsed < 0) continue
                if (yearsElapsed % multiplier !== 0) continue
                if (sM !== m) continue // must land in the same calendar month

                const day     = Math.min(startDate.getDate(), daysInMonth(year, m))
                const occDate = new Date(year, m - 1, day)
                if (effectiveEnd && occDate > effectiveEnd) continue

                occurrences.push({ ...tx, date: toISO(occDate) })
            }

            else if (tx.periodicity === 'semanal' || tx.periodicity === 'diario') {
                const periodDays = tx.periodicity === 'semanal' ? 7 * multiplier : multiplier
                const numDays    = daysInMonth(year, m)

                for (let d = 1; d <= numDays; d++) {
                    const occDate = new Date(year, m - 1, d)
                    if (occDate < effectiveStart) continue
                    if (effectiveEnd && occDate > effectiveEnd) continue
                    if (diffDays(occDate, startDate) % periodDays !== 0) continue // original for phase

                    occurrences.push({ ...tx, date: toISO(occDate) })
                }
            }
        }
    }

    return occurrences.filter((occ) => !occ.skippedDates?.includes(occ.date))
}
