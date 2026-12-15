import Database from 'better-sqlite3'
import { randomUUID } from 'node:crypto'
import { existsSync, renameSync, unlinkSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseUnavailableError } from './errors.mjs'

export const PORTABLE_BACKUP_TABLES = [
  'projects',
  'conversations',
  'messages',
  'memory_items',
  'memory_versions',
  'context_capsules',
  'context_capsule_revisions',
  'context_capsule_sources',
  'context_capsule_revision_details',
  'context_capsule_source_snapshots',
  'capsule_handoff_records',
  'skills',
  'skill_versions',
  'skill_metadata',
  'skill_selections',
  'audit_events'
]

const PORTABLE_COLUMNS = {
  projects: ['id', 'name', 'status', 'created_at', 'updated_at'],
  conversations: [
    'id',
    'project_id',
    'origin',
    'metadata_status',
    'provider',
    'source',
    'source_timestamp',
    'actor',
    'imported_at',
    'created_at'
  ],
  messages: ['id', 'conversation_id', 'project_id', 'ordinal', 'speaker', 'content', 'created_at'],
  memory_items: [
    'id',
    'project_id',
    'source',
    'attribution',
    'source_timestamp',
    'current_version',
    'status',
    'created_at',
    'updated_at',
    'deleted_at'
  ],
  memory_versions: [
    'id',
    'memory_id',
    'project_id',
    'version',
    'content',
    'source',
    'attribution',
    'source_timestamp',
    'actor',
    'created_at'
  ],
  context_capsules: ['id', 'project_id', 'name', 'current_revision', 'created_at', 'updated_at'],
  context_capsule_revisions: [
    'id',
    'capsule_id',
    'project_id',
    'revision',
    'content',
    'review_state',
    'created_at'
  ],
  context_capsule_sources: [
    'id',
    'revision_id',
    'project_id',
    'source_type',
    'source_id',
    'source_revision',
    'position',
    'deletion_state'
  ],
  context_capsule_revision_details: [
    'revision_id',
    'user_text',
    'omissions_json',
    'truncations_json'
  ],
  context_capsule_source_snapshots: [
    'source_ref_id',
    'source_label',
    'provenance_json',
    'content_snapshot',
    'rendered_block',
    'redacted_block'
  ],
  capsule_handoff_records: [
    'id',
    'project_id',
    'capsule_id',
    'revision_id',
    'operation',
    'snapshot_sha256',
    'created_at'
  ],
  skills: [
    'id',
    'project_id',
    'name',
    'source',
    'publisher',
    'status',
    'created_at',
    'updated_at'
  ],
  skill_versions: [
    'id',
    'skill_id',
    'project_id',
    'version',
    'instruction_content',
    'imported_at',
    'actor'
  ],
  skill_metadata: ['skill_id', 'project_id', 'attribution', 'scope'],
  skill_selections: ['project_id', 'skill_id', 'skill_version_id', 'selected_at'],
  audit_events: [
    'id',
    'project_id',
    'event_type',
    'actor',
    'subject_type',
    'subject_id',
    'created_at'
  ]
}

