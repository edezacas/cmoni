/** The columns the app may write, by table, in the order a restore must fill the tables. */
export const columns = {
    banks: ['name', 'color'],
    categories: ['name', 'type', 'spent_next_month'],
    concepts: ['category_id', 'name'],
    transactions: [
        'type', 'category_id', 'concept', 'concept_id', 'amount', 'periodicity', 'periodicity_multiplier',
        'date', 'end_date', 'repeats_annually', 'bank_id', 'notes', 'skipped_dates',
    ],
}

function txToApp(row) {
    const {category_id, bank_id, concept_id, periodicity_multiplier, end_date, repeats_annually, skipped_dates, ...rest} = row
    return {
        ...rest,
        categoryId:            category_id,
        bankId:                bank_id,
        conceptId:             concept_id,
        periodicityMultiplier: periodicity_multiplier,
        endDate:               end_date,
        repeatsAnnually:       !!repeats_annually,
        skippedDates:          JSON.parse(skipped_dates),
    }
}

function txToDB(data) {
    const {categoryId, bankId, conceptId, periodicityMultiplier, endDate, repeatsAnnually, skippedDates, ...rest} = data
    return {
        ...rest,
        category_id:            categoryId ?? null,
        bank_id:                bankId ?? null,
        concept_id:             conceptId ?? null,
        periodicity_multiplier: periodicityMultiplier ?? 1,
        end_date:               endDate ?? null,
        repeats_annually:       repeatsAnnually ? 1 : 0,
        // Left out when not given, so a form that does not know about them keeps them.
        skipped_dates:          skippedDates === undefined ? undefined : JSON.stringify(skippedDates),
    }
}

/** The day before an ISO date ('YYYY-MM-DD'), whatever the time zone. */
function dayBefore(iso) {
    const d = new Date(iso + 'T00:00:00Z')
    d.setUTCDate(d.getUTCDate() - 1)
    return d.toISOString().slice(0, 10)
}

/** The app's data on an open SQLite database. Synchronous: it runs in the database worker. */
export function repository(db) {
    const given = (table, row) => columns[table].filter((c) => row[c] !== undefined)

    function insert(table, row) {
        const cols = given(table, row)
        db.exec({
            sql: `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
            bind: cols.map((c) => row[c]),
        })
        return Number(db.selectValue('SELECT last_insert_rowid()'))
    }

    function update(table, id, row) {
        const cols = given(table, row)
        db.exec({sql: `UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, bind: [...cols.map((c) => row[c]), id]})
    }

    const byName = (table) => ({
        getAll: () => db.selectObjects(`SELECT * FROM ${table}`).sort((a, b) => a.name.localeCompare(b.name, 'es')),
        add: (data) => { insert(table, data) },
        update: (id, data) => update(table, id, data),
        delete: (id) => { db.exec({sql: `DELETE FROM ${table} WHERE id = ?`, bind: [id]}) },
    })

    const getTx = (id) => txToApp(db.selectObject('SELECT * FROM transactions WHERE id = ?', [id]))
    const updateTx = (id, data) => update('transactions', id, txToDB(data))
    const deleteTx = (id) => { db.exec({sql: 'DELETE FROM transactions WHERE id = ?', bind: [id]}) }
    const skip = (id, date) => {
        const {skippedDates} = getTx(id)
        if (!skippedDates.includes(date)) update('transactions', id, {skipped_dates: JSON.stringify([...skippedDates, date].sort())})
    }

    return {
        banks: byName('banks'),
        categories: byName('categories'),
        concepts: byName('concepts'),

        transactions: {
            getAll: () => db.selectObjects('SELECT * FROM transactions ORDER BY date DESC, id DESC').map(txToApp),
            add: (data) => { insert('transactions', txToDB(data)) },
            update: updateTx,
            delete: deleteTx,

            /** Leaves one occurrence out of a recurring series. */
            skipOccurrence: skip,
            /** Puts a transaction back exactly as it was, with its id, whether it was changed or deleted. */
            restore(tx) {
                const row = {...txToDB(tx), id: tx.id}
                const cols = Object.keys(row).filter((c) => row[c] !== undefined)
                db.exec({
                    sql: `INSERT OR REPLACE INTO transactions (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
                    bind: cols.map((c) => row[c]),
                })
            },

            /** Leaves one occurrence out of a series and records `data` in its place. */
            replaceOccurrence(id, date, data) {
                db.transaction(() => {
                    skip(id, date)
                    insert('transactions', txToDB(data))
                })
            },

            /** Stops a series before `date`; a series left with no occurrences is deleted. */
            endBefore(id, date) {
                if (date <= getTx(id).date) deleteTx(id)
                else update('transactions', id, {end_date: dayBefore(date)})
            },

            /**
             * Applies `data` to a series from `data.date` on: the old series ends the
             * day before and a new one starts, keeping the dates skipped from then on.
             */
            splitAt(id, data) {
                const old = getTx(id)
                if (data.date <= old.date) return updateTx(id, data)
                db.transaction(() => {
                    update('transactions', id, {end_date: dayBefore(data.date)})
                    insert('transactions', txToDB({...data, skippedDates: old.skippedDates.filter((d) => d >= data.date)}))
                })
            },
        },

        /**
         * Replaces everything with a JSON export of the version that kept its
         * data in Supabase. Records get new ids, so their links are remapped.
         */
        importData(json) {
            if (!json.banks || !json.categories || !json.transactions) {
                throw new Error('Formato inválido. Usa un archivo exportado desde cMoni.')
            }
            db.transaction(() => {
                for (const table of Object.keys(columns).reverse()) db.exec(`DELETE FROM ${table}`)
                const bankMap = new Map(json.banks.map((b) => [b.id, insert('banks', b)]))
                // Exports older than the setting get the same default as an older database.
                const catMap = new Map(json.categories.map((c) => [c.id, insert('categories', {
                    spent_next_month: c.name === 'Sueldo' && c.type === 'ingreso' ? 1 : 0, ...c,
                })]))
                const conceptMap = new Map(
                    (json.concepts ?? []).map((co) => [co.id, insert('concepts', {name: co.name, category_id: catMap.get(co.category_id)})]),
                )
                for (const tx of json.transactions) {
                    insert('transactions', txToDB({
                        ...tx,
                        categoryId: catMap.get(tx.categoryId),
                        bankId:     bankMap.get(tx.bankId),
                        conceptId:  conceptMap.get(tx.conceptId),
                    }))
                }
            })
        },
    }
}
