import Database from 'better-sqlite3'
import initialMigration from './migrations/001_initial.sql?raw'

export class DatabaseUnavailableError extends Error {
  constructor() {
    super('Local database unavailable')
    this.name = 'DatabaseUnavailableError'
  }
}

export class DatabaseClient {
  private database: Database.Database | null = null

  constructor(private readonly databasePath: string) {}

  open(): void {
    if (this.database) return

    try {
      this.database = new Database(this.databasePath)
      this.database.pragma('foreign_keys = ON')
      if (this.databasePath !== ':memory:') {
        this.database.pragma('journal_mode = WAL')
      }
      this.migrate()
    } catch (error) {
      this.database?.close()
      this.database = null
      throw new DatabaseUnavailableError()
    }
  }

  close(): void {
    if (!this.database) return
    this.database.close()
    this.database = null
  }

  transaction<T>(operation: () => T): T {
    const database = this.requireDatabase()
    return database.transaction(operation)()
  }

  prepare<T = unknown>(sql: string): {
    all(...parameters: unknown[]): T[]
    get(...parameters: unknown[]): T | undefined
    run(...parameters: unknown[]): { changes: number }
  } {
    const database = this.requireDatabase()
    try {
      return database.prepare(sql) as unknown as {
        all(...parameters: unknown[]): T[]
        get(...parameters: unknown[]): T | undefined
        run(...parameters: unknown[]): { changes: number }
      }
    } catch {
      throw new DatabaseUnavailableError()
    }
  }

  fts5Available(): boolean {
    const database = this.requireDatabase()
    const row = database
      .prepare("SELECT sqlite_compileoption_used('ENABLE_FTS5') AS enabled")
      .get() as { enabled: number } | undefined
    return row?.enabled === 1
  }

  migrationVersions(): number[] {
    const database = this.requireDatabase()
    const rows = database
      .prepare('SELECT version FROM schema_migrations ORDER BY version')
      .all() as Array<{ version: number }>
    return rows.map((row) => row.version)
  }

  private migrate(): void {
    const database = this.requireDatabase()
    database.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `)

    const applied = database
      .prepare('SELECT 1 FROM schema_migrations WHERE version = ?')
      .get(1)
    if (applied) return

    database.transaction(() => {
      database.exec(initialMigration)
      database
        .prepare(
          'INSERT INTO schema_migrations(version, name, applied_at) VALUES (?, ?, ?)'
        )
        .run(1, '001_initial.sql', new Date().toISOString())
    })()
  }

  private requireDatabase(): Database.Database {
    if (!this.database) throw new DatabaseUnavailableError()
    return this.database
  }
}
