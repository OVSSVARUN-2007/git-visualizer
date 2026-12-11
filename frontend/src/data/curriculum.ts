import { MODULES_01_09 } from './curriculumPart1';
import { MODULES_10_18 } from './curriculumPart2';
import type { CurriculumLesson, CurriculumModule } from './types';

export const CURRICULUM_MODULES: CurriculumModule[] = [...MODULES_01_09, ...MODULES_10_18];

export const ALL_LESSONS: CurriculumLesson[] = CURRICULUM_MODULES.flatMap((m) => m.lessons);

export function getModuleById(id: string): CurriculumModule | undefined {
  return CURRICULUM_MODULES.find((m) => m.id === id);
}

export function getLessonById(id: string): CurriculumLesson | undefined {
  return ALL_LESSONS.find((l) => l.id === id);
}
