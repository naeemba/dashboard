import type { Refused } from '../../shared/app/bridge';
import { isRecord } from '../../shared/app/is-record';
import type { AgentOffer } from '../agents/profiles/agent-offer';
import type { AskAgent } from '../agents/profiles/machine-choice';
import { RECIPES } from '../agents/recipes/recipes';
import { parsedJson } from '../app/parsed-json';
import { answered, refused, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { askNeverStarting } from '../workers/session-socket';

// `dashboard profile` has the app ask an agent what it has, over the session socket: the app's runner knows
// whether this machine has a sandbox, and the command does not (agents-decision-14). An agent in a sandbox has no
// right to this one (agent-rights.ts).

const OFFER_REQUEST = 'agent-offer';

export function offerRequests(ask: AskAgent, otherwise: (request: SessionRequest) => Promise<SessionReply>): (request: SessionRequest) => Promise<SessionReply> {
  return async (request) => {
    const [word, id, json] = request.args;
    if (word !== OFFER_REQUEST) return otherwise(request);
    const recipe = RECIPES.find((each) => each.id === id);
    const read = parsedJson(json);
    if (recipe === undefined || !isRecord(read) || !isRecord(read.sandbox) || (read.model !== null && typeof read.model !== 'string')) return refused('the question about an agent was not one the app could read');
    return answered(JSON.stringify(await ask(recipe, read.model, read.sandbox)));
  };
}

export const askAppFor: AskAgent = async (recipe, model, sandbox) => {
  const { ok, output } = await askNeverStarting([OFFER_REQUEST, recipe.id, JSON.stringify({ model, sandbox })], process.cwd());
  if (!ok) return { refused: `${recipe.name} was not asked what it has, which the app does: ${output}` };
  const offer = parsedJson(output);
  return isRecord(offer) ? offer as AgentOffer | Refused : { refused: `${recipe.name} was asked what it has, and the app's answer does not read` };
};
