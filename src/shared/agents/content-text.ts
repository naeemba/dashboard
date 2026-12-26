import { isRecord } from '../app/is-record';
import type { Content } from './agent-record';

function otherText(content: unknown): string {
  const { type, uri, name, resource } = isRecord(content) ? content : {};
  const place = uri ?? (isRecord(resource) ? resource.uri : undefined);
  return typeof place === 'string' ? `[${typeof name === 'string' ? name : place}](${place})` : `[${String(type)}]`;
}

// The words of a piece an agent or a person said, a link as markdown. An image has none.
export const textIn = (content: Content): string => (content.type === 'text' ? content.text : content.type === 'other' ? otherText(content.content) : '');

export const jsonText = (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value, null, 2));
