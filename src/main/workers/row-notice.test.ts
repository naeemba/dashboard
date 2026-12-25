import { describe, expect, it } from 'vitest';
import { tellWithRow, type RowNoticePorts } from './row-notice';
import type { OpenPullRequest } from '../board/merge-request';
import { nextTurn } from '../../shared/testing/until';

const card = { id: '443e305a-652e', title: 'Status', column: 'Review', branch: 'status-branch' };
const open: OpenPullRequest = { branch: 'status-branch', pull: { number: 5, state: 'OPEN', title: 't', url: '', statusCheckRollup: [] } };

function fake(answer: () => Promise<readonly OpenPullRequest[]>) {
  const told: string[] = [];
  const drafted: string[] = [];
  const withdrawn: string[] = [];
  let asked = 0;
  const ports: RowNoticePorts = {
    draft: (text) => { drafted.push(text); return `draft${drafted.length}`; },
    tell: (draft, text) => { told.push(text); return `${draft} told`; },
    withdraw: (messageId) => withdrawn.push(messageId),
    openPullRequests: () => { asked += 1; return answer(); },
  };
  return { ports, drafted, told, withdrawn, asked: () => asked };
}

describe('tellWithRow', () => {
  it('tells a pane with no card at once, without asking the forge', () => {
    const { ports, told, withdrawn, asked } = fake(() => Promise.resolve([]));
    const takeBack = tellWithRow(ports, { head: '1:2\tW2\tdone', directory: '/w' }, (row) => `stopped ${row}`);
    expect(told).toEqual(['stopped 1:2\tW2\tdone\t/w']);
    expect(asked()).toBe(0);
    takeBack();
    expect(withdrawn).toEqual(['draft1 told']);
  });

  it('tells a card\'s pane once the forge answers, with its pull request\'s number and state', async () => {
    const { ports, told, withdrawn } = fake(() => Promise.resolve([open]));
    const takeBack = tellWithRow(ports, { head: '1:2\tW2\tdone', directory: '/w', card }, (row) => row);
    expect(told).toEqual([]);
    await nextTurn();
    expect(told).toEqual(['1:2\tW2\tdone\t/w\t443e305a Review "Status"\tstatus-branch\t#5 open']);
    takeBack();
    expect(withdrawn).toEqual(['draft1 told']);
  });

  it('writes the notice down before the forge is asked, and takes one written already', () => {
    const { ports, drafted } = fake(() => new Promise(() => undefined));
    tellWithRow(ports, { head: '1:2\tW2\tdone', directory: '/w', card }, (row) => row);
    expect(drafted).toEqual([expect.stringContaining('1:2\tW2\tdone\t/w\t443e305a Review')]);
    tellWithRow(ports, { head: '1:3\tW3\tdone', directory: '/w', card }, (row) => row, 'written before');
    expect(drafted).toHaveLength(1);
  });

  it('says the pull request is unknown when the forge cannot answer', async () => {
    const { ports, told } = fake(() => Promise.reject(new Error('gh: 502')));
    tellWithRow(ports, { head: '1:2\tW2\tdone', directory: '/w', card }, (row) => row);
    await nextTurn();
    expect(told[0]).toContain('\tpr unknown');
  });

  it('never tells a notice taken back before the forge answered', async () => {
    const { ports, told, withdrawn } = fake(() => Promise.resolve([open]));
    tellWithRow(ports, { head: '1:2\tW2\tdone', directory: '/w', card }, (row) => row)();
    await nextTurn();
    expect(told).toEqual([]);
    expect(withdrawn).toEqual(['draft1']);
  });
});
