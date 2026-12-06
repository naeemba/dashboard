import { isRecord } from '../../shared/app/is-record';
import type { PagePorts } from './browser-views';

// The frames of a tab's page, which `browser snapshot` lists (page-snapshot.ts) and click, type,
// upload and eval act in (browser-page.ts). A frame from the page's own site runs in the page's
// process and is driven through the page's own protocol session, its boxes in the page's
// coordinates. A frame from another site (an embedded job form) runs in a process of its own,
// reached through a session the protocol attaches to it (Target.setAutoAttach); every command for
// one of its nodes, a mouse event at its box and its file chooser too, goes through that session,
// in the frame's own coordinates, and the frame is scrolled into view with the node.

// A frame by the name the snapshot gives it ('' the page itself, else f1, f2), the session its nodes
// are in, and its id; `root` is a session's top frame, which a script runs in with no context named.
export type PageFrame = { name: string; session: string; frameId: string | null; url: string; root: boolean };

// Where a script runs: a session, and the frame's own world in it when the frame is not its top one.
export type ScriptPlace = { session: string; contextId?: number };
export const PAGE_ITSELF: ScriptPlace = { session: '' };

// Only frames are attached to, never a worker, and each runs on as it was, not held for a debugger.
const AUTO_ATTACH = { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'iframe' }] };
// Off takes no filter: the protocol refuses one.
const AUTO_ATTACH_OFF = { autoAttach: false, waitForDebuggerOnStart: false };

// The frames one session's Page.getFrameTree lists, depth first: its top frame, then the frames of
// the same process under it. A session that answers no tree is its top frame alone.
export function framesInTree(tree: unknown, session: string): Omit<PageFrame, 'name'>[] {
  const frames: Omit<PageFrame, 'name'>[] = [];
  const visit = (node: unknown, root: boolean): void => {
    if (!isRecord(node) || !isRecord(node.frame)) return;
    const { id, url } = node.frame;
    frames.push({ session, frameId: typeof id === 'string' ? id : null, url: typeof url === 'string' ? url : '', root });
    if (Array.isArray(node.childFrames)) for (const child of node.childFrames) visit(child, false);
  };
  visit(isRecord(tree) ? tree.frameTree : undefined, true);
  return frames.length === 0 ? [{ session, frameId: null, url: '', root: true }] : frames;
}

// Every frame of the page: the page's own session's, then each attached session's, depth first.
// The page's auto-attach is turned off before on: turned on again alone, it names no frame it
// attached before, and off drops the sessions an earlier snapshot attached, with their refs.
// `names` is the tab's, by frame id: a frame keeps the name it was first given across every look,
// a new one taking the next number, so a name a snapshot printed still means that frame after acts.
export async function framesOf(pages: PagePorts, id: number, names = new Map<string, string>()): Promise<PageFrame[]> {
  const found: Omit<PageFrame, 'name'>[] = [];
  const visit = async (session: string): Promise<void> => {
    found.push(...framesInTree(await pages.send(id, 'Page.getFrameTree', {}, session), session));
    const attached = await pages.heard(id, session, 'Target.attachedToTarget', async () => {
      if (session === '') await pages.send(id, 'Target.setAutoAttach', AUTO_ATTACH_OFF);
      await pages.send(id, 'Target.setAutoAttach', AUTO_ATTACH, session);
    });
    // A frame that left or hung while it was walked is left out, never the page with it.
    for (const { sessionId } of attached) if (typeof sessionId === 'string') await visit(sessionId).catch(() => undefined);
  };
  await visit('');
  return found.map((frame, index) => {
    if (index === 0) return { ...frame, name: '' };
    const key = frame.frameId ?? frame.session;
    const name = names.get(key) ?? `f${names.size + 1}`;
    names.set(key, name);
    return { ...frame, name };
  });
}

// The frame's own world, for a frame under its session's top one: Runtime.enable names each context
// before it answers, and is turned off again, or it would send each console call to main for the
// tab's life. null when the frame has left the page since the snapshot.
export async function scriptPlaceOf(pages: PagePorts, id: number, frame: PageFrame): Promise<ScriptPlace | null> {
  if (frame.root) return { session: frame.session };
  const contexts = await pages.heard(id, frame.session, 'Runtime.executionContextCreated', () => pages.send(id, 'Runtime.enable', {}, frame.session))
    .finally(() => pages.send(id, 'Runtime.disable', {}, frame.session).catch(() => undefined));
  for (const { context } of contexts) {
    if (!isRecord(context) || !isRecord(context.auxData) || typeof context.id !== 'number') continue;
    if (context.auxData.frameId === frame.frameId && context.auxData.isDefault === true) return { session: frame.session, contextId: context.id };
  }
  return null;
}
