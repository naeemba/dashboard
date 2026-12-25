import { describe, expect, it, vi } from 'vitest';
import { ZOOM_STEPS } from '../../shared/app/zoom';
import { defaultSettings } from '../../shared/settings/settings';
import { zoomWindow } from './window-zoom';

const LARGEST = ZOOM_STEPS[ZOOM_STEPS.length - 1];

function setup(zoom: number, saved: () => Promise<string | null> = () => Promise.resolve(null)) {
  const settings = { ...defaultSettings(true), zoom };
  return { settings: () => settings, keepSettings: vi.fn(saved), onNotice: vi.fn(), onError: vi.fn() };
}

describe('zoomWindow', () => {
  it('saves the next step and says it once saved', async () => {
    const ports = setup(1);
    zoomWindow('in', ports);
    expect(ports.keepSettings).toHaveBeenCalledWith({ ...ports.settings(), zoom: 1.1 });
    expect(ports.onNotice).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(ports.onNotice).toHaveBeenCalledWith('zoom', 'Zoom 110%'));
  });

  it('saves nothing at an end, and still says where it is', () => {
    const ports = setup(LARGEST);
    zoomWindow('in', ports);
    expect(ports.keepSettings).not.toHaveBeenCalled();
    expect(ports.onNotice).toHaveBeenCalledWith('zoom', 'Zoom 200%');
  });

  it('says a save that was refused or failed as an error', async () => {
    const refused = setup(1, () => Promise.resolve('The file is broken'));
    zoomWindow('in', refused);
    await vi.waitFor(() => expect(refused.onError).toHaveBeenCalledWith('zoom', 'The file is broken'));
    const failed = setup(1, () => Promise.reject(new Error('disk full')));
    zoomWindow('in', failed);
    await vi.waitFor(() => expect(failed.onError).toHaveBeenCalledWith('zoom', 'Could not save the zoom: disk full'));
    expect([refused.onNotice, failed.onNotice].map((notice) => notice.mock.calls.length)).toEqual([0, 0]);
  });
});
