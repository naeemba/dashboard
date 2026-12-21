import { NO_NOTICES, noticeText, stepNotices, type NoticeState, type Standing } from '../../shared/panes/needs-notice';

// The notice at the right end of the title row naming the newest pane that needs you, and the short
// sound when one starts to. needs-notice.ts decides both; this draws the answer and plays it.
//
// In the title row rather than floating over the app, so the browser's web page, a native view that
// a floating layer takes off the screen (browser-rule-1), stays where it is while the notice shows.

export type NeedsNoticePorts = {
  soundOn(): boolean;
  // Lands on the pane the notice names: the notification click's door.
  goTo(paneId: string): void;
};

export type NeedsNotice = {
  element: HTMLElement;
  // Every redraw hands over what stands now, across the open projects.
  render(standing: readonly Standing[]): void;
  // The go key: lands on the pane named, false when no notice is up.
  goTo(): boolean;
};

export function createNeedsNotice(ports: NeedsNoticePorts): NeedsNotice {
  const element = document.createElement('button');
  element.className = 'needs-notice';
  element.type = 'button';
  // A click lands on the pane, never on the button: the keyboard goes where you were sent.
  element.tabIndex = -1;
  // A project or pane named in Persian reads from its own side.
  element.dir = 'auto';
  element.hidden = true;
  let state: NoticeState = NO_NOTICES;

  function goTo(): boolean {
    const top = state.shown.at(-1);
    if (top === undefined) return false;
    ports.goTo(top.paneId);
    return true;
  }
  element.addEventListener('mousedown', (event) => event.preventDefault());
  element.addEventListener('click', goTo);

  return {
    element,
    render(standing) {
      const step = stepNotices(state, standing);
      state = step.state;
      if (step.fresh && ports.soundOn()) chime();
      const text = noticeText(state);
      element.hidden = text === null;
      element.textContent = text ?? '';
      element.title = text ?? '';
      element.classList.toggle('finished', state.shown.at(-1)?.need === 'done');
    },
    goTo,
  };
}

// Two short rising tones, made rather than loaded: no sound file to ship, and nothing to fetch.
let audio: AudioContext | null = null;
function chime(): void {
  audio ??= new AudioContext();
  const start = audio.currentTime;
  [660, 990].forEach((frequency, index) => {
    if (audio === null) return;
    const at = start + index * 0.09;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.frequency.value = frequency;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(0.12, at + 0.01);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    tone.connect(level).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.18);
  });
}
