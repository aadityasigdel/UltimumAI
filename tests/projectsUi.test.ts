import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  initialProjectsState,
  ProjectsPanelStateView,
  projectsReducer,
  type ProjectsPanelState
} from '../src/renderer/src/features/projects/ProjectsPanel'

const alpha = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alpha',
  status: 'active' as const,
  createdAt: '2026-12-04T00:00:00.000Z',
  updatedAt: '2026-12-04T00:00:00.000Z'
}

function markup(state: ProjectsPanelState): string {
  return renderToStaticMarkup(createElement(ProjectsPanelStateView, { state }))
}

describe('projects panel states', () => {
  it('shows loading, empty, recoverable error, and database failure states', () => {
    expect(markup(initialProjectsState)).toContain('Loading projects')
    expect(markup(projectsReducer(initialProjectsState, { type: 'loaded', projects: [] })))
      .toContain('No projects yet')
    expect(markup(projectsReducer(initialProjectsState, { type: 'load-failed', code: 'PROJECT_DENIED' })))
      .toContain('Could not load projects')
    expect(markup(projectsReducer(initialProjectsState, { type: 'load-failed', code: 'DATABASE_UNAVAILABLE' })))
      .toContain('Local database unavailable')
  })

  it('clears rename drafts and transient errors when the active project changes', () => {
    const editingState = {
      ...initialProjectsState,
      phase: 'ready' as const,
      projects: [alpha],
      activeProjectId: alpha.id,
      createDraft: 'Unsaved project',
      editingProjectId: alpha.id,
      renameDraft: 'Unsaved name',
      message: 'Previous project error'
    }

    const switched = projectsReducer(editingState, {
      type: 'project-opened',
      projectId: '22222222-2222-4222-8222-222222222222'
    })

    expect(switched.activeProjectId).toBe('22222222-2222-4222-8222-222222222222')
    expect(switched.createDraft).toBe('')
    expect(switched.editingProjectId).toBeNull()
    expect(switched.renameDraft).toBe('')
    expect(switched.message).toBeNull()
  })

  it('clears project UI state when refresh removes the active project', () => {
    const editingState = {
      ...initialProjectsState,
      phase: 'ready' as const,
      projects: [alpha],
      activeProjectId: alpha.id,
      createDraft: 'Unsaved project',
      editingProjectId: alpha.id,
      renameDraft: 'Unsaved name',
      message: 'Previous project error'
    }

    const refreshed = projectsReducer(editingState, { type: 'loaded', projects: [] })

    expect(refreshed.activeProjectId).toBeNull()
    expect(refreshed.createDraft).toBe('')
    expect(refreshed.editingProjectId).toBeNull()
    expect(refreshed.renameDraft).toBe('')
    expect(refreshed.message).toBeNull()
  })

  it('renders project controls with a clear provider isolation boundary', () => {
    const ready = projectsReducer(initialProjectsState, { type: 'loaded', projects: [alpha] })
    const markupValue = markup(ready)

    expect(markupValue).toContain('Projects')
    expect(markupValue).toContain('Alpha')
    expect(markupValue).toContain('Provider pages do not receive project access')
  })
})
