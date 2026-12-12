type Statement<T> = {
  all(...parameters: unknown[]): T[]
  get(...parameters: unknown[]): T | undefined
  run(...parameters: unknown[]): { changes: number }
}

export type DatabaseHealth = {
  status: 'ok' | 'recovery_required'
  message: string
}

export type PortablePayload = Record<string, Array<Record<string, string | number | null>>>

export declare const PORTABLE_BACKUP_TABLES: readonly string[]

export declare class DatabaseEngine {
  constructor(
    databasePath: string,
    initialMigration: string,
    workflowMigration?: string | null,
    capsuleMigration?: string | null,
    providerEvidenceMigration?: string | null
  )
  open(): void
  close(): void
  transaction<T>(operation: () => T): T
  prepare<T = unknown>(sql: string): Statement<T>
  fts5Available(): boolean
  migrationVersions(): number[]
  supportedMigrationVersions(): number[]
  health(): DatabaseHealth
  createSnapshot(destination: string): void
  portableSchema(): Record<string, string[]>
  portableSnapshot(): { migrationVersions: number[]; payload: PortablePayload }
  portableCounts(): {
    projectCount: number
    conversationCount: number
    messageCount: number
    memoryItemCount: number
    capsuleCount: number
    skillCount: number
  }
  portableHasIdentifierConflicts(payload: PortablePayload): boolean
  importPortableData(payload: PortablePayload): void
}
