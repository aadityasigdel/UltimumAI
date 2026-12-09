import { afterEach, describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { DatabaseWorkerClient } from '../src/main/database/DatabaseWorkerClient'
import { CapsuleService } from '../src/main/workflows/CapsuleService'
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

describe('P2 explicit capsule handoff', () => {
  it('requires review and returns only the exact reviewed snapshot after explicit copy', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Explicit handoff')
    const capsules = new CapsuleService(client)
    const created = await capsules.create(projectId, {
      name: 'Copy test',
      sources: [],
      userText: 'Exact reviewed handoff text.'
    })

    await expect(capsules.handoff(projectId, created.capsuleId, created.id, 'copy'))
      .rejects.toMatchObject({ name: 'ProjectOperationDeniedError' })

    const reviewed = await capsules.review(projectId, created.capsuleId, created.id)
    const copied = await capsules.handoff(projectId, created.capsuleId, reviewed.id, 'copy')

    expect(copied.content).toBe(reviewed.content)
    expect(copied.record).toMatchObject({
      operation: 'copy',
      snapshotSha256: createHash('sha256').update(reviewed.content).digest('hex')
    })
    expect(copied.record).not.toHaveProperty('providerSubmission')
  })

  it('excludes credential-bearing fields from exported snapshot text', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Secret-safe export')
    const capsules = new CapsuleService(client)
    const created = await capsules.create(projectId, {
      name: 'No secrets',
      sources: [],
      userText: [
        'Safe context.',
        'provider_cookie: cookie-value-01',
        'access_token=token-value-02',
        'mcp_credential: credential-value-03',
        'session_secret: session-value-04',
        'Set-Cookie: set-cookie-value-05',
        'session_id=session-id-value-06'
      ].join('\n')
    })
    await capsules.review(projectId, created.capsuleId, created.id)
    const exported = await capsules.handoff(
      projectId,
      created.capsuleId,
      created.id,
      'export'
    )

    expect(exported.content).toContain('Safe context.')
    expect(exported.content).not.toMatch(
      /cookie-value-01|token-value-02|credential-value-03|session-value-04|set-cookie-value-05|session-id-value-06/
    )
    expect(exported.content).toMatch(/provider_cookie: \[REDACTED\]/)
    expect(exported.record.operation).toBe('export')
  })

  it('returns handoff records for the requested revision only', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'No automatic handoff')
    const capsules = new CapsuleService(client)
    const firstRevision = await capsules.create(projectId, {
      name: 'Manual only',
      sources: [],
      userText: 'First snapshot.'
    })
    await capsules.review(projectId, firstRevision.capsuleId, firstRevision.id)
    expect(await capsules.handoffRecords(
      projectId,
      firstRevision.capsuleId,
      firstRevision.id
    )).toEqual([])
    await capsules.handoff(projectId, firstRevision.capsuleId, firstRevision.id, 'copy')
    const secondRevision = await capsules.edit(projectId, firstRevision.capsuleId, {
      userText: 'Second snapshot.'
    })
    await capsules.review(projectId, secondRevision.capsuleId, secondRevision.id)
    await capsules.handoff(projectId, secondRevision.capsuleId, secondRevision.id, 'export')

    expect(await capsules.handoffRecords(
      projectId,
      firstRevision.capsuleId,
      firstRevision.id
    )).toMatchObject([{ revisionId: firstRevision.id, operation: 'copy' }])
    expect(await capsules.handoffRecords(
      projectId,
      secondRevision.capsuleId,
      secondRevision.id
    )).toMatchObject([{ revisionId: secondRevision.id, operation: 'export' }])
  })
})
