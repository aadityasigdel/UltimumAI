import { createHash } from 'node:crypto'
import {
  closeSync,
  existsSync,
  ftruncateSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseClient } from '../src/main/database/DatabaseClient'
import { DatabaseEngine } from '../src/main/database/DatabaseEngine.mjs'
import { DatabaseWorkerClient } from '../src/main/database/DatabaseWorkerClient'
import { ProjectRepository } from '../src/main/projects/ProjectRepository'
import {
  BACKUP_CONTENT_WARNING,
  BackupArchiveRejectedError,
  BackupRecoveryService
} from '../src/main/workflows/BackupRecoveryService'

const require = createRequire(import.meta.url)
const NativeDatabase = require('better-sqlite3') as new (
  path: string,
  options?: { readonly?: boolean }
) => {
  close(): void
  exec(sql: string): void
  prepare(sql: string): { get(...parameters: unknown[]): Record<string, unknown> | undefined }
}
const files = new Set<string>()
const backupTables = [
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

function scratch(name: string): string {
  const path = join(process.cwd(), `.backup-recovery-${name}-${Math.random().toString(16).slice(2)}`)
  files.add(path)
  return path
}

function createService(
  client: ConstructorParameters<typeof BackupRecoveryService>[0]
): InstanceType<typeof BackupRecoveryService> {
  return new BackupRecoveryService(client, '0.1.0')
}

function readArchive(path: string): Record<string, any> {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, any>
}

function hashPayload(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex')
}

function seedPortableData(client: DatabaseClient, suffix = ''): string {
  const project = new ProjectRepository(client).create(`Portable${suffix}`)
  client.transaction(() => {
    client.prepare(
      `INSERT INTO conversations
       (id, project_id, origin, metadata_status, provider, source, source_timestamp, actor, imported_at, created_at)
       VALUES (?, ?, 'user_import', 'complete', 'manual', 'local', NULL, NULL, ?, ?)`
    ).run(`conversation-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO messages (id, conversation_id, project_id, ordinal, speaker, content, created_at)
       VALUES (?, ?, ?, 0, 'user', 'user-authored content', ?)`
    ).run(`message-${suffix || 'one'}`, `conversation-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO memory_items
       (id, project_id, source, attribution, source_timestamp, current_version, status, created_at, updated_at, deleted_at)
       VALUES (?, ?, 'user', NULL, NULL, 1, 'active', ?, ?, NULL)`
    ).run(`memory-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO memory_versions
       (id, memory_id, project_id, version, content, source, attribution, source_timestamp, actor, created_at)
       VALUES (?, ?, ?, 1, 'memory content', 'user', NULL, NULL, NULL, ?)`
    ).run(`memory-version-${suffix || 'one'}`, `memory-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO context_capsules (id, project_id, name, current_revision, created_at, updated_at)
       VALUES (?, ?, 'Capsule', 1, ?, ?)`
    ).run(`capsule-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO context_capsule_revisions
       (id, capsule_id, project_id, revision, content, review_state, created_at)
       VALUES (?, ?, ?, 1, 'capsule content', 'unreviewed', ?)`
    ).run(`revision-${suffix || 'one'}`, `capsule-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO context_capsule_sources
       (id, revision_id, project_id, source_type, source_id, source_revision, position, deletion_state)
       VALUES (?, ?, ?, 'conversation', ?, NULL, 0, 'available')`
    ).run(
      `capsule-source-${suffix || 'one'}`,
      `revision-${suffix || 'one'}`,
      project.id,
      `conversation-${suffix || 'one'}`
    )
    client.prepare(
      `INSERT INTO context_capsule_revision_details
       (revision_id, user_text, omissions_json, truncations_json)
       VALUES (?, 'authored capsule note', '[]', '[]')`
    ).run(`revision-${suffix || 'one'}`)
    client.prepare(
      `INSERT INTO context_capsule_source_snapshots
       (source_ref_id, source_label, provenance_json, content_snapshot, rendered_block, redacted_block)
       VALUES (?, 'Conversation', '{}', 'snapshot content', 'rendered content', 'redacted content')`
    ).run(`capsule-source-${suffix || 'one'}`)
    client.prepare(
      `INSERT INTO capsule_handoff_records
       (id, project_id, capsule_id, revision_id, operation, snapshot_sha256, created_at)
       VALUES (?, ?, ?, ?, 'copy', 'payload-hash', ?)`
    ).run(
      `handoff-${suffix || 'one'}`,
      project.id,
      `capsule-${suffix || 'one'}`,
      `revision-${suffix || 'one'}`,
      '2026-12-01T00:00:00.000Z'
    )
    client.prepare(
      `INSERT INTO skills (id, project_id, name, source, publisher, status, created_at, updated_at)
       VALUES (?, ?, 'Skill', 'user', NULL, 'active', ?, ?)`
    ).run(`skill-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO skill_versions (id, skill_id, project_id, version, instruction_content, imported_at, actor)
       VALUES (?, ?, ?, 1, 'instruction', ?, NULL)`
    ).run(`skill-version-${suffix || 'one'}`, `skill-${suffix || 'one'}`, project.id, '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO skill_metadata (skill_id, project_id, attribution, scope)
       VALUES (?, ?, NULL, 'project')`
    ).run(`skill-${suffix || 'one'}`, project.id)
    client.prepare(
      `INSERT INTO skill_selections (project_id, skill_id, skill_version_id, selected_at)
       VALUES (?, ?, ?, ?)`
    ).run(project.id, `skill-${suffix || 'one'}`, `skill-version-${suffix || 'one'}`, '2026-12-01T00:00:00.000Z')
    client.prepare(
      `INSERT INTO audit_events (id, project_id, event_type, actor, subject_type, subject_id, created_at)
       VALUES (?, ?, 'project.created', NULL, 'project', ?, ?)`
    ).run(`audit-${suffix || 'one'}`, project.id, project.id, '2026-12-01T00:00:00.000Z')
  })
  return project.id
}

afterEach(() => {
  for (const path of files) {
    for (const suffix of ['', '-wal', '-shm', '.staging', '.rollback']) {
      if (existsSync(`${path}${suffix}`)) unlinkSync(`${path}${suffix}`)
    }
  }
  files.clear()
})

describe('migration recovery and portable backups', () => {
  it('preserves the original database and exposes recovery health when a staged migration fails', () => {
    const path = scratch('failed-migration.sqlite')
    const initialMigration = readFileSync(
      join(process.cwd(), 'src', 'main', 'database', 'migrations', '001_initial.sql'),
      'utf8'
    )
    const initial = new DatabaseEngine(path, initialMigration)
    initial.open()
    initial.prepare(
      `INSERT INTO projects (id, name, status, created_at, updated_at)
       VALUES ('preserved-project', 'Preserved', 'active', 'a', 'a')`
    ).run()
    initial.close()

    const broken = new DatabaseEngine(
      path,
      initialMigration,
      'CREATE TABLE staged_probe (id TEXT PRIMARY KEY); INVALID SQL;'
    )
    expect(() => broken.open()).toThrow('Local database unavailable')
    expect(broken.health().status).toBe('recovery_required')
    broken.close()

    const inspection = new NativeDatabase(path, { readonly: true })
    expect(inspection.prepare('SELECT name FROM projects WHERE id = ?').get('preserved-project'))
      .toEqual({ name: 'Preserved' })
    expect(inspection.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get())
      .toEqual({ count: 1 })
    inspection.close()
  })

  it('captures committed WAL rows in the SQLite-native migration snapshot', () => {
    const path = scratch('wal-source.sqlite')
    const snapshot = scratch('wal-snapshot.sqlite')
    const initialMigration = readFileSync(
      join(process.cwd(), 'src', 'main', 'database', 'migrations', '001_initial.sql'),
      'utf8'
    )
    const engine = new DatabaseEngine(path, initialMigration)
    engine.open()
    const writer = new NativeDatabase(path)
    writer.exec('PRAGMA journal_mode = WAL')
    writer.exec(
      `INSERT INTO projects (id, name, status, created_at, updated_at)
       VALUES ('wal-project', 'Committed WAL', 'active', 'a', 'a')`
    )
    engine.createSnapshot(snapshot)

    const copy = new NativeDatabase(snapshot, { readonly: true })
    expect(copy.prepare('SELECT name FROM projects WHERE id = ?').get('wal-project'))
      .toEqual({ name: 'Committed WAL' })
    copy.close()
    writer.close()
    engine.close()
  })

  it('rejects unknown migration ordering without altering the source database', () => {
    const path = scratch('migration-order.sqlite')
    const initialMigration = readFileSync(
      join(process.cwd(), 'src', 'main', 'database', 'migrations', '001_initial.sql'),
      'utf8'
    )
    const client = new DatabaseEngine(path, initialMigration)
    client.open()
    client.close()
    const fixture = new NativeDatabase(path)
    fixture.exec(
      `DELETE FROM schema_migrations;
       INSERT INTO schema_migrations(version, name, applied_at)
       VALUES (2, '002_unknown.sql', 'a');`
    )
    fixture.close()

    const engine = new DatabaseEngine(path, initialMigration, 'CREATE TABLE next_table (id TEXT)')
    expect(() => engine.open()).toThrow('Local database unavailable')
    expect(engine.health().status).toBe('recovery_required')
    engine.close()

    const inspection = new NativeDatabase(path, { readonly: true })
    expect(inspection.prepare('SELECT version FROM schema_migrations').get())
      .toEqual({ version: 2 })
    inspection.close()
  })

  it('previews counts only and exports exactly the allowlisted tables with a payload checksum', async () => {
    const client = new DatabaseClient(':memory:')
    client.open()
    const projectId = seedPortableData(client)
    client.prepare(
      `INSERT INTO mcp_server_configs
       (id, project_id, name, transport, endpoint, credential_ref, enabled, created_at, updated_at)
       VALUES ('mcp-secret', ?, 'server', 'stdio', NULL, 'credential-secret', 0, 'a', 'a')`
    ).run(projectId)
    client.prepare(
      `INSERT INTO provider_permission_records
       (id, provider_id, capability_id, jurisdiction, account_scope, service_scope, feature_scope, created_at)
       VALUES ('provider-private', 'p', 'c', 'j', 'a', 's', 'f', 'a')`
    ).run()
    const path = scratch('portable.uaw')
    const service = createService(client)

    await expect(service.preview()).resolves.toEqual({
      projectCount: 1,
      conversationCount: 1,
      messageCount: 1,
      memoryItemCount: 1,
      capsuleCount: 1,
      skillCount: 1
    })
    expect(BACKUP_CONTENT_WARNING).toMatch(/not heuristically scrubbed/i)
    const snapshot = await service.createBackup(path)
    const archive = readArchive(path)
    expect(Object.keys(archive.payload).sort()).toEqual([...backupTables].sort())
    expect(archive.payload.projects).toHaveLength(1)
    expect(archive.payload.messages[0].content).toBe('user-authored content')
    expect(JSON.stringify(archive)).not.toContain('credential-secret')
    expect(JSON.stringify(archive)).not.toContain('provider-private')
    expect(JSON.stringify(archive)).not.toContain('mcp-secret')
    expect(snapshot).toEqual({
      format: 'uaw-backup-v1',
      applicationVersion: '0.1.0',
      migrationVersions: [1, 2, 3, 4],
      createdAt: expect.any(String),
      payloadSha256: hashPayload(archive.payload)
    })
    expect(archive.payloadSha256).toBe(snapshot.payloadSha256)
    client.close()
  })

  it('fails closed if a portable table gains an unreviewed column', async () => {
    const client = new DatabaseClient(':memory:')
    client.open()
    client.prepare('ALTER TABLE projects ADD COLUMN credential_ref TEXT').run()

    await expect(
      createService(client).createBackup(scratch('unreviewed-columns.uaw'))
    ).rejects.toThrow()
    client.close()
  })

  it('rejects backup creation with more than 100,000 rows before publishing the archive', async () => {
    const payload = Object.fromEntries(backupTables.map((table) => [table, []])) as Record<
      string,
      unknown[]
    >
    payload.audit_events = new Array(100_001)
    const path = scratch('too-many-rows-created.uaw')
    const service = createService({
      portableSnapshot: () => ({ migrationVersions: [1, 2, 3, 4], payload })
    } as never)

    await expect(service.createBackup(path)).rejects.toThrow(/100,000/)
    expect(existsSync(path)).toBe(false)
  })

  it('rejects backup creation above 50 MiB before publishing the archive', async () => {
    const payload = Object.fromEntries(backupTables.map((table) => [table, []])) as Record<
      string,
      unknown[]
    >
    payload.audit_events = [{ content: 'x'.repeat(50 * 1024 * 1024) }]
    const path = scratch('oversized-created.uaw')
    const service = createService({
      portableSnapshot: () => ({ migrationVersions: [1, 2, 3, 4], payload })
    } as never)

    await expect(service.createBackup(path)).rejects.toThrow(/50 MiB/)
    expect(existsSync(path)).toBe(false)
  })

  it('rejects restore archives larger than 50 MiB before parsing', async () => {
    const path = scratch('oversized.uaw')
    const descriptor = openSync(path, 'w')
    ftruncateSync(descriptor, 50 * 1024 * 1024 + 1)
    closeSync(descriptor)

    const target = new DatabaseClient(':memory:')
    target.open()
    await expect(createService(target).restoreBackup(path)).rejects.toThrow(/50 MiB/)
    expect(new ProjectRepository(target).list()).toHaveLength(0)
    target.close()
  })

  it('rejects more than 100,000 rows across the whole payload before validation', async () => {
    const payload = Object.fromEntries(backupTables.map((table) => [table, []])) as Record<
      string,
      unknown[]
    >
    payload.projects = new Array(50_000)
    payload.audit_events = new Array(50_001)
    const archivePath = scratch('too-many-rows.uaw')
    writeFileSync(
      archivePath,
      JSON.stringify({
        format: 'uaw-backup-v1',
        applicationVersion: '0.1.0',
        migrationVersions: [1, 2, 3, 4],
        createdAt: '2026-12-01T00:00:00.000Z',
        payloadSha256: '0'.repeat(64),
        payload
      })
    )

    const target = new DatabaseClient(':memory:')
    target.open()
    await expect(createService(target).restoreBackup(archivePath)).rejects.toThrow(/100,000/)
    expect(new ProjectRepository(target).list()).toHaveLength(0)
    target.close()
  })

  it('validates large memory and capsule relationships through indexed lookups', async () => {
    const schemaClient = new DatabaseClient(':memory:')
    schemaClient.open()
    const schema = schemaClient.portableSchema()
    schemaClient.close()

    const projectId = 'indexed-project'
    const timestamp = '2026-12-01T00:00:00.000Z'
    const payload = Object.fromEntries(backupTables.map((table) => [table, []])) as Record<
      string,
      any[]
    >
    payload.projects.push({
      id: projectId,
      name: 'Indexed',
      status: 'active',
      created_at: timestamp,
      updated_at: timestamp
    })
    const relatedRecordCount = 20_000
    for (let index = 0; index < relatedRecordCount; index += 1) {
      const id = String(index)
      payload.memory_items.push({
        id: `memory-${id}`,
        project_id: projectId,
        source: 'user',
        attribution: null,
        source_timestamp: null,
        current_version: 1,
        status: 'active',
        created_at: timestamp,
        updated_at: timestamp,
        deleted_at: null
      })
      payload.memory_versions.push({
        id: `memory-version-${id}`,
        memory_id: `memory-${id}`,
        project_id: projectId,
        version: 1,
        content: 'content',
        source: 'user',
        attribution: null,
        source_timestamp: null,
        actor: null,
        created_at: timestamp
      })
      payload.context_capsules.push({
        id: `capsule-${id}`,
        project_id: projectId,
        name: `Capsule ${id}`,
        current_revision: 1,
        created_at: timestamp,
        updated_at: timestamp
      })
      payload.context_capsule_revisions.push({
        id: `revision-${id}`,
        capsule_id: `capsule-${id}`,
        project_id: projectId,
        revision: 1,
        content: 'content',
        review_state: 'unreviewed',
        created_at: timestamp
      })
    }

    let imported = false
    const database = {
      health: () => ({ status: 'ok' as const, message: 'ready' }),
      supportedMigrationVersions: () => [1, 2, 3, 4],
      portableSchema: () => schema,
      portableSnapshot: () => ({ migrationVersions: [1, 2, 3, 4], payload }),
      portableCounts: () => ({
        projectCount: 0,
        conversationCount: 0,
        messageCount: 0,
        memoryItemCount: 0,
        capsuleCount: 0,
        skillCount: 0
      }),
      portableHasIdentifierConflicts: () => false,
      importPortableData: () => {
        imported = true
      }
    }
    const archivePath = scratch('indexed-relations.uaw')
    writeFileSync(
      archivePath,
      JSON.stringify({
        format: 'uaw-backup-v1',
        applicationVersion: '0.1.0',
        migrationVersions: [1, 2, 3, 4],
        createdAt: timestamp,
        payloadSha256: hashPayload(payload),
        payload
      })
    )

    const service = new BackupRecoveryService(
      database as ConstructorParameters<typeof BackupRecoveryService>[0],
      '0.1.0'
    )
    await expect(service.restoreBackup(archivePath)).resolves.toEqual({
      importedProjectCount: 1,
      restoredMigrationVersions: [1, 2, 3, 4]
    })
    expect(imported).toBe(true)
  }, 15_000)

  it.each([
    ['unsupported format', (archive: any) => { archive.format = 'future-format' }],
    ['unsupported app version', (archive: any) => { archive.applicationVersion = '99.0.0' }],
    ['unsupported migration versions', (archive: any) => { archive.migrationVersions = [1, 2, 3] }],
    ['malformed metadata', (archive: any) => { archive.createdAt = 'not-a-date' }],
    ['tampered payload', (archive: any) => { archive.payload.projects[0].name = 'tampered' }],
    ['unknown top-level field', (archive: any) => { archive.unexpected = true }],
    ['unknown payload table', (archive: any) => { archive.payload.mcp_server_configs = [] }],
    ['unknown record field', (archive: any) => {
      archive.payload.projects[0].credential_ref = 'secret'
      archive.payloadSha256 = hashPayload(archive.payload)
    }],
    ['broken project ownership', (archive: any) => {
      archive.payload.messages[0].project_id = 'missing'
      archive.payloadSha256 = hashPayload(archive.payload)
    }]
  ])('rejects %s archives without importing any project', async (_label, mutate) => {
    const source = new DatabaseClient(':memory:')
    source.open()
    seedPortableData(source)
    const archivePath = scratch('invalid-source.uaw')
    await createService(source).createBackup(archivePath)
    source.close()

    const archive = readArchive(archivePath)
    mutate(archive)
    const invalidPath = scratch('invalid-copy.uaw')
    writeFileSync(invalidPath, JSON.stringify(archive))

    const target = new DatabaseClient(':memory:')
    target.open()
    await expect(createService(target).restoreBackup(invalidPath)).rejects.toThrow()
    expect(new ProjectRepository(target).list()).toHaveLength(0)
    target.close()
  })

  it('rejects malformed JSON archives', async () => {
    const path = scratch('malformed.uaw')
    writeFileSync(path, '{not json')
    const target = new DatabaseClient(':memory:')
    target.open()
    await expect(createService(target).restoreBackup(path)).rejects.toBeInstanceOf(
      BackupArchiveRejectedError
    )
    expect(new ProjectRepository(target).list()).toHaveLength(0)
    target.close()
  })

  it('preserves raw database failures during restore preparation', async () => {
    const source = new DatabaseClient(':memory:')
    source.open()
    seedPortableData(source)
    const archivePath = scratch('raw-conflict-failure.uaw')
    await createService(source).createBackup(archivePath)
    source.close()

    const target = new DatabaseClient(':memory:')
    target.open()
    const rawFailure = new Error('SQLITE_BUSY')
    target.portableHasIdentifierConflicts = (() => {
      throw rawFailure
    }) as typeof target.portableHasIdentifierConflicts

    await expect(createService(target).prepareRestore(archivePath)).rejects.toBe(rawFailure)
    target.close()
  })

  it('rejects any project ID conflict before importing other projects or records', async () => {
    const source = new DatabaseClient(':memory:')
    source.open()
    const conflictingId = seedPortableData(source, 'first')
    seedPortableData(source, 'second')
    const archivePath = scratch('conflicting-source.uaw')
    await createService(source).createBackup(archivePath)
    source.close()

    const target = new DatabaseClient(':memory:')
    target.open()
    target.prepare(
      `INSERT INTO projects (id, name, status, created_at, updated_at)
       VALUES (?, 'Existing', 'active', 'a', 'a')`
    ).run(conflictingId)
    await expect(createService(target).restoreBackup(archivePath)).rejects.toThrow()
    expect(new ProjectRepository(target).list().map((project) => project.id)).toEqual([conflictingId])
    expect(target.prepare('SELECT COUNT(*) AS count FROM conversations').get()).toEqual({ count: 0 })
    target.close()
  })

  it('rejects a record ID conflict without importing the archive project or its other records', async () => {
    const source = new DatabaseClient(':memory:')
    source.open()
    seedPortableData(source)
    const archivePath = scratch('record-conflicting-source.uaw')
    await createService(source).createBackup(archivePath)
    source.close()

    const target = new DatabaseClient(':memory:')
    target.open()
    const existingProject = new ProjectRepository(target).create('Existing')
    target.prepare(
      `INSERT INTO conversations
       (id, project_id, origin, metadata_status, provider, source, source_timestamp, actor, imported_at, created_at)
       VALUES ('existing-conversation', ?, 'user_import', 'complete', NULL, NULL, NULL, NULL, 'a', 'a')`
    ).run(existingProject.id)
    target.prepare(
      `INSERT INTO messages (id, conversation_id, project_id, ordinal, speaker, content, created_at)
       VALUES ('message-one', 'existing-conversation', ?, 0, 'user', 'existing', 'a')`
    ).run(existingProject.id)

    await expect(createService(target).restoreBackup(archivePath)).rejects.toThrow()
    expect(new ProjectRepository(target).list().map((project) => project.id)).toEqual([
      existingProject.id
    ])
    expect(target.prepare('SELECT COUNT(*) AS count FROM conversations').get()).toEqual({ count: 1 })
    expect(target.prepare('SELECT COUNT(*) AS count FROM memory_items').get()).toEqual({ count: 0 })
    target.close()
  })

  it('restores valid archives as new projects in the destination profile', async () => {
    const source = new DatabaseClient(':memory:')
    source.open()
    const projectId = seedPortableData(source)
    const archivePath = scratch('valid-source.uaw')
    await createService(source).createBackup(archivePath)
    source.close()

    const target = new DatabaseClient(':memory:')
    target.open()
    await expect(createService(target).restoreBackup(archivePath)).resolves.toEqual({
      importedProjectCount: 1,
      restoredMigrationVersions: [1, 2, 3, 4]
    })
    expect(new ProjectRepository(target).get(projectId)?.name).toBe('Portable')
    expect(target.prepare('SELECT COUNT(*) AS count FROM messages').get()).toEqual({ count: 1 })
    expect(
      target.prepare("SELECT project_id FROM projects_fts WHERE projects_fts MATCH 'Portable'").get()
    ).toEqual({ project_id: projectId })
    expect(
      target.prepare("SELECT memory_id FROM memory_fts WHERE memory_fts MATCH 'memory content'").get()
    ).toEqual({ memory_id: 'memory-one' })
    target.close()
  })

  it('runs backup and recovery through the existing database worker client', async () => {
    const source = new DatabaseWorkerClient(':memory:')
    const target = new DatabaseWorkerClient(':memory:')
    const archivePath = scratch('worker-backup.uaw')
    try {
      await source.create('Worker project')
      const sourceService = createService(source)
      expect(source.health().status).toBe('ok')
      await expect(sourceService.preview()).resolves.toEqual({
        projectCount: 1,
        conversationCount: 0,
        messageCount: 0,
        memoryItemCount: 0,
        capsuleCount: 0,
        skillCount: 0
      })
      await sourceService.createBackup(archivePath)
      await expect(createService(target).restoreBackup(archivePath)).resolves.toMatchObject({
        importedProjectCount: 1
      })
      expect(await target.list()).toHaveLength(1)
      expect(target.health().status).toBe('ok')
    } finally {
      await Promise.all([source.close(), target.close()])
    }
  })
})
