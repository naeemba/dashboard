import './welcome.css';
import { openOverlay } from '../app/overlay';
import { failureText } from '../../shared/errors/failure';
import { caselessKey, isModified } from '../keys/shortcuts';
import { baseButton } from '../parts/button';
import { part } from '../parts/part';
import { agentStep, filterBox } from './agent-step';
import { firstStep, readyStep } from './end-steps';
import { freedomStep } from './freedom-step';
import type { OpenedProject } from './opened-project';
import { projectStep } from './project-step';
import { lookStep, workersStep } from './setting-steps';
import { welcomeCommand, type WelcomeCommand } from './welcome-keys';
import { alertNote, type Step, type StepContext, type WelcomePorts, type WelcomeState } from './welcome-step';

// The welcome screen (docs/welcome): seven steps over the whole window, one at a time.

const STEPS: ((context: StepContext) => Step)[] = [firstStep, agentStep, projectStep, freedomStep, workersStep, lookStep, readyStep];
// The steps that show what main finds on this machine: its agents, and whether the sandbox works.
const LOOKING_STEPS = [agentStep, freedomStep].map((step) => STEPS.indexOf(step));
// How often main is asked what it has found, while one of them is on the screen.
const LOOK_AGAIN_MS = 1000;
// How often with another window in front, where each look can start an agent for nobody.
const LOOK_AWAY_MS = 15_000;

