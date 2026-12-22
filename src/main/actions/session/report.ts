import { action } from '../action';
import { isFilledText } from '../input';

// A worker's last message kept on its conversation's row, which its Memory entry shows once the
// session is removed (session-index-store.ts's reported). Its door is the Stop hook's notify, as it
// lands (session-requests.ts): before, the message lived only in memory and went with the pane.

type SessionReportPorts = { reported(pane: string, text: string, transcript: string | undefined): void };
type SessionReportInput = { pane: string; text: string; transcript: string | undefined };

function read(raw: Record<string, unknown>): SessionReportInput | null {
  const { pane, text, transcript } = raw;
  if (!isFilledText(pane) || typeof text !== 'string') return null;
  return { pane, text, transcript: isFilledText(transcript) ? transcript : undefined };
}

export const sessionReport = action<SessionReportPorts, SessionReportInput, { output: string }>('session.report', {
  words: [],
  input: (raw) => read(raw) ?? { refused: 'the report to keep was not one the app could read' },
  run(ports, { pane, text, transcript }) {
    ports.reported(pane, text, transcript);
    return Promise.resolve({ output: '' });
  },
});
