import { createHash, randomUUID } from 'node:crypto'
import { link, open, unlink, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { DatabaseUnavailableError } from '../database/errors.mjs'
import {
  PORTABLE_BACKUP_TABLES,
  type DatabaseHealth,
  type PortablePayload
} from '../database/DatabaseEngine.mjs'

export type BackupFormat = 'uaw-backup-v1'

export type BackupPreview = {
  projectCount: number
  conversationCount: number
  messageCount: number
  memoryItemCount: number
  capsuleCount: number
  skillCount: number
}

export type BackupSnapshot = {
  format: BackupFormat
  applicationVersion: string
  migrationVersions: number[]
  createdAt: string
  payloadSha256: string
}

export type RecoveryHealth = DatabaseHealth

export class BackupArchiveRejectedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupArchiveRejectedError'
  }
}

export type PreparedBackupRestore = {
  preview: BackupPreview
  migrationVersions: number[]
  payload: PortablePayload
}

type PortableSnapshot = {
  migrationVersions: number[]
  payload: PortablePayload
}

type BackupDatabase = {
  health(): RecoveryHealth
  supportedMigrationVersions(): number[] | Promise<number[]>
  portableSchema(): Record<string, string[]> | Promise<Record<string, string[]>>
  portableSnapshot(): PortableSnapshot | Promise<PortableSnapshot>
  portableCounts(): BackupPreview | Promise<BackupPreview>
  portableHasIdentifierConflicts(payload: PortablePayload): boolean | Promise<boolean>
  importPortableData(payload: PortablePayload): void | Promise<void>
}

type BackupArchive = BackupSnapshot & { payload: PortablePayload }

const archiveKeys = [
  'format',
  'applicationVersion',
  'migrationVersions',
  'createdAt',
  'payloadSha256',
  'payload'
]

const MAX_BACKUP_ARCHIVE_BYTES = 50 * 1024 * 1024
const MAX_BACKUP_ROWS = 100_000

export const BACKUP_CONTENT_WARNING =
  'User-authored text is not heuristically scrubbed for secrets. Review your content before sharing or moving an archive.'

export class BackupRecoveryService {
  constructor(
    private readonly database: BackupDatabase,
    private readonly applicationVersion: string,
    private readonly supportedApplicationVersions: string[] = [applicationVersion]
  ) {
    if (!applicationVersion || !supportedApplicationVersions.includes(applicationVersion)) {
      throw new Error('A supported application version is required.')
    }
  }

  async preview(): Promise<BackupPreview> {
    return this.database.portableCounts()
  }

  async createBackup(destination: string): Promise<BackupSnapshot> {
    const { migrationVersions, payload } = await this.database.portableSnapshot()
    this.assertArchiveRowLimit(payload)
    const createdAt = new Date().toISOString()
    const snapshot: BackupSnapshot = {
      format: 'uaw-backup-v1',
      applicationVersion: this.applicationVersion,
      migrationVersions,
      createdAt,
      payloadSha256: this.hashPayload(payload)
    }
    const archive: BackupArchive = { ...snapshot, payload }
    const serializedArchive = JSON.stringify(archive, null, 2)
    if (Buffer.byteLength(serializedArchive, 'utf8') > MAX_BACKUP_ARCHIVE_BYTES) {
      throw new BackupArchiveRejectedError('The backup archive exceeds the 50 MiB limit.')
    }
    const resolvedDestination = resolve(destination)
    const temporaryPath = resolve(
      dirname(resolvedDestination),
      `.uaw-backup-${randomUUID()}.tmp`
    )
    try {
      await writeFile(temporaryPath, serializedArchive, {
        encoding: 'utf8',
        flag: 'wx'
      })
      await link(temporaryPath, resolvedDestination)
    } finally {
      await unlink(temporaryPath).catch(() => undefined)
    }
    return snapshot
  }

  async restoreBackup(source: string): Promise<{
    importedProjectCount: number
    restoredMigrationVersions: number[]
  }> {
    const prepared = await this.prepareRestore(source)
    return this.commitRestore(prepared)
  }

