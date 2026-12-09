import { useEffect, useReducer } from 'react'
import type {
  ProjectFailureCode,
  ProjectMetadata,
  ProjectResult
} from '../../../../preload/contracts'

export type ProjectsPanelState = {
  phase: 'loading' | 'ready' | 'error' | 'database-failure'
  projects: ProjectMetadata[]
  activeProjectId: string | null
  createDraft: string
  editingProjectId: string | null
  renameDraft: string
  message: string | null
}

type ProjectsPanelAction =
  | { type: 'loaded'; projects: ProjectMetadata[] }
  | { type: 'load-failed'; code: ProjectFailureCode }
  | { type: 'operation-failed'; code: ProjectFailureCode }
  | { type: 'project-opened'; projectId: string }
  | { type: 'project-renamed'; project: ProjectMetadata }
  | { type: 'project-archived'; projectId: string }
  | { type: 'create-draft'; value: string }
  | { type: 'edit-started'; project: ProjectMetadata }
  | { type: 'rename-draft'; value: string }
  | { type: 'edit-cancelled' }

export const initialProjectsState: ProjectsPanelState = {
  phase: 'loading',
  projects: [],
  activeProjectId: null,
  createDraft: '',
  editingProjectId: null,
  renameDraft: '',
  message: null
}

export function projectsReducer(
  state: ProjectsPanelState,
  action: ProjectsPanelAction
): ProjectsPanelState {
  switch (action.type) {
    case 'loaded': {
      const activeProjectId = action.projects.some((project) => project.id === state.activeProjectId)
        ? state.activeProjectId
        : null
      const activeProjectChanged = activeProjectId !== state.activeProjectId
      return {
        ...state,
        phase: 'ready',
        projects: action.projects,
        activeProjectId,
        ...(activeProjectChanged
          ? {
              createDraft: '',
              editingProjectId: null,
              renameDraft: '',
              message: null
            }
          : {})
      }
    }
    case 'load-failed':
      return {
        ...state,
        phase: action.code === 'DATABASE_UNAVAILABLE' ? 'database-failure' : 'error'
      }
    case 'operation-failed':
      return {
        ...state,
        phase: action.code === 'DATABASE_UNAVAILABLE' ? 'database-failure' : state.phase,
        message:
          action.code === 'DATABASE_UNAVAILABLE'
            ? 'Local database unavailable. Your changes were not applied.'
            : 'Could not complete the project action.'
      }
    case 'project-opened':
      return {
        ...state,
        phase: 'ready',
        activeProjectId: action.projectId,
        createDraft: '',
        editingProjectId: null,
        renameDraft: '',
        message: null
      }
    case 'project-renamed':
      return {
        ...state,
        projects: state.projects.map((project) =>
          project.id === action.project.id ? action.project : project
        ),
        editingProjectId: null,
        renameDraft: '',
        message: null
      }
    case 'project-archived':
      return {
        ...state,
        projects: state.projects.filter((project) => project.id !== action.projectId),
        activeProjectId:
          state.activeProjectId === action.projectId ? null : state.activeProjectId,
        editingProjectId: null,
        renameDraft: '',
        message: null
      }
    case 'create-draft':
      return { ...state, createDraft: action.value }
    case 'edit-started':
      if (state.activeProjectId !== action.project.id) return state
      return {
        ...state,
        editingProjectId: action.project.id,
        renameDraft: action.project.name,
        message: null
      }
    case 'rename-draft':
      return { ...state, renameDraft: action.value }
    case 'edit-cancelled':
      return { ...state, editingProjectId: null, renameDraft: '' }
  }
}

type ProjectsPanelStateViewProps = {
  state: ProjectsPanelState
  onCreate?: () => void
  onCreateDraftChange?: (value: string) => void
  onOpen?: (projectId: string) => void
  onEdit?: (project: ProjectMetadata) => void
  onRename?: (projectId: string) => void
  onRenameDraftChange?: (value: string) => void
  onCancelRename?: () => void
  onArchive?: (projectId: string) => void
  onRetry?: () => void
}

