import { describe, expect, it } from 'vitest';
import { EMPTY_TRANSCRIPT } from '../../shared/chat/chat-transcript';
import { activityLine, type Activity } from './agent-activity';

const line = (activity: Partial<Activity>) =>
  activityLine({ transcript: EMPTY_TRANSCRIPT, isWorking: false, isOpening: false, isUp: true, telling: 0, sending: 0, refused: null, ...activity }, 5000);

describe('the line over the box', () => {
  it('is the turn that runs, whatever else there is to say', () => {
    expect(line({ isWorking: true, transcript: { ...EMPTY_TRANSCRIPT, started: 1000 }, telling: 1, isUp: false, refused: 'No' })).toMatchObject({ text: expect.stringContaining('4s'), isBusy: true });
  });

  it('says that the agent starts, with its pane or for what was said to it', () => {
    expect(line({ isOpening: true })).toEqual({ text: 'Starting the agent…', isBusy: true });
    expect(line({ isOpening: true, telling: 1, sending: 1 })?.text).toBe('Starting the agent… Your message goes to it then.');
    expect(line({ isUp: false, telling: 1, sending: 1, refused: 'No' })?.text).toBe('Starting the agent… Your message goes to it then.');
    expect(line({ isUp: false, telling: 1 })?.text).toBe('Starting the agent…');
    // One that runs has it at once.
    expect(line({ telling: 1, sending: 1 })).toBeNull();
  });

  it('is why no agent is there, or nothing', () => {
    expect(line({ isUp: false, refused: 'Not installed' })).toEqual({ text: 'Not installed', isBusy: false });
    expect(line({ isUp: false })).toBeNull();
  });
});
