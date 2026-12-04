/** The columns the app may write, by table, in the order a restore must fill the tables. */
export const columns = {
    banks: ['name', 'color'],
    categories: ['name', 'type'],
    concepts: ['category_id', 'name'],
    transactions: [
        'type', 'category_id', 'concept', 'concept_id', 'amount', 'periodicity', 'periodicity_multiplier',
        'date', 'end_date', 'repeats_annually', 'bank_id', 'notes',
    ],
}

function txToApp(row) {
    const {category_id, bank_id, concept_id, periodicity_multiplier, end_date, repeats_annually, ...rest} = row
    return {
        ...rest,
        categoryId:            category_id,
        bankId:                bank_id,
        conceptId:             concept_id,
        periodicityMultiplier: periodicity_multiplier,
        endDate:               end_date,
        repeatsAnnually:       !!repeats_annually,
    }
}

function txToDB(data) {
    const {categoryId, bankId, conceptId, periodicityMultiplier, endDate, repeatsAnnually, ...rest} = data
    return {
        ...rest,
        category_id:            categoryId ?? null,
        bank_id:                bankId ?? null,
        concept_id:             conceptId ?? null,
        periodicity_multiplier: periodicityMultiplier ?? 1,
        end_date:               endDate ?? null,
        repeats_annually:       repeatsAnnually ? 1 : 0,
    }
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

    return {
        banks: byName('banks'),
        categories: byName('categories'),
        concepts: byName('concepts'),

        transactions: {
            getAll: () => db.selectObjects('SELECT * FROM transactions ORDER BY date DESC, id DESC').map(txToApp),
            add: (data) => { insert('transactions', txToDB(data)) },
            update: (id, data) => update('transactions', id, txToDB(data)),
            delete: (id) => { db.exec({sql: 'DELETE FROM transactions WHERE id = ?', bind: [id]}) },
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
                const catMap = new Map(json.categories.map((c) => [c.id, insert('categories', c)]))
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
