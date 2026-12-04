import { threadId } from 'node:worker_threads'
import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseWorkerClient } from '../src/main/database/DatabaseWorkerClient'
import { ProjectService } from '../src/main/projects/ProjectService'

const clients: DatabaseWorkerClient[] = []

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
})

describe('database worker client', () => {
  it('runs project operations on a dedicated worker thread', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const service = new ProjectService(client)

    const result = await service.create('Worker-backed')

    expect(client.threadId).not.toBe(threadId)
    expect(await client.migrationVersions()).toEqual([1, 2, 3, 4])
    expect(result).toMatchObject({
      ok: true,
      value: { name: 'Worker-backed', status: 'active' }
    })
  })

  it('preserves stale-project denial across the worker boundary', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const service = new ProjectService(client)
    const created = await service.create('Archived')
    if (!created.ok) throw new Error('Expected project creation to succeed')

    await service.archive(created.value.id)

    await expect(service.open(created.value.id)).resolves.toEqual({
      ok: false,
      error: { code: 'PROJECT_DENIED' }
    })
  })

  it('records provider evidence reviews across the worker boundary', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const scope = {
      providerId: 'chatgpt',
      capabilityId: 'provider_submission',
      jurisdiction: 'US',
      accountScope: 'consumer',
      serviceScope: 'chatgpt',
      featureScope: 'text'
    } as const

    const permission = await client.recordPermissionReview({
      ...scope,
      status: 'unknown',
      reviewer: 'Maintainer',
      reviewedAt: '2026-12-04',
      restrictions: ''
    })

    expect(permission.record.scope).toEqual(scope)
    expect(await client.listEvidence()).toMatchObject({
      permissionRecords: [permission.record],
      permissionReviews: [permission.review],
      capabilityReviews: []
    })
  })
})
