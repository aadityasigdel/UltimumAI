import { existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseClient } from '../src/main/database/DatabaseClient'
import {
  ProjectOperationDeniedError,
  ProjectRepository
} from '../src/main/projects/ProjectRepository'
import { ProjectService } from '../src/main/projects/ProjectService'

const scratchPaths = new Set<string>()

function createMemoryClient(): DatabaseClient {
  const client = new DatabaseClient(':memory:')
  client.open()
  return client
}

afterEach(() => {
  for (const path of scratchPaths) {
    if (existsSync(path)) unlinkSync(path)
  }
  scratchPaths.clear()
})

describe('project repository', () => {
  it('creates, renames, opens, lists, and archives projects', () => {
    const client = createMemoryClient()
    const repository = new ProjectRepository(client)

    const created = repository.create('Alpha')
    expect(repository.get(created.id)?.name).toBe('Alpha')

    const renamed = repository.rename(created.id, 'Beta')
    expect(renamed.name).toBe('Beta')
    expect(repository.open(created.id).name).toBe('Beta')
    expect(repository.list().map((project) => project.id)).toEqual([created.id])

    const archived = repository.archive(created.id)
    expect(archived.status).toBe('archived')
    expect(repository.list()).toEqual([])

    client.close()
  })

  it('denies invalid and stale project operations', () => {
    const client = createMemoryClient()
    const repository = new ProjectRepository(client)
    const created = repository.create('One')

    expect(() => repository.get('../bad')).toThrow(ProjectOperationDeniedError)
    expect(() => repository.rename('missing-project', 'Two')).toThrow(ProjectOperationDeniedError)
    expect(() => repository.open('')).toThrow(ProjectOperationDeniedError)

    repository.archive(created.id)
    expect(() => repository.open(created.id)).toThrow(ProjectOperationDeniedError)
    expect(() => repository.rename(created.id, 'Three')).toThrow(ProjectOperationDeniedError)
    expect(() => repository.archive(created.id)).toThrow(ProjectOperationDeniedError)

    client.close()
  })

  it('rolls back a project transaction on failure', () => {
    const client = createMemoryClient()
    const repository = new ProjectRepository(client)

    expect(() =>
      client.transaction(() => {
        repository.create('Discarded')
        throw new Error('rollback')
      })
    ).toThrow('rollback')
    expect(repository.list()).toEqual([])

    client.close()
  })

  it('isolates project records and persists them across database reopen', () => {
    const path = join(process.cwd(), '.project-repository-test.sqlite')
    scratchPaths.add(path)
    if (existsSync(path)) unlinkSync(path)

    const first = new DatabaseClient(path)
    first.open()
    const firstRepository = new ProjectRepository(first)
    const alpha = firstRepository.create('Alpha')
    const beta = firstRepository.create('Beta')
    first.close()

    const second = new DatabaseClient(path)
    second.open()
    const secondRepository = new ProjectRepository(second)
    expect(secondRepository.list().map((project) => project.name)).toEqual(['Alpha', 'Beta'])
    expect(secondRepository.get(beta.id)?.name).toBe('Beta')
    expect(secondRepository.get(alpha.id)?.name).toBe('Alpha')
    expect(secondRepository.search('Al')).toEqual([expect.objectContaining({ name: 'Alpha' })])
    second.close()
  })

  it('returns denied database-outage results without repository operations succeeding', async () => {
    const client = createMemoryClient()
    const repository = new ProjectRepository(client)
    const service = new ProjectService(repository)
    client.close()

    await expect(service.create('Unavailable')).resolves.toEqual({
      ok: false,
      error: { code: 'DATABASE_UNAVAILABLE' }
    })
    await expect(service.open('missing-project')).resolves.toEqual({
      ok: false,
      error: { code: 'PROJECT_DENIED' }
    })
  })
})
