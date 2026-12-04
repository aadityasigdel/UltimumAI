import { ProjectsPanel } from './features/projects/ProjectsPanel'
import { ProvidersPanel } from './features/providers/ProvidersPanel'
import { P2Workspace } from './features/p2/P2Workspace'
import { ProviderEvidenceWorkspace } from './features/p3/ProviderEvidenceWorkspace'
import './App.css'

export default function App() {
  return (
    <main className="workspace-shell">
      <h1>UltimumAI P3</h1>
      <ProviderEvidenceWorkspace />
      <ProjectsPanel />
      <ProvidersPanel />
      <P2Workspace />
    </main>
  )
}
