// What an agent did and said, in one format for every agent: what the app stores and draws. The model
// is that of ACP version 2 (docs/agents/README.md#the-format), whatever version the agent speaks.
//
// A record with an id is an update of the thing with that id: a field left out is unchanged, null
// clears it, a value replaces it, and `append` adds to the end of what is there. An id is unique within
// its session and its kind, and a message's within its `who` as well.

// `order` counts from 1 in each connection. `time` is ours, ISO in UTC: agents send none.
export type AgentEvent = {
  order: number;
  time: string;
  // null for what is about the agent or its account and no one session.
  session: string | null;
  // The agent is repeating history it kept. `history-end` is the last such record.
  replayed: boolean;
  record: AgentRecord;
};

export type AgentRecord = (
  | MessageRecord
  | ToolCallRecord
  | TerminalRecord
  | PlanRecord
  | StateRecord
  | QuestionRecord
  | HeldRecord
  | ChildRecord
  | UsageRecord
  | QuotaRecord
  | NoticeRecord
  | CursorRecord
  | DetailsRecord
  | HistoryEndRecord
  | ExtraRecord
) & {
  // What the agent attached under ACP's `_meta`, unread. Core never looks here: it differs by agent. On a
  // record with an id, or one of usage or details, it changes only the keys it names, and one that is
  // null is removed. Not so with `append`, where it is about that piece alone, nor on a plan, which each
  // record replaces whole.
  meta?: Record<string, unknown> | null;
};

// `other` is a kind this app does not know, whole.
export type Content =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }
  | OtherContent;
type OtherContent = { type: 'other'; content: unknown };

type MessageRecord = {
  kind: 'message';
  id: string;
  who: 'person' | 'agent' | 'thinking' | 'session';
  content?: Content[];
  append?: Content[];
  // With `who: 'session'`: which session sent it and which gets it.
  from?: string | null;
  to?: string | null;
};

// A running command says `pending`: `in_progress` came only after 30 seconds in the trial. Ask
// isToolCallRunning, never the status. And a command cut by a stop is replayed as `failed`, or in
// version 1 as `pending` for ever, with no sign that it was cut: only whoever stopped the agent knows.
type ToolCallStatus = 'pending' | 'in_progress' | 'paused' | 'completed' | 'failed' | 'cancelled';
export type ToolCallRecord = {
  kind: 'tool-call';
  id: string;
  name?: string | null;
  title?: string | null;
  // ACP's words: read, edit, delete, move, search, execute, think, fetch, other. An agent may have its own.
  action?: string | null;
  status?: ToolCallStatus | (string & {}) | null;
  content?: ToolCallContent[];
  append?: ToolCallContent[];
  files?: { path: string; line?: number | null }[];
  input?: unknown;
  output?: unknown;
};
export type ToolCallContent =
  | Content
  | { type: 'terminal'; id: string }
  | { type: 'session'; id: string }
  | FileChange;
// Version 2 sends a patch, version 1 the whole text before and after.
export type FileChange = {
  type: 'file-change';
  files: { change: string; path: string; from?: string }[];
  patch?: string;
  before?: string | null;
  after?: string;
};

// A command's output. A tool call points to it, and it can outlive the turn.
type TerminalRecord = {
  kind: 'terminal';
  id: string;
  command?: string | null;
  folder?: string | null;
  output?: string;
  append?: string;
  // Set once the command has ended.
  exit?: { code: number | null; signal: string | null } | null;
};

type PlanRecord = { kind: 'plan'; id: string } & (
  | { entries: { text: string; status: string; priority: string }[] }
  | { text: string }
  | { removed: true }
  | { other: unknown }
);

export type SessionState = 'running' | 'idle' | 'needs-you' | 'unknown';
// In a turn, one that waits for the person's answer included.
export const isAtWork = (state: string | null | undefined): boolean => state === 'running' || state === 'needs-you';
export type StateRecord = {
  kind: 'state';
  state: SessionState;
  // Why it went idle: ACP's words (end_turn, cancelled, error and so on), or `agent-ended`, ours.
  stopped?: string;
  error?: string;
  tokens?: TokenCount;
  // The work that goes on after the turn. Left out when the agent did not say.
  background?: { type: string; id: string }[];
};
export type TokenCount = {
  total: number;
  input: number;
  output: number;
  thinking?: number;
  cacheRead?: number;
  cacheWrite?: number;
};

