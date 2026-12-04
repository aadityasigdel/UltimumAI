import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseClient } from '../src/main/database/DatabaseClient'
import { DatabaseWorkerClient } from '../src/main/database/DatabaseWorkerClient'
import { MemoryService } from '../src/main/workflows/MemoryService'
import { MemoryRepository } from '../src/main/workflows/MemoryRepository'
import { ProjectRepository } from '../src/main/projects/ProjectRepository'
import { ProjectService } from '../src/main/projects/ProjectService'
import type { MemoryDraft } from '../src/main/workflows/MemoryRepository'

const clients: DatabaseWorkerClient[] = []

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
})

async function createProject(client: DatabaseWorkerClient, name: string): Promise<string> {
  const result = await new ProjectService(client).create(name)
  if (!result.ok) throw new Error('Expected project creation to succeed')
  return result.value.id
}

describe('P2 project memory', () => {
  it('creates and edits immutable versions while preserving source provenance', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Memory')
    const memory = new MemoryService(client)

    const created = await memory.create(projectId, {
      content: 'first version',
      source: 'import:conversation-1',
      attribution: 'user-provided'
    })
    const edited = await memory.edit(projectId, created.id, {
      content: 'edited version',
      actor: 'user'
    })
    const versions = await memory.versions(projectId, created.id)

    expect(edited.content).toBe('edited version')
    expect(edited.source).toBe('import:conversation-1')
    expect(versions.map(({ version, content }) => ({ version, content }))).toEqual([
      { version: 1, content: 'first version' },
      { version: 2, content: 'edited version' }
    ])
    expect(versions[0].content).toBe('first version')
    expect(versions.every((version) => version.source === 'import:conversation-1')).toBe(true)
  })

  it('denies cross-project retrieval, edits, and deletion', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const alphaId = await createProject(client, 'Alpha')
    const betaId = await createProject(client, 'Beta')
    const memory = new MemoryService(client)
    const created = await memory.create(alphaId, {
      content: 'Alpha only',
      source: 'user'
    })

    expect(await memory.search(betaId, 'Alpha')).toEqual([])
    await expect(memory.edit(betaId, created.id, { content: 'leak' })).rejects.toMatchObject({
      name: 'ProjectOperationDeniedError'
    })
    await expect(memory.delete(betaId, created.id)).rejects.toMatchObject({
      name: 'ProjectOperationDeniedError'
    })
  })

  it('excludes deleted memory from search and removes its derived FTS entry', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Delete memory')
    const memory = new MemoryService(client)
    const created = await memory.create(projectId, {
      content: 'distinctive retrieval phrase',
      source: 'user'
    })

    expect(await memory.search(projectId, 'distinctive')).toHaveLength(1)
    await memory.delete(projectId, created.id)
    expect(await memory.search(projectId, 'distinctive')).toEqual([])
  })

  it('physically removes a deleted memory row from the derived FTS table', () => {
    const database = new DatabaseClient(':memory:')
    database.open()
    try {
      const projectId = new ProjectRepository(database).create('FTS deletion').id
      const memory = new MemoryRepository(database)
      const created = memory.create(projectId, {
        content: 'derived index content',
        source: 'user'
      })

      memory.delete(projectId, created.id)

      expect(
        database
          .prepare<{ count: number }>(
            'SELECT COUNT(*) AS count FROM memory_fts WHERE memory_id = ?'
          )
          .get(created.id)
      ).toEqual({ count: 0 })
    } finally {
      database.close()
    }
  })

  it('rejects deleting a memory version and preserves the revision', () => {
    const database = new DatabaseClient(':memory:')
    database.open()
    try {
      const projectId = new ProjectRepository(database).create('Immutable revisions').id
      const created = new MemoryRepository(database).create(projectId, {
        content: 'preserved revision',
        source: 'user'
      })

      expect(() =>
        database.prepare('DELETE FROM memory_versions WHERE memory_id = ?').run(created.id)
      ).toThrow()
      expect(
        database
          .prepare<{ count: number }>(
            'SELECT COUNT(*) AS count FROM memory_versions WHERE memory_id = ?'
          )
          .get(created.id)
      ).toEqual({ count: 1 })
    } finally {
      database.close()
    }
  })

  it('does not persist provider credentials, cookies, or tokens in memory records', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Clean memory')
    const memory = new MemoryService(client)

    const record = await memory.create(projectId, {
      content: 'safe memory',
      source: 'user',
      cookie: 'cookie-secret',
      token: 'token-secret',
      providerCredential: 'credential-secret'
    } as unknown as MemoryDraft)

    expect(JSON.stringify(record)).not.toMatch(/cookie-secret|token-secret|credential-secret/)
    expect(record).not.toHaveProperty('cookie')
    expect(record).not.toHaveProperty('token')
    expect(record).not.toHaveProperty('providerCredential')
  })
})
