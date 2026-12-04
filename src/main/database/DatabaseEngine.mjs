import Database from 'better-sqlite3'
import { DatabaseUnavailableError } from './errors.mjs'

function isSqliteError(error) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    error.code.startsWith('SQLITE_')
  )
}

export class DatabaseEngine {
  constructor(databasePath, initialMigration) {
    this.databasePath = databasePath
    this.initialMigration = initialMigration
    this.database = null
  }

  open() {
    if (this.database) return

    try {
      this.database = new Database(this.databasePath)
      this.database.pragma('foreign_keys = ON')
      if (this.databasePath !== ':memory:') {
        this.database.pragma('journal_mode = WAL')
      }
      this.migrate()
    } catch {
      this.database?.close()
      this.database = null
      throw new DatabaseUnavailableError()
    }
  }

  close() {
    if (!this.database) return
    this.database.close()
    this.database = null
  }

  transaction(operation) {
    const database = this.requireDatabase()
    try {
      return database.transaction(operation)()
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (isSqliteError(error)) throw new DatabaseUnavailableError()
      throw error
    }
  }

  prepare(sql) {
    const database = this.requireDatabase()
    let statement
    try {
      statement = database.prepare(sql)
    } catch {
      throw new DatabaseUnavailableError()
    }

    return new Proxy(statement, {
      get(target, property) {
        const member = Reflect.get(target, property, target)
        if (typeof member !== 'function') return member
        if (property === 'run' || property === 'get' || property === 'all') {
          return (...args) => {
            try {
              return member.apply(target, args)
            } catch {
              throw new DatabaseUnavailableError()
            }
          }
        }
        return member.bind(target)
      }
    })
  }

  fts5Available() {
    const database = this.requireDatabase()
    const row = database
      .prepare("SELECT sqlite_compileoption_used('ENABLE_FTS5') AS enabled")
      .get()
    return row?.enabled === 1
  }

  migrationVersions() {
    const database = this.requireDatabase()
    const rows = database
      .prepare('SELECT version FROM schema_migrations ORDER BY version')
      .all()
    return rows.map((row) => row.version)
  }

  migrate() {
    const database = this.requireDatabase()
    database.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `)

    const applied = database
      .prepare('SELECT version, name FROM schema_migrations ORDER BY version')
      .all()
    if (
      applied.length > 1 ||
      (applied.length === 1 &&
        (applied[0].version !== 1 || applied[0].name !== '001_initial.sql'))
    ) {
      throw new DatabaseUnavailableError()
    }
    if (applied.length === 1) return

    database.transaction(() => {
      database.exec(this.initialMigration)
      database
        .prepare(
          'INSERT INTO schema_migrations(version, name, applied_at) VALUES (?, ?, ?)'
        )
        .run(1, '001_initial.sql', new Date().toISOString())
    })()
  }

  requireDatabase() {
    if (!this.database) throw new DatabaseUnavailableError()
    return this.database
  }
}
