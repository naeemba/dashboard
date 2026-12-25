import { GUIDE_READER_VARIABLE, readerOf, type GuideReader } from './guide-reader';
import { GUIDES_VARIABLE, guideList, guidesHere, guideText, isGuideTopic } from './guides';

export const GUIDE_USAGE = `guide — how to use one part of the app, for an agent

  guide             the guides this session has
  guide <topic>     one of them`;

type GuideAnswer = { ok: boolean; text: string };

// `given` is what the session's start named in GUIDES_VARIABLE, `project` the folder of the project it is in.
export function guideAnswer(words: readonly string[], given: string | undefined, reader: GuideReader, project: string | null): GuideAnswer {
  const here = guidesHere(given, project);
  const list = `The guides here:\n\n${guideList(here)}`;
  if (words.length === 0) return { ok: true, text: `${GUIDE_USAGE}\n\n${list}` };
  if (words.length > 1) return { ok: false, text: GUIDE_USAGE };
  const [topic] = words;
  if (!isGuideTopic(topic)) return { ok: false, text: `There is no guide "${topic}". ${list}` };
  if (!here.includes(topic)) return { ok: false, text: `The guide "${topic}" is about something this session does not have. ${list}` };
  return { ok: true, text: guideText(topic, reader).trimEnd() };
}

export function runGuideProgram(words: readonly string[], project: string | null): number {
  const { ok, text } = guideAnswer(words, process.env[GUIDES_VARIABLE], readerOf(process.env[GUIDE_READER_VARIABLE]), project);
  (ok ? process.stdout : process.stderr).write(`${text}\n`);
  return ok ? 0 : 1;
}
