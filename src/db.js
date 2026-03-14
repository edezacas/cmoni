/**
 * db.js — Capa de servicio sobre Supabase
 *
 * Traduce entre el formato de la app (camelCase) y el esquema
 * de la base de datos (snake_case). Las políticas RLS de Supabase
 * garantizan que cada usuario solo acceda a sus propios datos.
 */
import {supabase} from './supabase.js'

// ── Transformaciones camelCase ↔ snake_case ──────────────────────────────────

function txToApp(row) {
    const {category_id, bank_id, ...rest} = row
    return {...rest, categoryId: category_id, bankId: bank_id}
}

function txToDB(data) {
    const {categoryId, bankId, id, created_at, ...rest} = data
    return {
        ...rest,
        category_id: categoryId ?? null,
        bank_id: bankId ?? null,
    }
}

// ── Helper para lanzar errores de Supabase ───────────────────────────────────

function check({error}) {
    if (error) throw new Error(error.message)
}

// ── Banco activo ─────────────────────────────────────────────────────────────

async function userId() {
    const {data: {user}} = await supabase.auth.getUser()
    return user.id
}

// ── API pública ───────────────────────────────────────────────────────────────

export const db = {

    transactions: {
        async getAll() {
            const {data, error} = await supabase
                .from('transactions')
                .select('*')
                .order('date', {ascending: false})
            if (error) throw new Error(error.message)
            return data.map(txToApp)
        },
        async add(data) {
            const uid = await userId()
            check(await supabase.from('transactions').insert({...txToDB(data), user_id: uid}))
        },
        async update(id, data) {
            check(await supabase.from('transactions').update(txToDB(data)).eq('id', id))
        },
        async delete(id) {
            check(await supabase.from('transactions').delete().eq('id', id))
        },
    },

    banks: {
        async getAll() {
            const {data, error} = await supabase.from('banks').select('*').order('name')
            if (error) throw new Error(error.message)
            return data
        },
        async add(data) {
            const uid = await userId()
            check(await supabase.from('banks').insert({...data, user_id: uid}))
        },
        async update(id, data) {
            check(await supabase.from('banks').update(data).eq('id', id))
        },
        async delete(id) {
            check(await supabase.from('banks').delete().eq('id', id))
        },
    },

    categories: {
        async getAll() {
            const {data, error} = await supabase.from('categories').select('*').order('name')
            if (error) throw new Error(error.message)
            return data
        },
        async add(data) {
            const uid = await userId()
            check(await supabase.from('categories').insert({...data, user_id: uid}))
        },
        async update(id, data) {
            check(await supabase.from('categories').update(data).eq('id', id))
        },
        async delete(id) {
            check(await supabase.from('categories').delete().eq('id', id))
        },
    },

    admin: {
        async getUsers() {
            const {data, error} = await supabase
                .from('profiles')
                .select('*')
                .order('created_at')
            if (error) throw new Error(error.message)
            return data
        },
        async updateUserRoles(id, roles) {
            check(await supabase.from('profiles').update({roles}).eq('id', id))
        },
        async getMetrics() {
            const [{count: userCount}, {count: txCount}] = await Promise.all([
                supabase.from('profiles').select('*', {count: 'exact', head: true}),
                supabase.from('transactions').select('*', {count: 'exact', head: true}),
            ])
            return {userCount: userCount ?? 0, txCount: txCount ?? 0}
        },
    },
}

// ── Datos iniciales (se llama tras el primer login) ──────────────────────────

export async function seedInitialData() {
    const {data} = await supabase.from('banks').select('id').limit(1)
    if (data?.length > 0) return  // Ya hay datos

    const uid = await userId()

    await supabase.from('banks').insert([
        {name: 'Santander', color: '#EC0000', user_id: uid},
        {name: 'CaixaBank', color: '#007BC4', user_id: uid},
        {name: 'Revolut', color: '#191C1F', user_id: uid},
        {name: 'EBN Banco', color: '#FF6B35', user_id: uid},
    ])

    await supabase.from('categories').insert([
        {name: 'Sueldo', type: 'ingreso', user_id: uid},
        {name: 'Otros ingresos', type: 'ingreso', user_id: uid},
        {name: 'Vivienda', type: 'gasto', user_id: uid},
        {name: 'Parking & Vehículos', type: 'gasto', user_id: uid},
        {name: 'Niños', type: 'gasto', user_id: uid},
        {name: 'Autónomo', type: 'gasto', user_id: uid},
        {name: 'Varios', type: 'gasto', user_id: uid},
        {name: 'Ahorro', type: 'ahorro', user_id: uid},
        {name: 'Inversión', type: 'inversion', user_id: uid},
    ])
}

// ── Exportación / Importación ─────────────────────────────────────────────────

export async function exportData() {
    const [{data: transactions}, {data: banks}, {data: categories}] = await Promise.all([
        supabase.from('transactions').select('*').order('date', {ascending: false}),
        supabase.from('banks').select('*'),
        supabase.from('categories').select('*'),
    ])
    return {
        version: 2,
        exportedAt: new Date().toISOString(),
        banks,
        categories,
        transactions: transactions.map(txToApp),
    }
}

export async function importData(json) {
    if (!json.banks || !json.categories || !json.transactions) {
        throw new Error('Formato inválido. Usa un archivo exportado desde cMoni.')
    }

    const uid = await userId()

    // 1. Borrar datos actuales del usuario
    await supabase.from('transactions').delete().eq('user_id', uid)
    await supabase.from('banks').delete().eq('user_id', uid)
    await supabase.from('categories').delete().eq('user_id', uid)

    // 2. Insertar bancos y construir mapa de IDs antiguo → nuevo
    const bankMap = {}
    for (const b of json.banks) {
        const {data} = await supabase
            .from('banks')
            .insert({name: b.name, color: b.color, user_id: uid})
            .select('id').single()
        bankMap[b.id] = data.id
    }

    // 3. Insertar categorías y construir mapa de IDs
    const catMap = {}
    for (const c of json.categories) {
        const {data} = await supabase
            .from('categories')
            .insert({name: c.name, type: c.type, user_id: uid})
            .select('id').single()
        catMap[c.id] = data.id
    }

    // 4. Insertar transacciones remapeando las FK
    const rows = json.transactions.map((tx) => ({
        user_id: uid,
        type: tx.type,
        category_id: catMap[tx.categoryId] ?? null,
        bank_id: bankMap[tx.bankId] ?? null,
        concept: tx.concept,
        amount: tx.amount,
        periodicity: tx.periodicity,
        date: tx.date,
        notes: tx.notes ?? null,
    }))

    if (rows.length > 0) {
        check(await supabase.from('transactions').insert(rows))
    }
}
