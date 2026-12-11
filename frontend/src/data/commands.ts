import { PORCELAIN_COMMANDS_CORE } from './commandsPart1';
import { PORCELAIN_AND_PLUMBING_COMMANDS_EXTENDED } from './commandsPart2';
import type { GitCommandDoc } from './types';

export const ALL_GIT_COMMANDS: GitCommandDoc[] = [
  ...PORCELAIN_COMMANDS_CORE,
  ...PORCELAIN_AND_PLUMBING_COMMANDS_EXTENDED,
];

export function getCommandById(id: string): GitCommandDoc | undefined {
  return ALL_GIT_COMMANDS.find((c) => c.id === id || c.name === id);
}
