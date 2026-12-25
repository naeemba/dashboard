import { expect, it } from 'vitest';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, makeWorld, ran } from './sandbox-fixture';

useGitTestEnvironment();

describeInSandbox('what a script printed in the sandbox', () => {
  it('is in the order it was printed, errors among the rest', async () => {
    const world = makeWorld();
    const { output } = await ran(world, world.request('worker'), 'for turn in $(seq 200); do echo "error $turn" >&2; echo "output $turn"; done');
    expect(output).toBe(Array.from({ length: 200 }, (_, index) => `error ${index + 1}\noutput ${index + 1}\n`).join(''));
  });
});
