import { existsSync } from 'node:fs';
import { runBoardProgram } from '../board/board-program';
import { runBrowserProgram } from '../browser/browser-program';
import { runJobProgram } from '../jobs/job-program';
import { runMessageProgram } from '../messages/message-program';
import { runFeedbackProgram } from '../friction/feedback-program';
import { runProjectProgram } from '../projects/project-program';
import { runSessionProgram } from '../workers/session-program';
import { runBudgetProgram } from './budget-program';
import { runWorkersProgram } from './workers-program';
import { runDocsProgram } from './docs-program';
import { endQuietlyWhenOutputCloses } from './closed-output';
import { serveMcp } from './mcp-program';
import { routeDashboardCommand } from './dashboard-cli';
import { runPullRequestProgram } from './pull-request-program';
import { runAppProgram } from './app-program';
import { runPageProgram } from '../pages/page-program';
import { runAgentProgram } from '../runner/agent-program';
import { runProfileProgram } from '../agents/profiles/profile-program';
import { runGuideProgram } from '../agents/instructions/guide-cli';
import { loadFeatureSwitches } from '../features/switches';
import { appStarter, appStartRefusal } from './start-app';

// The file DASHBOARD_COMMAND names and the `dashboard` launcher runs: `dashboard <noun> <verb> ...`.
// Which noun is dashboard-cli.ts's decision; this only runs the program it names.
async function run(): Promise<number> {
  const project = process.env.DASHBOARD_PANE_PROJECT || null;
  loadFeatureSwitches(project);
  const route = routeDashboardCommand(process.argv.slice(2), project);
  switch (route.kind) {
    case 'help':
      process.stdout.write(`${route.text}\n`);
      return 0;
    case 'version':
      process.stdout.write(`${__BUILD_VERSION__}\n`);
      return 0;
    case 'refused':
      process.stderr.write(`${route.message}\n`);
      return 1;
    case 'app': {
      const start = appStarter(process.env);
      if (start === null) {
        process.stderr.write(`${appStartRefusal(process.env.DASHBOARD_APP, existsSync)}\n`);
        return 1;
      }
      start(route.appArguments);
      return 0;
    }
    case 'program':
      switch (route.noun) {
        case 'board': return runBoardProgram(route.commandArguments);
        case 'pane': return runSessionProgram(route.commandArguments);
        case 'project': return runProjectProgram(route.commandArguments);
        case 'pr': return runPullRequestProgram(route.commandArguments);
        case 'docs': return runDocsProgram(route.commandArguments);
        case 'budget': return runBudgetProgram(route.commandArguments);
        case 'workers': return runWorkersProgram(route.commandArguments);
        case 'browser': return runBrowserProgram(route.commandArguments);
        case 'job': return runJobProgram(route.commandArguments);
        case 'message': return runMessageProgram(route.commandArguments);
        case 'feedback': return runFeedbackProgram(route.commandArguments);
        case 'page': return runPageProgram(route.commandArguments);
        case 'mcp': return serveMcp();
        case 'app': return runAppProgram(route.commandArguments);
        case 'agent': return runAgentProgram(route.commandArguments);
        case 'profile': return runProfileProgram(route.commandArguments);
        case 'guide': return runGuideProgram(route.commandArguments, project);
      }
  }
}

endQuietlyWhenOutputCloses();
void run().then((code) => { process.exitCode = code; });
