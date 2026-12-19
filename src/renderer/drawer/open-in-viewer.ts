import type { DashboardBridge } from '../../shared/app/bridge';
import { docKind } from '../../shared/drawer/drawer';
import { failureText } from '../../shared/errors/failure';
import { dataOverlay } from './data-viewer';
import { docOverlay } from './doc-viewer';

// A file opened in the drawer's viewer from outside the drawer: a file link on the Claude screen. The
// one door such a link goes through, so the viewer that opens any file replaces this body alone.
// ponytail: main's doc read only lets docs/ files through, and the viewer cannot scroll to `line` yet;
// any other file reports main's refusal.
export function openInViewer(
  bridge: Pick<DashboardBridge, 'readDoc' | 'openExternal'>, projectPath: string, file: string, _line: number | undefined,
  report: (message: string) => void,
): void {
  bridge.readDoc(projectPath, file).then(
    (reply) => {
      if ('refused' in reply) return report(reply.refused);
      const kind = docKind(file);
      if (kind === 'yaml' || kind === 'json') return dataOverlay(file, reply.text, kind, null);
      docOverlay(file, reply.text, reply.images, null, (url) => bridge.openExternal(url));
    },
    (error: unknown) => report(`Could not read ${file}: ${failureText(error)}`),
  );
}
