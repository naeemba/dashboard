import { isRecord } from '../../shared/app/is-record';
import { failureText } from '../../shared/errors/failure';
import { isRefused, sessionReply } from '../actions/action';
import type { JobQueue } from '../actions/job/job-queue';
import { livePane } from '../workers/own-pane';
import { answered, refused, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { JOB_REQUEST } from './job-cli';

// The job command's door: [JOB_REQUEST, pane, the pane's project, the request as JSON] on the session
// socket. What it asks is the job queue's actions'; this only reads which, and for which pane, as this
// run numbers it (livePane). Anything else is `otherwise`'s.

const UNREADABLE = 'the job request was not one the app could read';

export function jobRequests(
  ports: { slotOfProject(projectPath: string): number; queue: JobQueue },
  otherwise: (request: SessionRequest) => Promise<SessionReply>,
): (request: SessionRequest) => Promise<SessionReply> {
  return async (request) => {
    const [word, sent, paneProject, json] = request.args;
    if (word !== JOB_REQUEST) return otherwise(request);
    let asked: unknown;
    try {
      asked = JSON.parse(json ?? '');
    } catch {
      asked = null;
    }
    if (sent === undefined || paneProject === undefined || !isRecord(asked)) return refused(UNREADABLE);
    const pane = livePane(ports, sent, paneProject);
    if (isRefused(pane)) return refused(pane.refused);
    const { queue } = ports;
    const answer = (result: Promise<{ output: string } | { refused: string }>) => result.then(sessionReply, (error: unknown) => refused(failureText(error)));
    switch (asked.verb) {
      // queue.run records every refusal it answers (job-queue.ts); a throw is not one of them.
      case 'run': return queue.run.call({ ...asked, pane, paneProject }).then(
        (result): SessionReply => (isRefused(result) ? { ...refused(result.refused), recorded: true } : answered(result.output)),
        (error: unknown) => refused(failureText(error)),
      );
      case 'list': return answer(queue.list.call({}));
      case 'cancel': return answer(queue.cancel.call({ id: asked.id, session: asked.session, pane, paneProject }));
      default: return refused(UNREADABLE);
    }
  };
}
