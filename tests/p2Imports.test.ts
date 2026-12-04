import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseWorkerClient } from '../src/main/database/DatabaseWorkerClient'
import { ImportService } from '../src/main/workflows/ImportService'
import type { ImportMetadata } from '../src/main/workflows/ConversationRepository'
import { ProjectService } from '../src/main/projects/ProjectService'

const clients: DatabaseWorkerClient[] = []

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
})

async function createProject(client: DatabaseWorkerClient, name: string): Promise<string> {
  const result = await new ProjectService(client).create(name)
  if (!result.ok) throw new Error('Expected project creation to succeed')
  return result.value.id
}

describe('P2 conversation imports', () => {
  it('labels complete, partial, and absent source metadata without inferring missing values', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Imports')
    const imports = new ImportService(client)

    const complete = await imports.importText(projectId, 'complete text', {
      provider: 'Example',
      source: 'user paste',
      sourceTimestamp: '2026-12-01T10:00:00.000Z',
      actor: 'user'
    })
    const partial = await imports.importText(projectId, 'partial text', {
      provider: 'Example'
    })
    const absent = await imports.importText(projectId, 'plain text')

    expect(complete.metadataStatus).toBe('complete')
    expect(complete.metadata).toEqual({
      provider: 'Example',
      source: 'user paste',
      sourceTimestamp: '2026-12-01T10:00:00.000Z',
      actor: 'user'
    })
    expect(partial.metadataStatus).toBe('partial')
    expect(partial.metadata).toEqual({ provider: 'Example' })
    expect(absent.metadataStatus).toBe('absent')
    expect(absent.metadata).toEqual({})
  })

  it('keeps imports project-owned and denies access through another project', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const alphaId = await createProject(client, 'Alpha')
    const betaId = await createProject(client, 'Beta')
    const imports = new ImportService(client)
    const conversation = await imports.importText(alphaId, 'Alpha conversation')

    await expect(imports.getConversation(betaId, conversation.id)).rejects.toMatchObject({
      name: 'ProjectOperationDeniedError'
    })
    expect(await imports.listConversations(betaId)).toEqual([])
  })

  it('does not persist provider credentials, cookies, or tokens in import records', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Clean import')
    const imports = new ImportService(client)

    const record = await imports.importText(projectId, 'conversation text', {
      provider: 'Example',
      source: 'user paste',
      providerCookie: 'cookie-secret',
      token: 'token-secret',
      accessToken: 'access-secret'
    } as unknown as ImportMetadata)

    expect(JSON.stringify(record)).not.toMatch(/cookie-secret|token-secret|access-secret/)
    expect(record).not.toHaveProperty('providerCookie')
    expect(record).not.toHaveProperty('token')
    expect(record).not.toHaveProperty('accessToken')
  })
})
