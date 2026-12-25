import type { FeatureChoices, FeatureSwitches } from '../../shared/features/feature-switches';
import { featureSwitches, setFeatureSwitches } from '../../shared/features/is-feature-on';
import { showMode, type Page } from './page';

// The window's switches after a change to the settings, and every page off a view that went with them:
// showMode puts the terminals in its place. The manager's foot line comes and goes with its own. `sent` is what each project says over the person's settings,
// left out when only the person's changed. Answers whether the page in front was on such a view.
export function switchFeatures(person: FeatureChoices, sent: FeatureSwitches['projects'] | undefined, pages: readonly Page[], inFront: Page): boolean {
  setFeatureSwitches({ person, projects: sent ?? featureSwitches().projects });
  const { mode } = inFront;
  for (const page of pages) {
    showMode(page, page.mode);
    page.markets?.follow();
  }
  return inFront.mode !== mode;
}
