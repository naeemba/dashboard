import type { Caller } from './run-outside';

// The questions the app itself asks the person for an agent. A command that waits for one can be stopped by
// the agent's own time limit long before the person is back, so the question stays, and an answer nobody
// waits for any more is kept for the next time the same is asked.

type Asked = { title: string; description: string; command: string };

export type AgentPorts = {
  // In the agent's session, answered by the person alone.
  ask(question: Asked): Promise<boolean>;
  // A message to the agent.
  tell(text: string): void;
};

export function personAsked({ ask, tell }: AgentPorts): (question: Asked, caller: Caller) => Promise<boolean | undefined> {
  const open = new Map<string, { answer: Promise<boolean>; waiting: number }>();
  const given = new Map<string, boolean>();

  function asked(question: Asked, key: string): { answer: Promise<boolean>; waiting: number } {
    const answer = ask(question);
    const one = { answer, waiting: 0 };
    open.set(key, one);
    void answer.then((isYes) => {
      open.delete(key);
      if (one.waiting > 0) return;
      given.set(key, isYes);
      tell(isYes
        ? `The person said yes to this, which you had stopped waiting for: ${question.command}\nRun the same git command again and it goes through.`
        : `The person said no to this, which you had stopped waiting for: ${question.command}`);
    }, () => { open.delete(key); });
    return one;
  }

  return async (question, { gone }) => {
    const key = JSON.stringify(question);
    const before = given.get(key);
    given.delete(key);
    if (before !== undefined) return before;
    const one = open.get(key) ?? asked(question, key);
    one.waiting += 1;
    const left = gone.then((): undefined => { one.waiting -= 1; });
    return Promise.race([one.answer, left]);
  };
}
