// Whether a session that died before its first init died because the conversation it resumed is gone.
// The CLI reads the transcript before anything else and, finding none (deleted, or a folder moved so
// it is looked for under another project), says "No conversation found with session ID: …" on stderr,
// which the failure carries (claude-process.ts). Any other failure before init is a launch that did not
// happen: the executable missing from an install, a spawn error, an exit with other stderr. That one
// says nothing about the conversation, and forgetting it would bring the page back on an empty chat.
export function resumeIsGone(failure: string): boolean {
  return failure.includes('No conversation found');
}
