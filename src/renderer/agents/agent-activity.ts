import { workingLine } from '../../shared/chat/chat-status';
import { turnTokens, type Transcript } from '../../shared/chat/chat-transcript';

// The line over the box of an agent's screen: the turn that runs, else that the agent starts, else why none
// is there. Null for nothing to say.

export type Activity = {
  transcript: Transcript;
  // A turn runs and waits for nobody.
  isWorking: boolean;
  isOpening: boolean;
  // The session's agent runs. What is said to one that does not starts it, and only then is it answered.
  isUp: boolean;
  // Things said to the agent that main has not answered yet, and how many of them are messages.
  telling: number;
  sending: number;
  refused: string | null;
};

export function activityLine({ transcript, isWorking, isOpening, isUp, telling, sending, refused }: Activity, now: number): { text: string; isBusy: boolean } | null {
  if (isWorking && transcript.started !== null) {
    return { text: workingLine(Math.floor((now - transcript.started) / 1000), turnTokens(transcript), transcript.thinking), isBusy: true };
  }
  if (isOpening || (telling > 0 && !isUp)) return { text: `Starting the agent…${sending > 0 ? ' Your message goes to it then.' : ''}`, isBusy: true };
  return refused === null ? null : { text: refused, isBusy: false };
}