// Asked once, then once more with the answer under the same id.
type QuestionRecord = { kind: 'question'; id: string } & (
  | {
      asks: 'permission';
      // Empty when the agent named the call and no more: show the title of `toolCall`.
      title: string;
      description?: string;
      toolCall?: string;
      command?: string;
      // Where the command would run.
      folder?: string;
      // `effect` is allow_once, allow_always, reject_once, reject_always, or a word of the agent's own.
      choices: { id: string; name: string; effect: string }[];
    }
  // `form` is a JSON schema of the values wanted.
  | { asks: 'form'; title: string; form: Record<string, unknown> }
  // `agent`: it no longer needs one, or it ended.
  | { answer: QuestionAnswer; by: 'person' | 'app' | 'agent' }
);
export type Question = Extract<QuestionRecord, { asks: string }>;
// `declined` is for a form. A no to a permission is a choice that rejects; `cancelled` can stop the turn.
export type QuestionAnswer =
  | { choice: string }
  | { values: Record<string, unknown> }
  | { none: 'declined' | 'cancelled' };

// A message of the person's that waits for the turn to end, as the agent takes none during it. Ours, not
// the agent's. `isGone`: it was sent, or taken back.
type HeldRecord = { kind: 'held'; id: string } & ({ content: Content[] } | { isGone: true });

// A subagent. Its own records come with its id as their session.
export type ChildRecord = {
  kind: 'child';
  id: string;
  title?: string | null;
  description?: string | null;
  state?: SessionState | null;
  // Of that state, as a StateRecord has them: a new `state` replaces both.
  stopped?: string;
  error?: string;
  // Whether the person can stop it on its own. A new child cannot be until it says so.
  cancel?: boolean;
};

type UsageRecord = {
  kind: 'usage';
  used?: number | null;
  size?: number | null;
  cost?: { amount: number; currency: string } | null;
};

// An account's limits. Each record replaces the whole list.
type QuotaRecord = { kind: 'quota'; limits: AccountLimit[] };
export type AccountLimit = {
  id: string;
  label?: string;
  description?: string;
  // The page where the person sees or changes the limits.
  url?: string;
  // available, exhausted, unavailable, or a word of the agent's own.
  state?: string;
  meters: QuotaMeter[];
};
// An agent sends what it knows: a balance has `remaining` and no `usedPercent`.
type QuotaMeter = {
  id: string;
  label?: string;
  usedPercent?: number;
  used?: number;
  limit?: number;
  remaining?: number;
  // Of the three above: a currency such as USD, or a word such as requests.
  unit?: string;
  // How long the limit counts, as an ISO 8601 duration such as PT5H.
  window?: string;
  resetsAt?: string;
  status?: string;
};

// `by`: the app found it and not the agent, so the person is told outside the session too.
export type NoticeRecord = { kind: 'notice'; severity: string; title: string; description?: string; by?: 'app' };

// A place the session can be forked from or taken back to.
type CursorRecord = { kind: 'cursor'; id: string } & (
  // `position`: `before` or `after` the thing it is at. A new cursor can do neither until it says so.
  | { at?: { type: string; id: string; position: string }; fork?: boolean; rewind?: boolean }
  // The session was taken back to it: what came after is no longer part of the conversation.
  | { rewound: true }
);

// What is true of the session now. Only the latest counts, so it is no part of the conversation.
type DetailsRecord = {
  kind: 'details';
  title?: string | null;
  options?: SessionOption[];
  commands?: { name: string; description: string; type: string }[];
};
export type SessionOption = { id: string; name: string; description?: string; category?: string } & (
  | { type: 'choice'; value: string; choices: { value: string; name: string; description?: string }[] }
  | { type: 'switch'; value: boolean }
  | { type: 'other'; option: unknown }
);

export type ChoiceOption = Extract<SessionOption, { type: 'choice' }>;

// The two settings the app picks itself, whatever the agent calls them, and ACP's categories for them.
export type SessionSetting = 'model' | 'effort';
export const SETTING_CATEGORIES: Record<SessionSetting, string> = { model: 'model', effort: 'thought_level' };

export function settingOf(options: SessionOption[], setting: SessionSetting): ChoiceOption | undefined {
  return options.find((option): option is ChoiceOption => option.type === 'choice' && option.category === SETTING_CATEGORIES[setting]);
}

type HistoryEndRecord = { kind: 'history-end' };

// What this app has no kind for, whole. A screen that does not know the name skips it.
type ExtraRecord = { kind: 'extra'; name: string; data: unknown };

// What the agent declared it can do. The app asks this before it offers something, never the agent's name.
export type AgentAbilities = {
  resume: boolean;
  // A resume repeats the conversation the agent kept.
  replay: boolean;
  // Without it, the connection holds a message until the turn ends.
  messageDuringTurn: boolean;
  close: boolean;
  images: boolean;
  instructions: boolean;
  fork: boolean;
  quota: boolean;
  // It says whether the person is signed in.
  signInState: boolean;
};

const ENDED = ['completed', 'failed', 'cancelled'];

export function isToolCallRunning(status: string | null | undefined, session: SessionState): boolean {
  return session === 'running' && status !== 'paused' && !ENDED.includes(status ?? 'pending');
}
