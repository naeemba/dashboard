import { homedir } from 'node:os';
import { bind, isRefused } from '../actions/action';
import { settingsEveryModel, settingsWorkerDefaults } from '../actions/settings/workers';
import type { Settings } from '../../shared/settings/settings';
import { readSettings, settingsFilePath, writeSettingsSection } from '../settings/settings-store';
import { failureLine } from './failure-line';
import { parseWorkersCommand, workersLines } from './workers-cli';

// The whole of `dashboard workers` outside workers-cli.ts: the settings file and the answer printed.
export async function runWorkersProgram(commandArguments: readonly string[]): Promise<number> {
  const settingsFile = settingsFilePath(process.env, homedir());
  const command = parseWorkersCommand(commandArguments);
  if (command.kind === 'refused') {
    process.stderr.write(`${command.message}\n`);
    return 1;
  }
  if (command.kind === 'read') {
    process.stdout.write(`${workersLines(readSettings(settingsFile, process.platform === 'darwin').workers)}\n`);
    return 0;
  }
  const ports = { writeFile: (fields: Partial<Settings['workers']>) => writeSettingsSection(settingsFile, 'workers', fields) };
  const { everyModel, model, effort } = command.write;
  // Each a call of its own action; a refusal of the second leaves the first written, and says so.
  const calls = [
    ...(model === undefined && effort === undefined ? [] : [() => bind(settingsWorkerDefaults, ports).call({ model, effort })]),
    ...(everyModel === undefined ? [] : [() => bind(settingsEveryModel, ports).call({ model: everyModel })]),
  ];
  for (const call of calls) {
    let written;
    try {
      written = await call();
    } catch (error: unknown) {
      process.stderr.write(`${failureLine(error)}\n`);
      return 1;
    }
    if (isRefused(written)) {
      process.stderr.write(`${written.refused}\n`);
      return 1;
    }
    process.stdout.write(`${written.output} in ${settingsFile}\n`);
  }
  return 0;
}
