import type { SelectedSkill, Skill } from '../../../../main/workflows/SkillRepository'
import { renderSafeText } from '../../../../main/workflows/SafeText'

type SkillPanelProps = {
  skills: readonly Skill[]
  selectedSkills: readonly SelectedSkill[]
  disabled?: boolean
  onSelect: (skillId: string) => void
  onDeselect: (skillId: string) => void
}

export function SkillPanel({
  skills,
  selectedSkills,
  disabled = false,
  onSelect,
  onDeselect
}: SkillPanelProps) {
  const selectedIds = new Set(selectedSkills.map((skill) => skill.skillId))

  return (
    <section aria-labelledby="skills-heading">
      <h2 id="skills-heading">Project skills</h2>
      {skills.length === 0 ? (
        <p>No project skills.</p>
      ) : (
        <ul>
          {skills.map((skill) => {
            const rendered = renderSafeText(skill.content, 50_000)
            const selected = selectedIds.has(skill.id)
            return (
              <li key={skill.id}>
                <strong>{skill.name}</strong>
                <span> — revision {skill.revision}, {skill.scope} scope, source: {skill.source}</span>
                <pre>{rendered.text}</pre>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => selected ? onDeselect(skill.id) : onSelect(skill.id)}
                >
                  {selected ? 'Deselect skill' : 'Select skill'}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <h2>Selected project skills</h2>
      {selectedSkills.length === 0 ? (
        <p>No selected project skills.</p>
      ) : (
        <ul>
          {selectedSkills.map((skill) => (
            <li key={skill.skillId}>
              <strong>{skill.name}</strong>
              <span> — pinned revision {skill.revision}</span>
              <pre>{renderSafeText(skill.content, 50_000).text}</pre>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
