type Statement<T> = {
  all(...parameters: unknown[]): T[]
  get(...parameters: unknown[]): T | undefined
  run(...parameters: unknown[]): { changes: number }
}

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
}
