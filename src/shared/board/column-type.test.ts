import { describe, expect, it } from 'vitest';
import { columnMeaning, textToAgree, typeFromName } from './column-type';

describe('typeFromName', () => {
  it('knows the columns boards had before types, and takes any other as in progress', () => {
    expect(['Backlog', 'Todo', 'Ship', 'Doing', 'Review', 'Done', 'Cancelled', ' DONE '].map(typeFromName)).toEqual([
      'not started', 'not started', 'in progress', 'in progress', 'in progress', 'finished', 'cancelled', 'finished',
    ]);
  });
});

describe('columnMeaning', () => {
  it('takes the type from the settings over the name, and from the name with no settings', () => {
    expect(columnMeaning('Done', { type: 'in progress' })).toEqual({ type: 'in progress', settings: { type: 'in progress' } });
    expect(columnMeaning('Done')).toEqual({ type: 'finished' });
  });

  it.each([
    ['a type there is none of', { type: 'finshed' }, 'columns.Done.type must be one of "not started", "in progress", "finished", "cancelled", not "finshed"'],
    ['no type', {}, 'columns.Done.type must be one of "not started", "in progress", "finished", "cancelled", and is missing'],
    ['settings that are no object', 'finished', 'columns.Done must be an object, like { "type": "finished" }'],
  ])('says where the mistake is for %s, going by the name and keeping what was written', (_mistake, settings, said) => {
    expect(columnMeaning('Done', settings)).toEqual({
      type: 'finished', settings, problem: `.dashboard/board/column-settings.json: ${said}`,
    });
  });

  it('reads the instruction and where a pass and a fail go, and says which of them is no text', () => {
    const settings = { type: 'in progress', instruction: ' /qa ', pass: 'Review', fail: 'Doing' };
    expect(columnMeaning('QA', settings)).toEqual({ type: 'in progress', settings, instruction: '/qa', pass: 'Review', fail: 'Doing' });
    expect(columnMeaning('QA', { ...settings, pass: 3 })).toMatchObject({
      instruction: '/qa', problem: '.dashboard/board/column-settings.json: columns.QA.pass must be text',
    });
  });

  it('reads where the card sits, and the agent and its model, and takes no model without its agent', () => {
    const settings = { type: 'in progress', instruction: '/qa', working: 'Doing', agent: 'opencode', model: ' big/one ' };
    expect(columnMeaning('QA', settings)).toEqual({ type: 'in progress', settings, instruction: '/qa', working: 'Doing', agent: 'opencode', model: 'big/one' });
    expect(columnMeaning('QA', { ...settings, agent: undefined })).toMatchObject({
      problem: '.dashboard/board/column-settings.json: columns.QA.model needs the agent it is a model of, in "agent"',
    });
  });

  it('reads the pull request settings that are on, and says which is neither true nor false', () => {
    const settings = { type: 'in progress', pullRequestOpened: true, pullRequestMerged: false };
    expect(columnMeaning('QA', settings)).toEqual({ type: 'in progress', settings, pullRequestOpened: true });
    expect(columnMeaning('QA', { ...settings, pullRequestMerged: 'yes' })).toMatchObject({
      problem: '.dashboard/board/column-settings.json: columns.QA.pullRequestMerged must be true or false',
    });
  });

  it('names a field it does not know, and still takes the type beside it', () => {
    expect(columnMeaning('Shipped', { type: 'finished', colour: 'red' })).toMatchObject({
      type: 'finished', problem: '.dashboard/board/column-settings.json: columns.Shipped.colour is not a setting of a column',
    });
  });
});

describe('textToAgree', () => {
  it('names the agent and model beside the instruction, and is the instruction alone with none', () => {
    expect(textToAgree({ instruction: '/qa' })).toBe('/qa');
    expect(textToAgree({ instruction: '/qa', agent: 'opencode' })).toBe('/qa\n\nRun by the agent opencode.');
    expect(textToAgree({ instruction: '/qa', agent: 'opencode', model: 'big/one' })).toContain('opencode, on its model big/one.');
  });
});