export function ProjectsPanelStateView({
  state,
  onCreate = () => {},
  onCreateDraftChange = () => {},
  onOpen = () => {},
  onEdit = () => {},
  onRename = () => {},
  onRenameDraftChange = () => {},
  onCancelRename = () => {},
  onArchive = () => {},
  onRetry = () => {}
}: ProjectsPanelStateViewProps) {
  return (
    <section aria-labelledby="projects-heading">
      <header>
        <h2 id="projects-heading">Projects</h2>
        <p>Provider pages do not receive project access.</p>
      </header>

      {state.phase === 'loading' && <p role="status">Loading projects…</p>}
      {state.phase === 'error' && (
        <div role="alert">
          <p>Could not load projects.</p>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}
      {state.phase === 'database-failure' && (
        <div role="alert">
          <p>Local database unavailable.</p>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}
      {state.message && <p role="alert">{state.message}</p>}

      {state.phase === 'ready' && (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              onCreate()
            }}
          >
            <label>
              New project name
              <input
                value={state.createDraft}
                maxLength={120}
                onChange={(event) => onCreateDraftChange(event.currentTarget.value)}
              />
            </label>
            <button type="submit" disabled={!state.createDraft.trim()}>Create project</button>
          </form>

          {state.projects.length === 0 ? (
            <p>No projects yet. Create one to get started.</p>
          ) : (
            <ul>
              {state.projects.map((project) => (
                <li key={project.id}>
                  <span>{project.name}</span>
                  {state.activeProjectId === project.id && <span> (active)</span>}
                  {state.editingProjectId === project.id ? (
                    <>
                      <label>
                        Rename project
                        <input
                          value={state.renameDraft}
                          maxLength={120}
                          onChange={(event) => onRenameDraftChange(event.currentTarget.value)}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!state.renameDraft.trim()}
                        onClick={() => onRename(project.id)}
                      >
                        Save name
                      </button>
                      <button type="button" onClick={onCancelRename}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => onOpen(project.id)}>Open</button>
                      {state.activeProjectId === project.id && (
                        <>
                          <button type="button" onClick={() => onEdit(project)}>Rename</button>
                          <button type="button" onClick={() => onArchive(project.id)}>Archive</button>
                        </>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

function isFailure(result: ProjectResult): result is Extract<ProjectResult, { ok: false }> {
  return !result.ok
}

export function ProjectsPanel() {
  const [state, dispatch] = useReducer(projectsReducer, initialProjectsState)

  async function loadProjects(): Promise<void> {
    try {
      const result = await window.uaw.projects.list()
      if (result.ok) dispatch({ type: 'loaded', projects: result.value })
      else dispatch({ type: 'load-failed', code: result.error.code })
    } catch {
      dispatch({ type: 'load-failed', code: 'DATABASE_UNAVAILABLE' })
    }
  }

  useEffect(() => {
    void loadProjects()
  }, [])

  async function openProject(projectId: string): Promise<void> {
    try {
      const result = await window.uaw.projects.open(projectId)
      if (isFailure(result)) {
        dispatch({ type: 'operation-failed', code: result.error.code })
        return
      }
      if (result.value.id !== projectId || result.value.status !== 'active') {
        dispatch({ type: 'operation-failed', code: 'PROJECT_DENIED' })
        return
      }
      dispatch({ type: 'project-opened', projectId })
      window.dispatchEvent(new CustomEvent('uaw-project-opened', {
        detail: { projectId }
      }))
    } catch {
      dispatch({ type: 'operation-failed', code: 'DATABASE_UNAVAILABLE' })
    }
  }

  async function createProject(): Promise<void> {
    const name = state.createDraft.trim()
    if (!name) return
    try {
      const result = await window.uaw.projects.create(name)
      if (isFailure(result)) {
        dispatch({ type: 'operation-failed', code: result.error.code })
        return
      }
      await openProject(result.value.id)
      await loadProjects()
    } catch {
      dispatch({ type: 'operation-failed', code: 'DATABASE_UNAVAILABLE' })
    }
  }

  async function renameProject(projectId: string): Promise<void> {
    if (state.activeProjectId !== projectId) return
    try {
      const result = await window.uaw.projects.rename(projectId, state.renameDraft.trim())
      if (isFailure(result)) {
        dispatch({ type: 'operation-failed', code: result.error.code })
        return
      }
      if (result.value.id !== projectId) {
        dispatch({ type: 'operation-failed', code: 'PROJECT_DENIED' })
        return
      }
      dispatch({ type: 'project-renamed', project: result.value })
    } catch {
      dispatch({ type: 'operation-failed', code: 'DATABASE_UNAVAILABLE' })
    }
  }

  async function archiveProject(projectId: string): Promise<void> {
    if (state.activeProjectId !== projectId) return
    try {
      const result = await window.uaw.projects.archive(projectId)
      if (isFailure(result)) {
        dispatch({ type: 'operation-failed', code: result.error.code })
        return
      }
      if (result.value.id !== projectId || result.value.status !== 'archived') {
        dispatch({ type: 'operation-failed', code: 'PROJECT_DENIED' })
        return
      }
      dispatch({ type: 'project-archived', projectId })
      window.dispatchEvent(new CustomEvent('uaw-project-archived', {
        detail: { projectId }
      }))
    } catch {
      dispatch({ type: 'operation-failed', code: 'DATABASE_UNAVAILABLE' })
    }
  }

  return (
    <ProjectsPanelStateView
      state={state}
      onCreate={() => void createProject()}
      onCreateDraftChange={(value) => dispatch({ type: 'create-draft', value })}
      onOpen={(projectId) => void openProject(projectId)}
      onEdit={(project) => dispatch({ type: 'edit-started', project })}
      onRename={(projectId) => void renameProject(projectId)}
      onRenameDraftChange={(value) => dispatch({ type: 'rename-draft', value })}
      onCancelRename={() => dispatch({ type: 'edit-cancelled' })}
      onArchive={(projectId) => void archiveProject(projectId)}
      onRetry={() => void loadProjects()}
    />
  )
}