  async prepareRestore(source: string): Promise<PreparedBackupRestore> {
    const text = await this.readBoundedArchive(source)
    let archive: unknown
    try {
      archive = JSON.parse(text)
    } catch {
      throw new BackupArchiveRejectedError('The selected backup is not valid JSON.')
    }

    try {
      const { payload, migrationVersions } = await this.validateArchive(archive)
      if (await this.database.portableHasIdentifierConflicts(payload)) {
        throw new BackupArchiveRejectedError(
          'The backup contains identifiers that already exist in this profile.'
        )
      }
      return {
        preview: this.previewPayload(payload),
        migrationVersions,
        payload
      }
    } catch (error) {
      if (
        error instanceof DatabaseUnavailableError ||
        error instanceof BackupArchiveRejectedError
      ) {
        throw error
      }
      throw error
    }
  }

  async commitRestore(prepared: PreparedBackupRestore): Promise<{
    importedProjectCount: number
    restoredMigrationVersions: number[]
  }> {
    const { payload, migrationVersions } = prepared
    if (await this.database.portableHasIdentifierConflicts(payload)) {
      throw new BackupArchiveRejectedError('The backup contains identifiers that already exist in this profile.')
    }
    await this.database.importPortableData(payload)
    return {
      importedProjectCount: payload.projects.length,
      restoredMigrationVersions: migrationVersions
    }
  }

  health(): RecoveryHealth {
    return this.database.health()
  }

  private previewPayload(payload: PortablePayload): BackupPreview {
    return {
      projectCount: payload.projects.length,
      conversationCount: payload.conversations.length,
      messageCount: payload.messages.length,
      memoryItemCount: payload.memory_items.length,
      capsuleCount: payload.context_capsules.length,
      skillCount: payload.skills.length
    }
  }

  private async validateArchive(value: unknown): Promise<{
    payload: PortablePayload
    migrationVersions: number[]
  }> {
    if (!this.isRecord(value) || !this.hasExactKeys(value, archiveKeys)) {
      throw new BackupArchiveRejectedError('The backup archive has an unsupported schema.')
    }

    const archive = value as unknown as BackupArchive
    if (
      archive.format !== 'uaw-backup-v1' ||
      typeof archive.applicationVersion !== 'string' ||
      !this.supportedApplicationVersions.includes(archive.applicationVersion) ||
      typeof archive.createdAt !== 'string' ||
      !this.isCanonicalTimestamp(archive.createdAt) ||
      typeof archive.payloadSha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(archive.payloadSha256)
    ) {
      throw new BackupArchiveRejectedError('The backup metadata is unsupported or malformed.')
    }

    if (!this.isRecord(archive.payload) || !this.hasExactKeys(archive.payload, PORTABLE_BACKUP_TABLES)) {
      throw new BackupArchiveRejectedError('The backup payload contains unsupported tables or fields.')
    }

    this.assertArchiveRowLimit(archive.payload)

    if (this.hashPayload(archive.payload) !== archive.payloadSha256) {
      throw new BackupArchiveRejectedError('The backup payload checksum does not match.')
    }

    const supportedMigrations = await this.database.supportedMigrationVersions()
    if (
      !Array.isArray(archive.migrationVersions) ||
      archive.migrationVersions.length !== supportedMigrations.length ||
      archive.migrationVersions.some(
        (version, index) =>
          !Number.isSafeInteger(version) || version !== supportedMigrations[index]
      )
    ) {
      throw new BackupArchiveRejectedError('The backup uses unsupported or malformed migration versions.')
    }

    const schema = await this.database.portableSchema()
    this.validatePayload(archive.payload, schema)
    this.validateRelationships(archive.payload)

    return {
      payload: archive.payload,
      migrationVersions: archive.migrationVersions
    }
  }

