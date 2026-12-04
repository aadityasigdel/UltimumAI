import type { DatabaseWorkerClient } from '../database/DatabaseWorkerClient'
import type {
  SelectedSkill,
  Skill,
  SkillDraft,
  SkillEdit,
  SkillVersion
} from './SkillRepository'

export class SkillService {
  constructor(private readonly database: DatabaseWorkerClient) {}

  create(projectId: string, input: SkillDraft): Promise<Skill> {
    return this.database.createSkill(projectId, input)
  }

  get(projectId: string, skillId: string): Promise<Skill | null> {
    return this.database.getSkill(projectId, skillId)
  }

  list(projectId: string): Promise<Skill[]> {
    return this.database.listSkills(projectId)
  }

  update(projectId: string, skillId: string, input: SkillEdit): Promise<Skill> {
    return this.database.updateSkill(projectId, skillId, input)
  }

  delete(projectId: string, skillId: string): Promise<void> {
    return this.database.deleteSkill(projectId, skillId)
  }

  versions(projectId: string, skillId: string): Promise<SkillVersion[]> {
    return this.database.skillVersions(projectId, skillId)
  }

  select(projectId: string, skillId: string): Promise<SelectedSkill> {
    return this.database.selectSkill(projectId, skillId)
  }

  deselect(projectId: string, skillId: string): Promise<void> {
    return this.database.deselectSkill(projectId, skillId)
  }

  selected(projectId: string): Promise<SelectedSkill[]> {
    return this.database.selectedSkills(projectId)
  }
}
