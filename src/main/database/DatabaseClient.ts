import initialMigration from './migrations/001_initial.sql?raw'
import workflowMigration from './migrations/002_p2_workflows.sql?raw'
import capsuleMigration from './migrations/003_p2_capsule_handoff.sql?raw'
import providerEvidenceMigration from './migrations/004_p3_provider_evidence.sql?raw'
import { DatabaseEngine } from './DatabaseEngine.mjs'

export { DatabaseUnavailableError } from './errors.mjs'

export class DatabaseClient extends DatabaseEngine {
  constructor(databasePath: string) {
    super(databasePath, initialMigration, workflowMigration, capsuleMigration, providerEvidenceMigration)
  }
}
