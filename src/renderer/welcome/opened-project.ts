import type { Refused } from '../../shared/app/bridge';

// The project the welcome screen opens, and what happens to it when the person comes back to the step and
// chooses again.

// `isNew`: this visit opened it. One that was open before is never closed for a change of mind.
export type OpenedProject = { slot: number; path: string; name: string; isNew: boolean };

type OpenPorts = {
  openProject(path: string): Promise<{ slot: number; isNew: boolean } | Refused>;
  closeProject(slot: number, name: string): Promise<void>;
};

// What is open for the choice, null for none. Opened at once and not at the end, so that somebody who stops
// early has it.
export async function openChosen(project: { name: string; path: string } | null, before: OpenedProject | null, { openProject, closeProject }: OpenPorts): Promise<OpenedProject | null | Refused> {
  if (before !== null && before.path === project?.path) return before;
  let next: OpenedProject | null = null;
  if (project !== null) {
    const opened = await openProject(project.path);
    if ('refused' in opened) return opened;
    // One folder can have two paths.
    if (opened.slot === before?.slot) return before;
    next = { ...opened, path: project.path, name: project.name };
  }
  if (before?.isNew === true) await closeProject(before.slot, before.name);
  return next;
}