const PORTABLE_PRIMARY_KEYS = {
  projects: ['id'],
  conversations: ['id'],
  messages: ['id'],
  memory_items: ['id'],
  memory_versions: ['id'],
  context_capsules: ['id'],
  context_capsule_revisions: ['id'],
  context_capsule_sources: ['id'],
  context_capsule_revision_details: ['revision_id'],
  context_capsule_source_snapshots: ['source_ref_id'],
  capsule_handoff_records: ['id'],
  skills: ['id'],
  skill_versions: ['id'],
  skill_metadata: ['skill_id'],
  skill_selections: ['project_id', 'skill_id'],
  audit_events: ['id']
}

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
    this.recoveryRequired = true
    this.recoveryMessage = 'Database startup has not completed.'
  }

  open() {
    if (this.database) return

    let liveDatabase = null
    let stagedDatabase = null
    let stagingPath = null
    let rollbackPath = null
    let promoted = false
    try {
      liveDatabase = new Database(this.databasePath)
      this.configureDatabase(liveDatabase, false)
      if (this.databasePath === ':memory:') {
        this.database = liveDatabase
        liveDatabase = null
        this.migrate()
        this.verifyDatabase(this.database)
        this.recoveryRequired = false
        return
      }

      const applied = this.appliedMigrations(liveDatabase)
      if (applied.length === this.migrations.length) {
        this.configureDatabase(liveDatabase)
        this.verifyForeignKeys(liveDatabase)
        this.database = liveDatabase
        liveDatabase = null
        this.recoveryRequired = false
        return
      }

      const directory = dirname(resolve(this.databasePath))
      const suffix = randomUUID()
      stagingPath = resolve(directory, `.uaw-migration-${suffix}.sqlite`)
      rollbackPath = resolve(directory, `.uaw-rollback-${suffix}.sqlite`)
      this.createSnapshot(stagingPath, liveDatabase)

      stagedDatabase = new Database(stagingPath)
      this.configureDatabase(stagedDatabase, false)
      this.createSnapshot(rollbackPath, stagedDatabase)
      this.migrate(stagedDatabase)
      this.verifyDatabase(stagedDatabase)
      stagedDatabase.close()
      stagedDatabase = null

      liveDatabase.close()
      liveDatabase = null
      this.promoteSnapshot(stagingPath)
      promoted = true

      this.database = new Database(this.databasePath)
      this.configureDatabase(this.database)
      unlinkSync(rollbackPath)
      rollbackPath = null
      this.recoveryRequired = false
      this.recoveryMessage = 'Database is available.'
    } catch {
      stagedDatabase?.close()
      liveDatabase?.close()
      this.database?.close()
      this.database = null
      let rollbackPreserved = false
      if (
        rollbackPath &&
        existsSync(rollbackPath) &&
        (promoted || !existsSync(this.databasePath))
      ) {
        try {
          renameSync(rollbackPath, this.databasePath)
          rollbackPath = null
        } catch {
          rollbackPreserved = true
        }
      }
      this.removeIfPresent(stagingPath)
      if (!rollbackPreserved) this.removeIfPresent(rollbackPath)
      this.recoveryRequired = true
      this.recoveryMessage = rollbackPreserved
        ? `Database recovery could not be completed. A private rollback snapshot remains at ${rollbackPath}; preserve it while reviewing recovery options.`
        : 'Database migration or integrity validation failed. Existing data was preserved; review recovery options before retrying.'
      throw new DatabaseUnavailableError()
    }
  }

  configureDatabase(database, useWal = this.databasePath !== ':memory:') {
    database.pragma('foreign_keys = ON')
    if (useWal && this.databasePath !== ':memory:') {
      database.pragma('journal_mode = WAL')
    }
  }

  appliedMigrations(database) {
    const table = database
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'")
      .get()
    if (!table) return []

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
    return applied
  }

  verifyForeignKeys(database) {
    if (database.pragma('foreign_keys', { simple: true }) !== 1) {
      throw new DatabaseUnavailableError()
    }
    if (database.pragma('foreign_key_check').length !== 0) {
      throw new DatabaseUnavailableError()
    }
  }

  verifyDatabase(database) {
    if (database.pragma('integrity_check', { simple: true }) !== 'ok') {
      throw new DatabaseUnavailableError()
    }
    this.verifyForeignKeys(database)
  }

  promoteSnapshot(stagingPath) {
    renameSync(stagingPath, this.databasePath)
  }

  removeIfPresent(path) {
    if (!path || !existsSync(path)) return
    try {
      unlinkSync(path)
    } catch {
      // Best-effort cleanup; the original database remains available.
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

  supportedMigrationVersions() {
    return this.migrations.map((migration) => migration.version)
  }

  health() {
    return this.recoveryRequired
      ? { status: 'recovery_required', message: this.recoveryMessage }
      : { status: 'ok', message: 'Database is available.' }
  }

  createSnapshot(destination, source = this.requireDatabase()) {
    source.prepare('VACUUM INTO ?').run(destination)
  }

  portableSchema() {
    try {
      const database = this.requireDatabase()
      for (const table of PORTABLE_BACKUP_TABLES) {
        const actualColumns = database
          .prepare(`PRAGMA table_info(${table})`)
          .all()
          .map((column) => column.name)
        if (
          actualColumns.length !== PORTABLE_COLUMNS[table].length ||
          actualColumns.some((column, index) => column !== PORTABLE_COLUMNS[table][index])
        ) {
          throw new DatabaseUnavailableError()
        }
      }
      return PORTABLE_COLUMNS
    } catch (error) {
      if (isSqliteError(error)) throw new DatabaseUnavailableError()
      throw error
    }
  }

  portableSnapshot() {
    const database = this.requireDatabase()
    const schema = this.portableSchema()
    const payload = Object.fromEntries(
      PORTABLE_BACKUP_TABLES.map((table) => [
        table,
        database.prepare(`SELECT ${schema[table].join(', ')} FROM ${table}`).all()
      ])
    )
    return { migrationVersions: this.migrationVersions(), payload }
  }

  portableCounts() {
    const database = this.requireDatabase()
    const count = (table) => database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count
    return {
      projectCount: count('projects'),
      conversationCount: count('conversations'),
      messageCount: count('messages'),
      memoryItemCount: count('memory_items'),
      capsuleCount: count('context_capsules'),
      skillCount: count('skills')
    }
  }

  portableHasIdentifierConflicts(payload) {
    try {
      const database = this.requireDatabase()
      return PORTABLE_BACKUP_TABLES.some((table) => {
        const primaryKey = PORTABLE_PRIMARY_KEYS[table]
        const predicate = primaryKey.map((column) => `${column} = ?`).join(' AND ')
        const existing = database.prepare(
          `SELECT 1 AS conflict FROM ${table} WHERE ${predicate} LIMIT 1`
        )
        const seen = new Set()
        return payload[table].some((row) => {
          if (
            primaryKey.some(
              (column) => typeof row[column] !== 'string' || row[column].length === 0
            )
          ) {
            return true
          }
          const key = JSON.stringify(primaryKey.map((column) => row[column]))
          if (seen.has(key)) return true
          seen.add(key)
          return Boolean(existing.get(...primaryKey.map((column) => row[column])))
        })
      })
    } catch (error) {
      if (isSqliteError(error)) throw new DatabaseUnavailableError()
      throw error
    }
  }

  importPortableData(payload) {
    const database = this.requireDatabase()
    try {
      database.transaction(() => {
        const schema = this.portableSchema()
        for (const table of PORTABLE_BACKUP_TABLES) {
          const columns = schema[table]
          if (payload[table].length === 0) continue
          const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns
            .map(() => '?')
            .join(', ')})`
          const insert = database.prepare(sql)
          for (const row of payload[table]) {
            insert.run(...columns.map((column) => row[column]))
          }
        }
        database.exec('DELETE FROM memory_fts')
        database.exec(`
          INSERT INTO memory_fts(memory_id, project_id, content)
          SELECT item.id, item.project_id, version.content
          FROM memory_items item
          JOIN memory_versions version
            ON version.memory_id = item.id
            AND version.project_id = item.project_id
            AND version.version = item.current_version
          WHERE item.status = 'active';
        `)
      })()
    } catch (error) {
      if (isSqliteError(error)) throw new DatabaseUnavailableError()
      throw error
    }
  }

  migrate(database = this.requireDatabase()) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `)

    const applied = this.appliedMigrations(database)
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
