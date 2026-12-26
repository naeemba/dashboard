import { NO_NOTICES, askingTop, noticeText, noticeTop, stepNotices, type Notice, type NoticeState, type Standing } from './needs-notice';

// The notice at the right end of the title row naming a pane that needs you, and the short
// sound when one starts to. needs-notice.ts decides both; this draws the answer and plays it.
//
// In the title row rather than floating over the app, so the browser's web page, a native view that
// a floating layer takes off the screen (browser-rule-1), stays where it is while the notice shows.

export type NeedsNoticePorts = {
  soundOn(): boolean;
  // Lands on the pane the notice names: the notification click's door.
  goTo(paneId: string): void;
  // Asks every redraw's standing needs again, without rebuilding anything else.
  redraw(): void;
};

export type NeedsNotice = {
  element: HTMLElement;
  // Every redraw hands over what stands now, across the open projects.
  render(standing: readonly Standing[]): void;
  // The jump key: lands on the pane named when it is asking, false otherwise. A finished worker's
  // report is main's to read first, so the key goes on walking the manager's list past one.
  goToAsking(): boolean;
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

  function goTo(top: Notice | undefined): boolean {
    if (top === undefined) return false;
    ports.goTo(top.paneId);
    return true;
  }
  element.addEventListener('mousedown', (event) => event.preventDefault());
  element.addEventListener('click', () => goTo(noticeTop(state)));
  // Coming back to the window is looking at main's screen: a question on it leaves the notice now, not
  // at the next timed redraw.
  window.addEventListener('focus', ports.redraw);

  return {
    element,
    render(standing) {
      const step = stepNotices(state, standing);
      state = step.state;
      if (step.chime && ports.soundOn()) {
        // A sound that cannot play is no reason to leave the rest of the redraw undone.
        try { chime(); } catch { /* no audio device */ }
      }
      const text = noticeText(state);
      element.hidden = text === null;
      element.textContent = text ?? '';
      element.title = text ?? '';
      element.classList.toggle('finished', noticeTop(state)?.need === 'done');
    },
    goToAsking: () => goTo(askingTop(state)),
  };
}

// Two short rising tones, made rather than loaded: no sound file to ship, and nothing to fetch.
let audio: AudioContext | null = null;
export function chime(): void {
  audio ??= new AudioContext();
  // Sleep or a device change can leave it suspended, and every later chime silent.
  if (audio.state !== 'running') void audio.resume();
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
