import { useEffect, useRef, useState } from 'react'
import type { CapsuleRevision } from '../../../../main/workflows/CapsuleRepository'
import type { MemoryItem } from '../../../../main/workflows/MemoryRepository'
import type { SelectedSkill, Skill } from '../../../../main/workflows/SkillRepository'
import { CapsulePanel } from './CapsulePanel'
import { SkillPanel } from './SkillPanel'

type P2State = {
  activeProjectId: string | null
  status: string
  pending: string | null
  importText: string
  importSource: string
  memoryText: string
  memorySearch: string
  memories: MemoryItem[]
  editingMemoryId: string | null
  editMemoryText: string
  skillName: string
  skillContent: string
  capsuleName: string
  capsuleText: string
  capsule: CapsuleRevision | null
  skills: Skill[]
  selectedSkills: SelectedSkill[]
}

const initialState: P2State = {
  activeProjectId: null,
  status: '',
  pending: null,
  importText: '',
  importSource: '',
  memoryText: '',
  memorySearch: '',
  memories: [],
  editingMemoryId: null,
  editMemoryText: '',
  skillName: '',
  skillContent: '',
  capsuleName: '',
  capsuleText: '',
  capsule: null,
  skills: [],
  selectedSkills: []
}

export function P2Workspace() {
  const [state, setState] = useState<P2State>(initialState)
  const activeProjectId = useRef<string | null>(null)
  const requestId = useRef(0)

  const updateProject = (projectId: string, update: (current: P2State) => P2State) => {
    if (activeProjectId.current !== projectId) return
    setState((current) => current.activeProjectId === projectId ? update(current) : current)
  }

  const finishOperation = (
    projectId: string,
    request: number,
    update: (current: P2State) => P2State
  ) => {
    if (request !== requestId.current) return
    updateProject(projectId, (current) => ({ ...update(current), pending: null }))
  }

  const beginOperation = (projectId: string, operation: string, status: string) => {
    const request = ++requestId.current
    updateProject(projectId, (current) => ({ ...current, pending: operation, status }))
    return request
  }

  const loadProjectData = async (projectId: string, reset = false): Promise<boolean> => {
    const request = ++requestId.current
    if (reset) {
      setState({
        ...initialState,
        activeProjectId: projectId,
        pending: 'loading',
        status: 'Loading project workflows.'
      })
    } else {
      updateProject(projectId, (current) => ({
        ...current,
        pending: 'loading',
        status: 'Refreshing project skills.'
      }))
    }

    try {
      const [skillsResult, selectedResult] = await Promise.all([
        window.uaw.p2.listSkills(projectId),
        window.uaw.p2.selectedSkills(projectId)
      ])
      if (request !== requestId.current || activeProjectId.current !== projectId) return false
      if (!skillsResult.ok || !selectedResult.ok) {
        updateProject(projectId, (current) => ({
          ...current,
          skills: [],
          selectedSkills: [],
          pending: null,
          status: 'Project skills could not be loaded.'
        }))
        return false
      }
      updateProject(projectId, (current) => ({
        ...current,
        skills: skillsResult.value,
        selectedSkills: selectedResult.value,
        pending: null,
        status: ''
      }))
      return true
    } catch {
      if (request === requestId.current) {
        updateProject(projectId, (current) => ({
          ...current,
          skills: [],
          selectedSkills: [],
          pending: null,
          status: 'Project skills could not be loaded.'
        }))
      }
      return false
    }
  }

  useEffect(() => {
    const onOpened = (event: Event) => {
      const customEvent = event as CustomEvent<{ projectId: string }>
      activeProjectId.current = customEvent.detail.projectId
      void loadProjectData(customEvent.detail.projectId, true)
    }
    const onArchived = (event: Event) => {
      const customEvent = event as CustomEvent<{ projectId: string }>
      if (activeProjectId.current !== customEvent.detail.projectId) return
      activeProjectId.current = null
      requestId.current += 1
      setState(initialState)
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

  const requireProject = () => activeProjectId.current
  const disabled = !state.activeProjectId || state.pending !== null

  const importConversation = async () => {
    const projectId = requireProject()
    if (!projectId || !state.importText.trim() || state.pending) return
    const request = beginOperation(projectId, 'import', 'Importing conversation locally.')
    try {
      const result = await window.uaw.p2.importText(
        projectId,
        state.importText,
        state.importSource.trim() ? { source: state.importSource.trim() } : undefined
      )
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: result.ok ? 'Conversation imported locally.' : 'Local import was denied.',
        importText: result.ok ? '' : current.importText,
        importSource: result.ok ? '' : current.importSource
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: 'Local import could not be completed.'
      }))
    }
  }

  const createMemory = async () => {
    const projectId = requireProject()
    if (!projectId || !state.memoryText.trim() || state.pending) return
    const request = beginOperation(projectId, 'memory-create', 'Saving project memory.')
    try {
      const result = await window.uaw.p2.createMemory(projectId, {
        content: state.memoryText,
        source: 'user'
      })
      finishOperation(projectId, request, (current) => ({
        ...current,
        memories: result.ok ? [result.value] : current.memories,
        memorySearch: '',
        status: result.ok ? 'Project memory created.' : 'Project memory was denied.',
        memoryText: result.ok ? '' : current.memoryText
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: 'Project memory could not be saved.'
      }))
    }
  }

  const searchMemory = async () => {
    const projectId = requireProject()
    if (!projectId || state.pending) return
    if (!state.memorySearch.trim()) {
      updateProject(projectId, (current) => ({
        ...current,
        memories: [],
        status: 'Enter a search term to find project memories.'
      }))
      return
    }
    const request = beginOperation(projectId, 'memory-search', 'Searching project memory.')
    try {
      const result = await window.uaw.p2.searchMemory(projectId, state.memorySearch.trim())
      finishOperation(projectId, request, (current) => ({
        ...current,
        memories: result.ok ? result.value : [],
        status: result.ok
          ? 'Project memory search complete.'
          : 'Project memory search was denied.'
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        memories: [],
        status: 'Project memory search could not be completed.'
      }))
    }
  }

  const saveMemory = async (memoryId: string) => {
    const projectId = requireProject()
    if (!projectId || !state.editMemoryText.trim() || state.pending) return
    const request = beginOperation(projectId, 'memory-edit', 'Updating project memory.')
    try {
      const result = await window.uaw.p2.editMemory(projectId, memoryId, {
        content: state.editMemoryText
      })
      finishOperation(projectId, request, (current) => ({
        ...current,
        memories: result.ok
          ? current.memories.map((memory) =>
              memory.id === memoryId ? result.value : memory)
          : current.memories,
        editingMemoryId: result.ok ? null : current.editingMemoryId,
        editMemoryText: result.ok ? '' : current.editMemoryText,
        status: result.ok ? 'Project memory updated.' : 'Project memory update was denied.'
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: 'Project memory could not be updated.'
      }))
    }
  }

  const deleteMemory = async (memoryId: string) => {
    const projectId = requireProject()
    if (!projectId || state.pending) return
    const request = beginOperation(projectId, 'memory-delete', 'Deleting project memory.')
    try {
      const result = await window.uaw.p2.deleteMemory(projectId, memoryId)
      finishOperation(projectId, request, (current) => ({
        ...current,
        memories: result.ok ? current.memories.filter((memory) => memory.id !== memoryId) : current.memories,
        status: result.ok ? 'Project memory deleted.' : 'Project memory deletion was denied.'
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: 'Project memory could not be deleted.'
      }))
    }
  }

  const createSkill = async () => {
    const projectId = requireProject()
    if (!projectId || !state.skillName.trim() || !state.skillContent.trim() || state.pending) return
    const request = beginOperation(projectId, 'skill-create', 'Saving data-only project skill.')
    try {
      const result = await window.uaw.p2.createSkill(projectId, {
        name: state.skillName,
        content: state.skillContent,
        source: 'user',
        scope: 'project'
      })
      if (!result.ok) {
        finishOperation(projectId, request, (current) => ({
          ...current,
          status: 'Project skill creation was denied.'
        }))
        return
      }
      const refreshed = await loadProjectData(projectId)
      updateProject(projectId, (current) => ({
        ...current,
        status: refreshed ? 'Data-only project skill created.' : current.status,
        skillName: refreshed ? '' : current.skillName,
        skillContent: refreshed ? '' : current.skillContent
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: 'Project skill could not be saved.'
      }))
    }
  }

  const changeSkillSelection = async (skillId: string, select: boolean) => {
    const projectId = requireProject()
    if (!projectId || state.pending) return
    const request = beginOperation(
      projectId,
      'skill-selection',
      select ? 'Selecting project skill.' : 'Deselecting project skill.'
    )
    try {
      const result = select
        ? await window.uaw.p2.selectSkill(projectId, skillId)
        : await window.uaw.p2.deselectSkill(projectId, skillId)
      if (!result.ok) {
        finishOperation(projectId, request, (current) => ({
          ...current,
          status: select ? 'Project skill selection was denied.' : 'Project skill deselection was denied.'
        }))
        return
      }
      const refreshed = await loadProjectData(projectId)
      updateProject(projectId, (current) => ({
        ...current,
        status: refreshed
          ? (select ? 'Project skill selected.' : 'Project skill deselected.')
          : current.status
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: 'Project skill selection could not be updated.'
      }))
    }
  }

  const createCapsule = async () => {
    const projectId = requireProject()
    if (!projectId || !state.capsuleName.trim() || state.pending) return
    const request = beginOperation(projectId, 'capsule-create', 'Creating context capsule.')
    try {
      const result = await window.uaw.p2.createCapsule(projectId, {
        name: state.capsuleName,
        sources: [],
        userText: state.capsuleText
      })
      finishOperation(projectId, request, (current) => ({
        ...current,
        capsule: result.ok ? result.value : current.capsule,
        status: result.ok
          ? 'Capsule created and awaiting exact-snapshot review.'
          : 'Capsule creation was denied.',
        capsuleName: result.ok ? '' : current.capsuleName,
        capsuleText: result.ok ? '' : current.capsuleText
      }))
    } catch {
      finishOperation(projectId, request, (current) => ({
        ...current,
        status: 'Context capsule could not be created.'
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
        <button type="button" disabled={disabled} onClick={importConversation}>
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
        <button type="button" disabled={disabled} onClick={createMemory}>
          Add memory
        </button>
        <label>
          Search memory
          <input
            value={state.memorySearch}
            onChange={(event) => update('memorySearch', event.currentTarget.value)}
          />
        </label>
        <button type="button" disabled={disabled} onClick={searchMemory}>
          Search memory
        </button>
        {state.memories.length ? (
          <ul>
            {state.memories.map((memory) => (
              <li key={memory.id}>
                {state.editingMemoryId === memory.id ? (
                  <>
                    <label>
                      Edit memory
                      <input
                        value={state.editMemoryText}
                        onChange={(event) => update('editMemoryText', event.currentTarget.value)}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => void saveMemory(memory.id)}
                    >
                      Save memory
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        update('editingMemoryId', null)
                        update('editMemoryText', '')
                      }}
                    >
                      Cancel edit
                    </button>
                  </>
                ) : (
                  <>
                    <span>{memory.content}</span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        update('editingMemoryId', memory.id)
                        update('editMemoryText', memory.content)
                      }}
                    >
                      Edit memory
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => void deleteMemory(memory.id)}
                    >
                      Delete memory
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>No matching project memories.</p>
        )}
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
        <button type="button" disabled={disabled} onClick={createSkill}>
          Create project skill
        </button>
        <SkillPanel
          skills={state.skills}
          selectedSkills={state.selectedSkills}
          disabled={disabled}
          onSelect={(skillId) => void changeSkillSelection(skillId, true)}
          onDeselect={(skillId) => void changeSkillSelection(skillId, false)}
        />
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
        <button type="button" disabled={disabled} onClick={createCapsule}>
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
          if (!result.ok) throw new Error('Review denied')
          return result.value as CapsuleRevision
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
          return result.value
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
          return result.value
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