  private validatePayload(payload: Record<string, unknown>, schema: Record<string, string[]>): asserts payload is PortablePayload {
    for (const table of PORTABLE_BACKUP_TABLES) {
      const rows = payload[table]
      if (!Array.isArray(rows)) {
        throw new BackupArchiveRejectedError('A backup table is not an array.')
      }

      for (const row of rows) {
        if (
          !this.isRecord(row) ||
          !this.hasExactKeys(row, schema[table]) ||
          Object.values(row).some(
            (field) =>
              field !== null &&
              typeof field !== 'string' &&
              (typeof field !== 'number' || !Number.isFinite(field))
          )
        ) {
          throw new BackupArchiveRejectedError('A backup record has an unsupported schema or value.')
        }
      }
    }
  }

  private validateRelationships(payload: PortablePayload): void {
    const projects = new Set(payload.projects.map((row) => row.id))
    if (projects.size !== payload.projects.length || [...projects].some((id) => !id)) {
      throw new BackupArchiveRejectedError('The backup contains duplicate or invalid project identifiers.')
    }

    for (const table of PORTABLE_BACKUP_TABLES) {
      for (const row of payload[table]) {
        if ('project_id' in row && !projects.has(row.project_id)) {
          throw new BackupArchiveRejectedError('A backup record refers to a project that is not included.')
        }
      }
    }

    const conversations = new Map(payload.conversations.map((row) => [row.id, row]))
    const memories = new Map(payload.memory_items.map((row) => [row.id, row]))
    const memoryVersions = new Set(
      payload.memory_versions.map((version) =>
        JSON.stringify([version.memory_id, version.project_id, version.version])
      )
    )
    const capsules = new Map(payload.context_capsules.map((row) => [row.id, row]))
    const revisions = new Map(payload.context_capsule_revisions.map((row) => [row.id, row]))
    const currentCapsuleRevisions = new Set(
      payload.context_capsule_revisions.map((revision) =>
        JSON.stringify([revision.capsule_id, revision.revision])
      )
    )
    const sourceIds = new Set(payload.context_capsule_sources.map((source) => source.id))
    const skills = new Map(payload.skills.map((skill) => [skill.id, skill]))
    const skillVersions = new Map(payload.skill_versions.map((version) => [version.id, version]))

    for (const message of payload.messages) {
      const conversation = conversations.get(message.conversation_id)
      if (!conversation || conversation.project_id !== message.project_id) {
        throw new BackupArchiveRejectedError('A message refers to an invalid conversation.')
      }
    }

    for (const memory of payload.memory_items) {
      if (!memoryVersions.has(JSON.stringify([memory.id, memory.project_id, memory.current_version]))) {
        throw new BackupArchiveRejectedError('A memory item refers to a missing current version.')
      }
    }
    for (const version of payload.memory_versions) {
      if (memories.get(version.memory_id)?.project_id !== version.project_id) {
        throw new BackupArchiveRejectedError('A memory version refers to an invalid memory item.')
      }
    }

    for (const revision of payload.context_capsule_revisions) {
      if (capsules.get(revision.capsule_id)?.project_id !== revision.project_id) {
        throw new BackupArchiveRejectedError('A capsule revision refers to an invalid capsule.')
      }
    }
    for (const capsule of payload.context_capsules) {
      if (!currentCapsuleRevisions.has(JSON.stringify([capsule.id, capsule.current_revision]))) {
        throw new BackupArchiveRejectedError('A capsule refers to a missing current revision.')
      }
    }
    for (const source of payload.context_capsule_sources) {
      if (revisions.get(source.revision_id)?.project_id !== source.project_id) {
        throw new BackupArchiveRejectedError('A capsule source refers to an invalid revision.')
      }
      const sourceRows =
        source.source_type === 'conversation'
          ? conversations
          : source.source_type === 'memory'
            ? memories
            : source.source_type === 'skill'
              ? skills
              : null
      if (!sourceRows || sourceRows.get(source.source_id)?.project_id !== source.project_id) {
        throw new BackupArchiveRejectedError('A capsule source refers to an invalid project record.')
      }
    }
    for (const detail of payload.context_capsule_revision_details) {
      if (!revisions.has(detail.revision_id)) {
        throw new BackupArchiveRejectedError('Capsule revision details refer to an invalid revision.')
      }
    }
    for (const snapshot of payload.context_capsule_source_snapshots) {
      if (!sourceIds.has(snapshot.source_ref_id)) {
        throw new BackupArchiveRejectedError('A capsule snapshot refers to an invalid source.')
      }
    }
    for (const handoff of payload.capsule_handoff_records) {
      if (
        capsules.get(handoff.capsule_id)?.project_id !== handoff.project_id ||
        revisions.get(handoff.revision_id)?.project_id !== handoff.project_id ||
        revisions.get(handoff.revision_id)?.capsule_id !== handoff.capsule_id
      ) {
        throw new BackupArchiveRejectedError('A capsule handoff refers to an invalid capsule or revision.')
      }
    }

    for (const version of payload.skill_versions) {
      if (skills.get(version.skill_id)?.project_id !== version.project_id) {
        throw new BackupArchiveRejectedError('A skill version refers to an invalid skill.')
      }
    }
    for (const metadata of payload.skill_metadata) {
      if (skills.get(metadata.skill_id)?.project_id !== metadata.project_id) {
        throw new BackupArchiveRejectedError('Skill metadata refers to an invalid skill.')
      }
    }
    for (const selection of payload.skill_selections) {
      if (
        skills.get(selection.skill_id)?.project_id !== selection.project_id ||
        skillVersions.get(selection.skill_version_id)?.project_id !== selection.project_id ||
        skillVersions.get(selection.skill_version_id)?.skill_id !== selection.skill_id
      ) {
        throw new BackupArchiveRejectedError('A skill selection refers to an invalid project record.')
      }
    }

  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
  }

