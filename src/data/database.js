export const schemaVersion = 3

const types = "('ingreso','gasto','ahorro','inversion')"

/**
 * Creates the schema on first use or brings an older file up to date; restored
 * backups and devices that update late carry older versions. The whole state
 * of the app lives in this one database.
 */
export function openAppDatabase(db) {
    // SQLite ignores the foreign keys of a connection that does not ask for them.
    db.exec('PRAGMA foreign_keys = ON')
    const version = Number(db.selectValue('PRAGMA user_version'))
    if (version >= schemaVersion) return db
    db.transaction(() => {
        if (version < 1) create(db)
        // The dates a recurring series leaves out, as a JSON array of 'YYYY-MM-DD'.
        if (version < 2) db.exec("ALTER TABLE transactions ADD COLUMN skipped_dates TEXT NOT NULL DEFAULT '[]'")
        // Categories whose income is spent the month after it is received.
        if (version < 3) {
            db.exec('ALTER TABLE categories ADD COLUMN spent_next_month INTEGER NOT NULL DEFAULT 0')
            db.exec("UPDATE categories SET spent_next_month = 1 WHERE name = 'Sueldo' AND type = 'ingreso'")
        }
        db.exec(`PRAGMA user_version = ${schemaVersion}`)
    })
    return db
}

function create(db) {
    db.exec(`
CREATE TABLE banks (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  color      TEXT NOT NULL DEFAULT '#6366f1',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE categories (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ${types}),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE concepts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name        TEXT NOT NULL UNIQUE,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE transactions (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  type                   TEXT NOT NULL CHECK (type IN ${types}),
  category_id            INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  concept                TEXT,
  concept_id             INTEGER REFERENCES concepts(id) ON DELETE SET NULL,
  amount                 REAL NOT NULL,
  periodicity            TEXT NOT NULL CHECK (periodicity IN ('unico','diario','semanal','mensual','anual')),
  periodicity_multiplier INTEGER NOT NULL DEFAULT 1 CHECK (periodicity_multiplier >= 1),
  date                   TEXT NOT NULL,
  end_date               TEXT,
  repeats_annually       INTEGER NOT NULL DEFAULT 0,
  bank_id                INTEGER REFERENCES banks(id) ON DELETE SET NULL,
  notes                  TEXT,
  created_at             TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX transactions_date ON transactions (date);

INSERT INTO banks (name, color) VALUES
  ('Santander', '#EC0000'), ('CaixaBank', '#007BC4'), ('BBVA', '#191C1F'), ('ING Direct', '#FF6B35');
INSERT INTO categories (name, type) VALUES
  ('Sueldo', 'ingreso'), ('Otros ingresos', 'ingreso'),
  ('Vivienda', 'gasto'), ('Parking & Vehículos', 'gasto'), ('Niños', 'gasto'), ('Autónomo', 'gasto'), ('Varios', 'gasto'),
  ('Ahorro', 'ahorro'), ('Inversión', 'inversion');
`)
}
