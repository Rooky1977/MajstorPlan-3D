import type { ModuleResult, ProjectState } from '../types/project'
import { openProjectPlanPdf } from './exportPlan'

/** Zadržano ime — sada otvara kompletan plan projekta sa nacrtom i specifikacijom. */
export function openPrintLayout(project: ProjectState, result: ModuleResult): void {
  openProjectPlanPdf(project, result)
}