  private hasExactKeys(value: Record<string, unknown>, expectedKeys: readonly string[]): boolean {
    const keys = Object.keys(value)
    return keys.length === expectedKeys.length && expectedKeys.every((key) => keys.includes(key))
  }

  private isCanonicalTimestamp(value: string): boolean {
    const timestamp = new Date(value)
    return Number.isFinite(timestamp.getTime()) && timestamp.toISOString() === value
  }

  private hashPayload(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex')
  }

  private assertArchiveRowLimit(payload: Record<string, unknown>): void {
    let totalRows = 0
    for (const table of PORTABLE_BACKUP_TABLES) {
      const rows = payload[table]
      if (!Array.isArray(rows)) {
        throw new BackupArchiveRejectedError('A backup table is not an array.')
      }
      totalRows += rows.length
      if (totalRows > MAX_BACKUP_ROWS) {
        throw new BackupArchiveRejectedError('The backup contains more than 100,000 records.')
      }
    }
  }

  private async readBoundedArchive(source: string): Promise<string> {
    const file = await open(source, 'r')
    try {
      if ((await file.stat()).size > MAX_BACKUP_ARCHIVE_BYTES) {
        throw new BackupArchiveRejectedError('The backup archive exceeds the 50 MiB limit.')
      }

      const chunks: Buffer[] = []
      let totalBytes = 0
      while (true) {
        const remainingBytes = MAX_BACKUP_ARCHIVE_BYTES + 1 - totalBytes
        const buffer = Buffer.allocUnsafe(Math.min(64 * 1024, remainingBytes))
        const { bytesRead } = await file.read(buffer, 0, buffer.length, null)
        if (bytesRead === 0) break
        totalBytes += bytesRead
        if (totalBytes > MAX_BACKUP_ARCHIVE_BYTES) {
          throw new BackupArchiveRejectedError('The backup archive exceeds the 50 MiB limit.')
        }
        chunks.push(buffer.subarray(0, bytesRead))
      }
      return Buffer.concat(chunks, totalBytes).toString('utf8')
    } finally {
      await file.close()
    }
  }
}
