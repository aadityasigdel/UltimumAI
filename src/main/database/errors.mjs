export class DatabaseUnavailableError extends Error {
  constructor() {
    super('Local database unavailable')
    this.name = 'DatabaseUnavailableError'
  }
}

export class ProjectOperationDeniedError extends Error {
  constructor() {
    super('Project operation denied')
    this.name = 'ProjectOperationDeniedError'
  }
}
