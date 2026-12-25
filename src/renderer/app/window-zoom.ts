import { failureText } from '../../shared/errors/failure';
import { nextZoom, type ZoomDirection } from '../../shared/app/zoom';
import type { Settings } from '../../shared/settings/settings';

export type WindowZoomPorts = {
  settings(): Settings;
  // Taken at once and saved: null once saved, else the refusal.
  keepSettings(next: Settings): Promise<string | null>;
  onNotice(owner: string, message: string): void;
  onError(owner: string, message: string): void;
};

// The window zoom keys: a step of zoom.ts's, kept in the settings file (keys-decision-5) and said on
// the status bar.
export function zoomWindow(direction: ZoomDirection, ports: WindowZoomPorts): void {
  const settings = ports.settings();
  const zoom = nextZoom(settings.zoom, direction);
  const said = `Zoom ${Math.round(zoom * 100)}%`;
  // At an end, or a key held down: nothing to write or refit.
  if (zoom === settings.zoom) return ports.onNotice('zoom', said);
  ports.keepSettings({ ...settings, zoom }).then(
    (refused) => (refused === null ? ports.onNotice('zoom', said) : ports.onError('zoom', refused)),
    (error: unknown) => ports.onError('zoom', `Could not save the zoom: ${failureText(error)}`),
  );
}
