import type { DashboardBridge } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { pdfOverlay } from '../app/overlay';
import { pdfTileState } from './chat-entries';

// Main reads the file each time, so a PDF written since the tile was drawn opens as it is now. One
// it will not hand over says why on the tile, which stays, until a later click opens it.
export function openTilePdf(bridge: DashboardBridge, slot: number, tile: HTMLElement, onError: (message: string) => void): void {
  bridge.readPdf(slot, tile.dataset.path ?? '').then((answer) => {
    pdfTileState(tile, 'refused' in answer ? answer.refused : null);
    if (!('refused' in answer)) pdfOverlay(answer.data);
  }, (error: unknown) => onError(`PDF not opened: ${failureText(error)}`));
}
