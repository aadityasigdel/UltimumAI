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
  constructor(databasePath, initialMigration, workflowMigration = null, capsuleMigration = null, providerEvidenceMigration = null) {
    this.databasePath = databasePath
    this.migrations = [
      { version: 1, name: '001_initial.sql', sql: initialMigration },
      ...(workflowMigration
        ? [{ version: 2, name: '002_p2_workflows.sql', sql: workflowMigration }]
        : []),
      ...(workflowMigration && capsuleMigration
        ? [{ version: 3, name: '003_p2_capsule_handoff.sql', sql: capsuleMigration }]
        : []),
      ...(workflowMigration && capsuleMigration && providerEvidenceMigration
        ? [{ version: 4, name: '004_p3_provider_evidence.sql', sql: providerEvidenceMigration }]
        : [])
    ]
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
      if (this.database.pragma('foreign_keys', { simple: true }) !== 1) {
        throw new DatabaseUnavailableError()
      }
      if (this.database.pragma('foreign_key_check').length !== 0) {
        throw new DatabaseUnavailableError()
      }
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
      applied.length > this.migrations.length ||
      applied.some(
        (migration, index) =>
          migration.version !== this.migrations[index].version ||
          migration.name !== this.migrations[index].name
      )
    ) {
      throw new DatabaseUnavailableError()
    }

    for (const migration of this.migrations.slice(applied.length)) {
      database.transaction(() => {
        database.exec(migration.sql)
        database
          .prepare(
            'INSERT INTO schema_migrations(version, name, applied_at) VALUES (?, ?, ?)'
          )
          .run(migration.version, migration.name, new Date().toISOString())
      })()
    }
  }

  requireDatabase() {
    if (!this.database) throw new DatabaseUnavailableError()
    return this.database
  }
}
