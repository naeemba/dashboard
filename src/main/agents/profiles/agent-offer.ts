import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { settingOf, type ChoiceOption, type SessionOption } from '../../../shared/agents/agent-record';
import type { Refused } from '../../../shared/app/bridge';
import { failureText } from '../../../shared/errors/failure';
import { connectAgent } from '../acp/agent-connection';
import { AgentRefusal, SIGN_IN_NEEDED } from '../acp/message-line';

// What an agent says it has, asked before a start: whether the person is signed in, its models, its
// efforts and its account's limits. It opens a session in an empty folder, with no message
// (agents-decision-8). The runner starts and stops it, in the sandbox (agents-decision-14).

// Null: the agent has no such choice.
export type AgentOffer = {
  models: string[] | null;
  // For the model asked about.
  efforts: string[] | null;
  // The limit of its account that is used up, by its name, or null.
  usedUp: string | null;
  // The agent itself says the person is signed in. Not every one does.
  signedIn?: true;
  // Why the sandbox does not hold it on this machine; left out where it does.
  unprotected?: string;
};

// `signedOut` tells the refusal the person can answer with a sign-in from every other.
export type OfferAnswer = AgentOffer | (Refused & { signedOut?: true });

export type OfferQuestion = {
  // The agent's, for a refusal.
  name: string;
  // The one its efforts are asked for. Null for its own choice.
  model: string | null;
  options: Record<string, string | boolean>;
  meta: Record<string, unknown>;
};

const PATIENCE_MS = 30_000;

const valuesOf = (choice: ChoiceOption | undefined): string[] | null => choice?.choices.map(({ value }) => value) ?? null;
const notSignedIn = (name: string): OfferAnswer => ({ refused: `${name} is not signed in`, signedOut: true });

async function ask(child: ChildProcessWithoutNullStreams, { name, model, options: wantedOptions, meta }: OfferQuestion, folder: string): Promise<OfferAnswer> {
  let options: SessionOption[] = [];
  const agent = await connectAgent(child, {
    app: { name: 'dashboard', version: '3' },
    listen: ({ record }) => { if (record.kind === 'details' && record.options !== undefined) ({ options } = record); },
  });
  const signedIn = await agent.signedIn();
  if (signedIn === false) return notSignedIn(name);
  const open = (wanted: string | null): Promise<string> => agent.open({ folder, options: wantedOptions, model: wanted, meta });
  const first = await open(null);
  const models = settingOf(options, 'model');
  // The efforts are those of the model the session is on.
  if (models !== undefined && model !== null && model !== models.value && valuesOf(models)?.includes(model)) {
    await agent.close(first);
    await open(model);
  }
  const efforts = settingOf(options, 'effort');
  // ponytail: a limit of one model alone counts for every model, as nothing in the protocol says which
  // it is about. The second choice then comes in early; read it by model once the protocol tells.
  const usedUp = (await agent.limits()).find(({ state }) => state === 'exhausted');
  return { models: valuesOf(models), efforts: valuesOf(efforts), usedUp: usedUp === undefined ? null : usedUp.label ?? usedUp.id, ...(signedIn === true && { signedIn }) };
}

export async function agentOffer(child: ChildProcessWithoutNullStreams, question: OfferQuestion, folder: string, patienceMs = PATIENCE_MS): Promise<OfferAnswer> {
  const { name } = question;
  let timer: NodeJS.Timeout | undefined;
  const tooLate = new Promise<Refused>((resolve) => {
    timer = setTimeout(() => resolve({ refused: `${name} did not say what it has in ${patienceMs / 1000} s` }), patienceMs);
  });
  try {
    return await Promise.race([ask(child, question, folder), tooLate]);
  } catch (error: unknown) {
    if (error instanceof AgentRefusal && error.code === SIGN_IN_NEEDED) return notSignedIn(name);
    return { refused: `${name} cannot start: ${failureText(error)}` };
  } finally {
    clearTimeout(timer);
  }
}
