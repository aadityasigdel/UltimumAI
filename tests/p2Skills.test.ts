import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseClient } from '../src/main/database/DatabaseClient'
import { DatabaseWorkerClient } from '../src/main/database/DatabaseWorkerClient'
import { ProjectRepository } from '../src/main/projects/ProjectRepository'
import { ProjectService } from '../src/main/projects/ProjectService'
import { SkillRepository } from '../src/main/workflows/SkillRepository'
import { SkillService } from '../src/main/workflows/SkillService'

const clients: DatabaseWorkerClient[] = []

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
})

async function createProject(client: DatabaseWorkerClient, name: string): Promise<string> {
  const result = await new ProjectService(client).create(name)
  if (!result.ok) throw new Error('Expected project creation to succeed')
  return result.value.id
}

describe('P2 project skills', () => {
  it('creates immutable project revisions with source and scope metadata', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Skills')
    const skills = new SkillService(client)

    const created = await skills.create(projectId, {
      name: 'Code review',
      content: '# Review\nCheck for regressions.',
      source: 'user import',
      publisher: 'Acme',
      scope: 'project',
      attribution: 'project author',
      actor: 'user'
    })
    const updated = await skills.update(projectId, created.id, {
      content: '# Review\nCheck for regressions and tests.',
      actor: 'user'
    })
    const versions = await skills.versions(projectId, created.id)

    expect(created.scope).toBe('project')
    expect(created.source).toBe('user import')
    expect(created.publisher).toBe('Acme')
    expect(created.revision).toBe(1)
    expect(updated.revision).toBe(2)
    expect(versions.map((version) => version.content)).toEqual([
      '# Review\nCheck for regressions.',
      '# Review\nCheck for regressions and tests.'
    ])
  })

  it('isolates skills across projects and rejects cross-project selection', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const alphaId = await createProject(client, 'Alpha')
    const betaId = await createProject(client, 'Beta')
    const skills = new SkillService(client)
    const alpha = await skills.create(alphaId, {
      name: 'Alpha only',
      content: 'Alpha instructions',
      source: 'user',
      scope: 'project'
    })

    expect(await skills.list(betaId)).toEqual([])
    await expect(skills.select(betaId, alpha.id)).rejects.toMatchObject({
      name: 'ProjectOperationDeniedError'
    })
  })

  it('keeps selected revisions pinned across updates and supports deselection', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Selection')
    const skills = new SkillService(client)
    const created = await skills.create(projectId, {
      name: 'Pinned',
      content: 'revision one',
      source: 'user',
      scope: 'project'
    })
    await skills.select(projectId, created.id)
    await skills.update(projectId, created.id, { content: 'revision two' })
    expect(await skills.selected(projectId)).toEqual([
      expect.objectContaining({
        skillId: created.id,
        skillVersionId: expect.any(String),
        revision: 1,
        content: 'revision one'
      })
    ])
    expect((await skills.list(projectId))[0]).toMatchObject({
      revision: 2,
      content: 'revision two'
    })
    await skills.deselect(projectId, created.id)
    expect(await skills.selected(projectId)).toEqual([])
  })

  it('stores no executable or provider-policy fields', () => {
    const database = new DatabaseClient(':memory:')
    database.open()
    try {
      const projectId = new ProjectRepository(database).create('Data only').id
      const skills = new SkillRepository(database)
      const created = skills.create(projectId, {
        name: 'Data skill',
        content: 'plain text',
        source: 'user',
        scope: 'project',
        api: 'executeCommand',
        plugin: 'danger',
        mcp: 'danger',
        policyBridge: 'danger'
      } as never)

      expect(JSON.stringify(created)).not.toMatch(/executeCommand|danger/)
      expect(created).not.toHaveProperty('api')
      expect(created).not.toHaveProperty('plugin')
      expect(created).not.toHaveProperty('mcp')
      expect(created).not.toHaveProperty('policyBridge')
    } finally {
      database.close()
    }
  })

  it('rejects credential-like skill metadata', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Secret free')
    const skills = new SkillService(client)

    const record = await skills.create(projectId, {
      name: 'Clean',
      content: 'safe',
      source: 'user',
      scope: 'project',
      cookie: 'cookie-secret',
      token: 'token-secret',
      providerCredential: 'credential-secret'
    } as never)

    expect(JSON.stringify(record)).not.toMatch(/cookie-secret|token-secret|credential-secret/)
  })
})
