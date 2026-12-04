import { useEffect, useState } from 'react'
import type { CapsuleRevision } from '../../../../main/workflows/CapsuleRepository'
import { CapsulePanel } from './CapsulePanel'
import { SkillPanel, type SkillPanelItem } from './SkillPanel'

type P2State = {
  activeProjectId: string | null
  status: string
  importText: string
  importSource: string
  memoryText: string
  memorySearch: string
  skillName: string
  skillContent: string
  capsuleName: string
  capsuleText: string
  capsule: CapsuleRevision | null
  skills: SkillPanelItem[]
}

const initialState: P2State = {
  activeProjectId: null,
  status: '',
  importText: '',
  importSource: '',
  memoryText: '',
  memorySearch: '',
  skillName: '',
  skillContent: '',
  capsuleName: '',
  capsuleText: '',
  capsule: null,
  skills: []
}

export function P2Workspace() {
  const [state, setState] = useState<P2State>(initialState)

  useEffect(() => {
    const onOpened = (event: Event) => {
      const customEvent = event as CustomEvent<{ projectId: string }>
      setState((current) => ({
        ...current,
        activeProjectId: customEvent.detail.projectId
      }))
    }
    const onArchived = (event: Event) => {
      const customEvent = event as CustomEvent<{ projectId: string }>
      setState((current) => current.activeProjectId === customEvent.detail.projectId
        ? { ...current, activeProjectId: null, capsule: null, skills: [] }
        : current)
    }
    window.addEventListener('uaw-project-opened', onOpened)
    window.addEventListener('uaw-project-archived', onArchived)
    return () => {
      window.removeEventListener('uaw-project-opened', onOpened)
      window.removeEventListener('uaw-project-archived', onArchived)
    }
  }, [])

  const update = <K extends keyof P2State>(key: K, value: P2State[K]) =>
    setState((current) => ({ ...current, [key]: value }))

  const requireProject = () => state.activeProjectId

  const importConversation = async () => {
    const projectId = requireProject()
    if (!projectId || !state.importText.trim()) return
    const result = await window.uaw.p2.importText(
      projectId,
      state.importText,
      state.importSource.trim() ? { source: state.importSource.trim() } : undefined
    )
    setState((current) => ({
      ...current,
      status: result.ok ? 'Conversation imported locally.' : 'Local import was denied.',
      importText: '',
      importSource: ''
    }))
  }

  const createMemory = async () => {
    const projectId = requireProject()
    if (!projectId || !state.memoryText.trim()) return
    const result = await window.uaw.p2.createMemory(projectId, {
      content: state.memoryText,
      source: 'user'
    })
    setState((current) => ({
      ...current,
      status: result.ok ? 'Project memory created.' : 'Project memory was denied.',
      memoryText: ''
    }))
  }

  const createSkill = async () => {
    const projectId = requireProject()
    if (!projectId || !state.skillName.trim() || !state.skillContent.trim()) return
    const result = await window.uaw.p2.createSkill(projectId, {
      name: state.skillName,
      content: state.skillContent,
      source: 'user',
      scope: 'project'
    })
    if (result.ok) {
      const skillsResult = await window.uaw.p2.listSkills(projectId)
      const skills = skillsResult.ok
        ? (skillsResult.value as SkillPanelItem[])
        : []
      setState((current) => ({
        ...current,
        skills,
        status: 'Data-only project skill created.',
        skillName: '',
        skillContent: ''
      }))
    }
  }

  const createCapsule = async () => {
    const projectId = requireProject()
    if (!projectId || !state.capsuleName.trim()) return
    const result = await window.uaw.p2.createCapsule(projectId, {
      name: state.capsuleName,
      sources: [],
      userText: state.capsuleText
    })
    if (result.ok) {
      setState((current) => ({
        ...current,
        capsule: result.value as CapsuleRevision,
        status: 'Capsule created and awaiting exact-snapshot review.',
        capsuleName: '',
        capsuleText: ''
      }))
    }
  }

  const activeText = state.activeProjectId
    ? 'Active project is selected.'
    : 'Open a project to enable local P2 operations.'

  return (
    <div>
      <p role="status">{activeText}</p>
      <section aria-labelledby="imports-heading">
        <h2 id="imports-heading">Conversation imports</h2>
        <label>
          Import text
          <textarea
            value={state.importText}
            onChange={(event) => update('importText', event.currentTarget.value)}
          />
        </label>
        <label>
          Source label
          <input
            value={state.importSource}
            onChange={(event) => update('importSource', event.currentTarget.value)}
          />
        </label>
        <button type="button" disabled={!state.activeProjectId} onClick={importConversation}>
          Import locally
        </button>
      </section>

      <section aria-labelledby="memory-heading">
        <h2 id="memory-heading">Project memory</h2>
        <label>
          Memory text
          <input
            value={state.memoryText}
            onChange={(event) => update('memoryText', event.currentTarget.value)}
          />
        </label>
        <button type="button" disabled={!state.activeProjectId} onClick={createMemory}>
          Add memory
        </button>
        <label>
          Search memory
          <input
            value={state.memorySearch}
            onChange={(event) => update('memorySearch', event.currentTarget.value)}
          />
        </label>
      </section>

      <section aria-label="Project skill controls">
        <label>
          Skill name
          <input
            value={state.skillName}
            onChange={(event) => update('skillName', event.currentTarget.value)}
          />
        </label>
        <label>
          Data-only skill content
          <textarea
            value={state.skillContent}
            onChange={(event) => update('skillContent', event.currentTarget.value)}
          />
        </label>
        <button type="button" disabled={!state.activeProjectId} onClick={createSkill}>
          Create project skill
        </button>
        <SkillPanel skills={state.skills} />
      </section>

      <section aria-labelledby="capsule-create-heading">
        <h2 id="capsule-create-heading">Create context capsule</h2>
        <label>
          Capsule name
          <input
            value={state.capsuleName}
            onChange={(event) => update('capsuleName', event.currentTarget.value)}
          />
        </label>
        <label>
          Handoff text
          <textarea
            value={state.capsuleText}
            onChange={(event) => update('capsuleText', event.currentTarget.value)}
          />
        </label>
        <button type="button" disabled={!state.activeProjectId} onClick={createCapsule}>
          Create capsule
        </button>
      </section>

      <CapsulePanel
        capsule={state.capsule}
        onReview={async (revisionId) => {
          if (!state.activeProjectId || !state.capsule) return
          const result = await window.uaw.p2.reviewCapsule(
            state.activeProjectId,
            state.capsule.capsuleId,
            revisionId
          )
          return result.ok ? result.value as CapsuleRevision : undefined
        }}
        onCopy={async (revisionId) => {
          if (!state.activeProjectId || !state.capsule) throw new Error('No active capsule')
          const result = await window.uaw.p2.handoffCapsule(
            state.activeProjectId,
            state.capsule.capsuleId,
            revisionId,
            'copy'
          )
          if (!result.ok) throw new Error('Copy denied')
          return result.value as { content: string; record: unknown }
        }}
        onExport={async (revisionId) => {
          if (!state.activeProjectId || !state.capsule) throw new Error('No active capsule')
          const result = await window.uaw.p2.handoffCapsule(
            state.activeProjectId,
            state.capsule.capsuleId,
            revisionId,
            'export'
          )
          if (!result.ok) throw new Error('Export denied')
          return result.value as { content: string; record: unknown }
        }}
      />

      <section aria-label="MCP status">
        <p>MCP launch is blocked; remote MCP is disabled.</p>
        <p>Provider submission, scraping, extraction, and result insertion are unavailable.</p>
      </section>
      <p role="status" aria-live="polite">{state.status}</p>
    </div>
  )
}
