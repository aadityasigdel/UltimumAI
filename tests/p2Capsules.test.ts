import { afterEach, describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DatabaseClient } from '../src/main/database/DatabaseClient'
import { DatabaseWorkerClient } from '../src/main/database/DatabaseWorkerClient'
import { CapsuleRepository } from '../src/main/workflows/CapsuleRepository'
import { CapsuleService } from '../src/main/workflows/CapsuleService'
import { CapsulePanel } from '../src/renderer/src/features/p2/CapsulePanel'
import { ImportService } from '../src/main/workflows/ImportService'
import { MemoryRepository } from '../src/main/workflows/MemoryRepository'
import { MemoryService } from '../src/main/workflows/MemoryService'
import { ProjectRepository } from '../src/main/projects/ProjectRepository'
import { ProjectService } from '../src/main/projects/ProjectService'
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

describe('P2 context capsules', () => {
  it('captures ordered source provenance and immutable source snapshots', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Capsule provenance')
    const imports = new ImportService(client)
    const memories = new MemoryService(client)
    const skills = new SkillService(client)
    const conversation = await imports.importText(projectId, 'Imported notes', {
      provider: 'Example',
      source: 'user paste',
      actor: 'user',
      sourceTimestamp: '2026-12-04T00:00:00.000Z'
    })
    const memory = await memories.create(projectId, {
      content: 'Remember this detail',
      source: `memory:${conversation.id}`,
      attribution: 'user'
    })
    const memoryVersion = (await memories.versions(projectId, memory.id))[0]
    const skill = await skills.create(projectId, {
      name: 'Selected guidance',
      content: 'Keep responses concise.',
      source: 'user-import',
      publisher: 'Local user'
    })
    await skills.select(projectId, skill.id)

    const capsule = await new CapsuleService(client).create(projectId, {
      name: 'Reviewed handoff',
      sources: [
        { type: 'conversation', id: conversation.id },
        { type: 'memory', id: memory.id },
        { type: 'skill', id: skill.id }
      ],
      userText: 'Please answer the open question.'
    })

    expect(capsule.sources.map(({ type }) => type)).toEqual([
      'conversation',
      'memory',
      'skill'
    ])
    expect(capsule.sources.map(({ sourceRevision }) => sourceRevision)).toEqual([
      conversation.id,
      memoryVersion.id,
      skill.versionId
    ])
    expect(capsule.sources[0].provenance).toMatchObject({
      provider: 'Example',
      source: 'user paste',
      actor: 'user'
    })
    expect(capsule.content).toContain('Imported notes')
    expect(capsule.content).toContain('Remember this detail')
    expect(capsule.content).toContain('Keep responses concise.')
    expect(capsule.content).toContain('Please answer the open question.')
  })

  it('creates a new immutable revision for edits and preserves prior snapshots', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Capsule revisions')
    const capsules = new CapsuleService(client)
    const created = await capsules.create(projectId, {
      name: 'Revision test',
      sources: [],
      userText: 'Original handoff'
    })

    await capsules.review(projectId, created.capsuleId, created.id)
    const edited = await capsules.edit(projectId, created.capsuleId, {
      userText: 'Revised handoff'
    })
    const original = await capsules.getRevision(projectId, created.capsuleId, 1)

    expect(edited.revision).toBe(2)
    expect(edited.content).toContain('Revised handoff')
    expect(edited.reviewState).toBe('unreviewed')
    expect(original?.content).toContain('Original handoff')
    expect(original?.reviewState).toBe('reviewed')

    const database = new DatabaseClient(':memory:')
    database.open()
    try {
      const localProjectId = new ProjectRepository(database).create('Capsule immutable').id
      const memory = new MemoryRepository(database).create(localProjectId, {
        content: 'Immutable provenance source',
        source: 'user'
      })
      const capsule = new CapsuleRepository(database).create(localProjectId, {
        name: 'Immutable',
        sources: [{ type: 'memory', id: memory.id }],
        userText: 'Fixed snapshot'
      })

      expect(() =>
        database
          .prepare('UPDATE context_capsule_revisions SET content = ? WHERE id = ?')
          .run('Forged snapshot', capsule.id)
      ).toThrow()
      expect(() =>
        database
          .prepare('UPDATE context_capsule_revision_details SET user_text = ? WHERE revision_id = ?')
          .run('Forged user text', capsule.id)
      ).toThrow()
      expect(() =>
        database
          .prepare('UPDATE context_capsule_sources SET source_revision = ? WHERE id = ?')
          .run('99', capsule.sources[0].id)
      ).toThrow()
      expect(() =>
        database
          .prepare('UPDATE context_capsule_source_snapshots SET provenance_json = ? WHERE source_ref_id = ?')
          .run('{}', capsule.sources[0].id)
      ).toThrow()
    } finally {
      database.close()
    }
  })

  it('returns handoff records for the requested capsule revision only', () => {
    const database = new DatabaseClient(':memory:')
    database.open()
    try {
      const projectId = new ProjectRepository(database).create('Revision records').id
      const capsules = new CapsuleRepository(database)
      const firstRevision = capsules.create(projectId, {
        name: 'Revision records',
        sources: [],
        userText: 'First snapshot'
      })
      capsules.review(projectId, firstRevision.capsuleId, firstRevision.id)
      capsules.handoff(projectId, firstRevision.capsuleId, firstRevision.id, 'copy')
      const secondRevision = capsules.edit(projectId, firstRevision.capsuleId, {
        userText: 'Second snapshot'
      })
      capsules.review(projectId, secondRevision.capsuleId, secondRevision.id)
      capsules.handoff(projectId, secondRevision.capsuleId, secondRevision.id, 'export')

      expect(capsules.handoffRecords(projectId, firstRevision.capsuleId, firstRevision.id).map(
        ({ revisionId }) => revisionId
      )).toEqual([firstRevision.id])
      expect(capsules.handoffRecords(projectId, secondRevision.capsuleId, secondRevision.id).map(
        ({ revisionId }) => revisionId
      )).toEqual([secondRevision.id])
    } finally {
      database.close()
    }
  })

  it('rejects arbitrary content replacements disguised as source redaction', () => {
    const database = new DatabaseClient(':memory:')
    database.open()
    try {
      const localProjectId = new ProjectRepository(database).create('Capsule redaction guard').id
      const capsule = new CapsuleRepository(database).create(localProjectId, {
        name: 'Redaction guard',
        sources: [],
        userText: 'Original snapshot'
      })

      expect(() =>
        database
          .prepare(
            "UPDATE context_capsule_revisions SET content = ?, review_state = 'redacted' WHERE id = ?"
          )
          .run('Forged replacement', capsule.id)
      ).toThrow()
    } finally {
      database.close()
    }
  })

  it('rejects review-state-only redaction changes to immutable revisions', () => {
    const database = new DatabaseClient(':memory:')
    database.open()
    try {
      const localProjectId = new ProjectRepository(database).create('Capsule review guard').id
      const capsule = new CapsuleRepository(database).create(localProjectId, {
        name: 'Review guard',
        sources: [],
        userText: 'Original snapshot'
      })

      expect(() =>
        database
          .prepare("UPDATE context_capsule_revisions SET review_state = 'redacted' WHERE id = ?")
          .run(capsule.id)
      ).toThrow()
    } finally {
      database.close()
    }
  })

  it('denies cross-project capsule reads and edits', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const alphaId = await createProject(client, 'Capsule Alpha')
    const betaId = await createProject(client, 'Capsule Beta')
    const capsules = new CapsuleService(client)
    const created = await capsules.create(alphaId, {
      name: 'Alpha only',
      sources: [],
      userText: 'Private capsule text'
    })

    await expect(capsules.getRevision(betaId, created.capsuleId, 1)).rejects.toMatchObject({
      name: 'ProjectOperationDeniedError'
    })
    await expect(
      capsules.edit(betaId, created.capsuleId, { userText: 'leak' })
    ).rejects.toMatchObject({ name: 'ProjectOperationDeniedError' })
  })

  it('rejects oversized assembled snapshots instead of silently truncating them', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Bounded capsule')
    const imports = new ImportService(client)
    const capsules = new CapsuleService(client)
    const conversations = await Promise.all(
      Array.from({ length: 3 }, () =>
        imports.importText(projectId, 'x'.repeat(200_000))
      )
    )

    let errorName = ''
    try {
      await capsules.create(projectId, {
        name: 'Too large',
        sources: conversations.map(({ id }) => ({ type: 'conversation', id }))
      })
    } catch (error) {
      errorName = error instanceof Error ? error.name : ''
    }

    expect(errorName).toBe('ProjectOperationDeniedError')
  })

  it('redacts deleted source text from old revisions while retaining deletion provenance', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Capsule deletion')
    const memories = new MemoryService(client)
    const capsules = new CapsuleService(client)
    const memory = await memories.create(projectId, {
      content: 'source text that must be redacted',
      source: 'user'
    })
    const created = await capsules.create(projectId, {
      name: 'Deletion handoff',
      sources: [{ type: 'memory', id: memory.id }],
      userText: 'Unrelated user text remains.\nsource text that must be redacted',
      omissions: ['Omitted copy: source text that must be redacted'],
      truncations: ['Truncated copy: source text that must be redacted']
    })

    await memories.delete(projectId, memory.id)
    const redacted = await capsules.getRevision(projectId, created.capsuleId, 1)

    expect(redacted?.content).not.toContain('source text that must be redacted')
    expect(redacted?.content).toContain('Unrelated user text remains.')
    expect(redacted?.userText).not.toContain('source text that must be redacted')
    expect(redacted?.omissions.join('\n')).not.toContain('source text that must be redacted')
    expect(redacted?.truncations.join('\n')).not.toContain('source text that must be redacted')
    expect(redacted?.sources).toMatchObject([
      { type: 'memory', sourceId: memory.id, deletionState: 'deleted', contentSnapshot: '' }
    ])
    await expect(capsules.handoff(projectId, created.capsuleId, created.id, 'copy'))
      .rejects.toMatchObject({ name: 'ProjectOperationDeniedError' })
    const reviewedRedaction = await capsules.review(
      projectId,
      created.capsuleId,
      created.id
    )
    const copied = await capsules.handoff(
      projectId,
      created.capsuleId,
      reviewedRedaction.id,
      'copy'
    )
    expect(copied.content).not.toContain('source text that must be redacted')
    expect(copied.content).toContain('[Deleted source content redacted]')
  })

  it('redacts deleted imported conversations and skills from capsule revisions', async () => {
    const client = new DatabaseWorkerClient(':memory:')
    clients.push(client)
    const projectId = await createProject(client, 'Capsule source deletion')
    const imports = new ImportService(client)
    const skills = new SkillService(client)
    const capsules = new CapsuleService(client)
    const conversation = await imports.importText(projectId, 'Imported source that will be removed')
    const skill = await skills.create(projectId, {
      name: 'Temporary skill',
      content: 'Instruction text that will be removed',
      source: 'user-import'
    })
    await skills.select(projectId, skill.id)
    const conversationCapsule = await capsules.create(projectId, {
      name: 'Conversation provenance',
      sources: [{ type: 'conversation', id: conversation.id }],
      userText: 'No unrelated detail'
    })
    const skillCapsule = await capsules.create(projectId, {
      name: 'Skill provenance',
      sources: [{ type: 'skill', id: skill.id }],
      userText: 'No unrelated instruction'
    })

    await capsules.deleteConversation(projectId, conversation.id)
    await skills.delete(projectId, skill.id)

    const redactedConversation = await capsules.getRevision(
      projectId,
      conversationCapsule.capsuleId,
      1
    )
    const redactedSkill = await capsules.getRevision(projectId, skillCapsule.capsuleId, 1)
    expect(redactedConversation?.content).not.toContain('Imported source that will be removed')
    expect(redactedConversation?.sources[0]).toMatchObject({
      sourceId: conversation.id,
      deletionState: 'deleted',
      contentSnapshot: ''
    })
    expect(redactedSkill?.content).not.toContain('Instruction text that will be removed')
    expect(redactedSkill?.sources[0]).toMatchObject({
      sourceId: skill.id,
      deletionState: 'deleted',
      contentSnapshot: ''
    })
  })

  it('renders complete provenance and warnings with handoff disabled until review', () => {
    const markup = renderToStaticMarkup(
      createElement(CapsulePanel, {
        capsule: {
          id: '00000000-0000-4000-8000-000000000001',
          capsuleId: '00000000-0000-4000-8000-000000000002',
          projectId: '00000000-0000-4000-8000-000000000003',
          name: 'Visible review',
          revision: 1,
          content: 'Full reviewed snapshot text.',
          userText: 'Full reviewed snapshot text.',
          omissions: ['No omitted input'],
          truncations: ['No truncation'],
          reviewState: 'unreviewed',
          sources: [
            {
              id: '00000000-0000-4000-8000-000000000004',
              type: 'skill',
              sourceId: '00000000-0000-4000-8000-000000000005',
              sourceRevision: '00000000-0000-4000-8000-000000000006',
              label: 'Local guidance',
              contentSnapshot: 'Complete skill text.',
              deletionState: 'available',
              provenance: { publisher: 'Local user', revision: '2' }
            }
          ],
          createdAt: '2026-12-04T00:00:00.000Z'
        }
      })
    )

    expect(markup).toContain('Full reviewed snapshot text.')
    expect(markup).toContain('Local guidance')
    expect(markup).toContain('Complete skill text.')
    expect(markup).toContain('No omitted input')
    expect(markup).toContain('No truncation')
    expect(markup).toContain('Review all content for sensitive information before handoff.')
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Copy reviewed snapshot/)
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Export reviewed snapshot/)
  })
})