// Answers the project it opened, for the app to land on.
export function openWelcome(ports: WelcomePorts): Promise<OpenedProject | null> {
  return new Promise((resolve) => {
    const state: WelcomeState = {
      step: 0, isInside: false, row: 0, read: null, agent: null, lookedAt: null, model: null, filter: filterBox(() => context.redraw()), isModelMissing: false, copied: null,
      freedom: null, switches: null, repositories: null, picked: null, folder: null, opened: null, fonts: [], refusal: '',
    };
    let step: Step;
    let drawn = '';
    // A step that is still being kept: a second Enter would keep the next one unseen.
    let isKeeping = false;
    let isClosed = false;
    const { dialog, remove } = openOverlay('welcome', () => undefined, { size: 'full' });
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Welcome to Dashboard');

    function close(): void {
      isClosed = true;
      clearInterval(timer);
      remove();
      resolve(state.opened);
    }

    function goTo(next: number): void {
      if (next >= STEPS.length || next < 0) return close();
      Object.assign(state, { step: next, lookedAt: null });
      atTop();
      draw();
      if (LOOKING_STEPS.includes(next)) void look();
    }

    function atTop(): void {
      Object.assign(state, { isInside: false, row: 0, isModelMissing: false, refusal: '' });
      state.filter.value = '';
    }

    const canGoBack = (): boolean => state.step > 0 || ports.isAgain;
    function back(): void {
      if (state.isInside) {
        atTop();
        draw();
      } else if (canGoBack()) goTo(state.step - 1);
    }

    async function goOn(): Promise<void> {
      if (isKeeping) return;
      isKeeping = true;
      state.refusal = '';
      try {
        await (step.go ?? context.goOn)();
      } catch (error: unknown) {
        refuse(failureText(error));
      } finally {
        isKeeping = false;
      }
    }

    function refuse(reason: string): void {
      state.refusal = reason;
      draw();
    }

    // Main's answer is drawn only when it says something new: a redraw each second would take the keyboard off a
    // button the person walked to, and a word being composed out of the box.
    async function look(): Promise<void> {
      const read = await ports.bridge.readWelcome().catch(() => null);
      if (read === null || isClosed || JSON.stringify(read) === JSON.stringify(state.read)) return;
      state.read = read;
      if (state.step !== 0) draw();
    }

    const context: StepContext = {
      ports, state, redraw: () => { if (!isClosed) draw(); },
      goOn: () => goTo(state.step + 1),
      goInside() {
        Object.assign(state, { isInside: true, row: 0 });
        draw();
      },
      async keepProfile(change) {
        const kept = await ports.bridge.saveProfile(change);
        if ('refused' in kept) return refuse(kept.refused);
        state.read = await ports.bridge.readWelcome();
        goTo(state.step + 1);
      },
      keepSettings(next) {
        void ports.keepSettings(next).then((refusal) => { if (refusal !== null) refuse(refusal); });
      },
    };

    function draw(): void {
      if (isClosed) return;
      step = STEPS[state.step](context);
      if (step.at !== undefined) state.row = step.at;
      const now = `${state.step} ${String(state.isInside)}`;
      const isArriving = now !== drawn;
      const scrolled = isArriving ? 0 : dialog.querySelector('.welcome-body')?.scrollTop ?? 0;
      const held = isArriving ? undefined : (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-button]')?.dataset.button;
      const caret = step.box?.selectionStart ?? null;
      drawn = now;
      dialog.replaceChildren(stage(isArriving));
      const body = dialog.querySelector('.welcome-body');
      if (body !== null) body.scrollTop = scrolled;
      step.rows.forEach(({ element }, index) => {
        element.classList.toggle('current', index === state.row);
        if (index === state.row) element.tabIndex = 0;
        element.addEventListener('click', (event) => clicked(index, event.target as HTMLElement));
      });
      const current = step.rows[state.row]?.element;
      if (step.box !== undefined) {
        step.box.focus();
        step.box.setSelectionRange(caret, caret);
      } else (held === undefined ? current ?? dialog : dialog.querySelector<HTMLElement>(`[data-button="${held}"]`) ?? dialog).focus({ preventScroll: true });
      current?.scrollIntoView({ block: 'nearest' });
    }

    function stage(isArriving: boolean): HTMLElement {
      const count = `${state.step + 1} of ${STEPS.length}`;
      const progress = part('div', 'welcome-progress',
        part('div', 'welcome-dots', ...STEPS.map((_, index) => part('span', index < state.step ? 'past' : index === state.step ? 'now' : ''))), part('span', '', count));
      const isClosing = state.step === 0;
      const hints: [string, string][] = [...step.hints, ['Enter', 'continue'], ...(canGoBack() ? [['Esc', isClosing ? 'close' : 'back'] as [string, string]] : [])];
      const named = (button: HTMLButtonElement, name: string): HTMLButtonElement => {
        button.dataset.button = name;
        return button;
      };
      return part('div', `welcome-stage${isArriving ? ' arriving' : ''}`,
        progress, part('h1', '', step.title), part('p', 'welcome-text', step.text), part('div', 'welcome-body', ...step.body),
        state.refusal === '' ? null : alertNote(state.refusal),
        part('footer', 'welcome-foot',
          part('div', 'welcome-hints', ...hints.map(([key, does]) => part('span', '', part('b', '', key), does))),
          part('div', 'welcome-buttons',
            canGoBack() ? named(baseButton({ text: isClosing ? 'Close' : 'Back', kind: 'bare', onPress: back }), 'back') : null,
            named(baseButton({ text: step.next, kind: 'main', onPress: () => { void goOn(); } }), 'main'))));
    }

    // A click chooses, or turns a switch over, and does not go on (welcome-decision-1).
    function clicked(index: number, target: HTMLElement): void {
      // Its Copy is not about the row, and a redraw would take away the text the person is selecting.
      if (target.closest('.welcome-command') !== null) return;
      state.row = index;
      // A select control opens its own list, and its row has the keyboard then.
      if (target.closest('button') !== null) return;
      const row = step.rows[index];
      if (row.arrive === undefined) {
        draw();
        return press();
      }
      row.arrive();
      draw();
    }

    const press = (): void => step.rows[state.row]?.press?.();

    const DOES: Record<WelcomeCommand, () => void> = {
      next: () => { void goOn(); },
      back,
      up: () => move(-1), down: () => move(1),
      left: () => change(-1), right: () => change(1),
      press,
      copy: () => step.copy?.(),
      none: () => undefined,
    };

    function move(by: -1 | 1): void {
      const { length } = step.rows;
      if (length === 0) return;
      state.row = state.row < 0 ? (by === 1 ? 0 : length - 1) : (state.row + by + length) % length;
      step.rows[state.row].arrive?.();
      draw();
    }

    function change(by: -1 | 1): void {
      const row = step.rows[state.row];
      if (row?.change === undefined) return;
      row.change(by);
      draw();
    }

    dialog.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement;
      const command = welcomeCommand(
        { isModified: isModified(event), key: caselessKey(event.key), isRepeat: event.repeat, isComposing: event.isComposing },
        target.closest('button') !== null ? 'button' : target === step.box ? 'box' : 'row',
      );
      if (command === null) return;
      event.preventDefault();
      DOES[command]();
    });

    let lookedAt = 0;
    const timer = setInterval(() => {
      if (!LOOKING_STEPS.includes(state.step) || (!document.hasFocus() && Date.now() - lookedAt < LOOK_AWAY_MS)) return;
      lookedAt = Date.now();
      void look();
    }, LOOK_AGAIN_MS);
    draw();
    // Both take a moment, and nobody is at their step yet.
    void look();
    void ports.bridge.recentRepositories().catch(() => []).then((repositories) => {
      state.repositories = repositories;
      context.redraw();
    });
  });
}
