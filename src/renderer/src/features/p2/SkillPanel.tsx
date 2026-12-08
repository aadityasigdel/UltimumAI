import type { SafeTextResult } from '../../../../main/workflows/SafeText'
import { renderSafeText } from '../../../../main/workflows/SafeText'

export type SkillPanelItem = {
  id: string
  name: string
  content: string
  revision: number
  source: string
  scope: 'project'
}

type SkillPanelProps = {
  skills?: readonly SkillPanelItem[]
}

export function SkillPanel({ skills = [] }: SkillPanelProps) {
  return (
    <section aria-labelledby="skills-heading">
      <h2 id="skills-heading">Project skills</h2>
      {skills.length === 0 ? (
        <p>No project skills.</p>
      ) : (
        <ul>
          {skills.map((skill) => {
            const rendered: SafeTextResult = renderSafeText(skill.content, 50_000)
            return (
              <li key={skill.id}>
                <strong>{skill.name}</strong>
                <span> — revision {skill.revision}, {skill.scope} scope, source: {skill.source}</span>
                <pre>{rendered.text}</pre>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
