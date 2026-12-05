import { ProjectsPanel } from './features/projects/ProjectsPanel'
import { ProvidersPanel } from './features/providers/ProvidersPanel'
import { SkillPanel } from './features/p2/SkillPanel'
import './App.css'

export default function App() {
  return (
    <main className="workspace-shell">
      <h1>UltimumAI P1</h1>
      <ProjectsPanel />
      <ProvidersPanel />
      <SkillPanel />
    </main>
  )
}
