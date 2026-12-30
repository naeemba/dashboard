import { runHere } from './run-file';
import type { HelperReply, HelperRequest } from './program-helper';

// The program helper: Electron's utility process, which runs what main asks and answers. It holds nothing.
const reply = (message: HelperReply): void => process.parentPort.postMessage(message);

process.parentPort.on('message', ({ data }: { data: HelperRequest }) => {
  void runHere(data.call).then((answer) => reply({ id: data.id, answer }));
});
reply('ready');
