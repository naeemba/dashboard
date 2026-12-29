// The model's side of the Messages API, scripted, so a demo's Claude sessions work without a sign-in or a call
// to anyone: a prompt holding "work" gets a paragraph and a file read, again and again until it is stopped, any
// other a short answer. Listens on this machine only.
// usage: node stand-in-model.mjs <port>
/* global process, console, setTimeout */
import { createServer } from 'node:http';

const SENTENCE = 'Reading the next file to see **how the rows are built**, then `render()` and what calls it. ';
const PARAGRAPH = `${SENTENCE.repeat(4)}\n\n- one row a card\n- the column last\n\n`;
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const usage = { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: 90000, cache_creation_input_tokens: 400 };
let sent = 0;

const textOf = (message) => (typeof message.content === 'string' ? message.content : (message.content ?? []).map((block) => block.text ?? '').join(' '));

createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const asked = body === '' ? {} : JSON.parse(body);
  if (request.url.includes('count_tokens')) return response.end(JSON.stringify({ input_tokens: 1200 }));
  if (!request.url.includes('/v1/messages')) { response.statusCode = 404; return response.end('{}'); }
  const id = `msg_${++sent}`;
  // Claude's Read(file_path) or OpenCode's read(filePath).
  const read = (asked.tools ?? []).find((tool) => tool.name.toLowerCase() === 'read');
  const file = Object.keys(read?.input_schema?.properties ?? {}).find((name) => /^file_?path$/i.test(name)) ?? 'file_path';
  const works = read !== undefined && (asked.messages ?? []).some((message) => message.role === 'user' && /\bwork on\b/.test(textOf(message)));
  const message = { id, type: 'message', role: 'assistant', model: asked.model, content: [], stop_reason: null, stop_sequence: null, usage };
  if (!asked.stream) return response.end(JSON.stringify({ ...message, content: [{ type: 'text', text: 'Done.' }], stop_reason: 'end_turn' }));
  response.writeHead(200, { 'content-type': 'text/event-stream' });
  const send = (type, fields) => response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...fields })}\n\n`);
  send('message_start', { message });
  send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  const text = works ? PARAGRAPH : 'Done.';
  for (let at = 0; at < text.length && !response.destroyed; at += 12) {
    send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: text.slice(at, at + 12) } });
    if (works) await wait(40);
  }
  send('content_block_stop', { index: 0 });
  if (works) {
    const folder = /[Ww]orking directory: (\S+)/.exec(body)?.[1]?.replace(/\\n.*/, '') ?? '.';
    send('content_block_start', { index: 1, content_block: { type: 'tool_use', id: `toolu_${sent}`, name: read.name, input: {} } });
    send('content_block_delta', { index: 1, delta: { type: 'input_json_delta', partial_json: JSON.stringify({ [file]: `${folder}/README.md`, offset: (sent * 20) % 200 + 1, limit: 20 }) } });
    send('content_block_stop', { index: 1 });
  }
  send('message_delta', { delta: { stop_reason: works ? 'tool_use' : 'end_turn', stop_sequence: null }, usage });
  send('message_stop', {});
  response.end();
}).listen(Number(process.argv[2]), '127.0.0.1', () => console.log('listening'));
