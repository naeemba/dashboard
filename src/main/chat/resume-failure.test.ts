import { describe, expect, it } from 'vitest';
import { resumeIsGone } from './resume-failure';

describe('resumeIsGone', () => {
  it('is true when Claude found no conversation with the id resumed', () => {
    expect(resumeIsGone('Claude Code process exited with code 1. stderr: No conversation found with session ID: 43c16374')).toBe(true);
  });

  it('is false when Claude never launched', () => {
    expect(resumeIsGone('Failed to find executable /opt/dashboard/resources/app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-linux-x64/claude')).toBe(false);
    expect(resumeIsGone('Failed to spawn Claude Code process: spawn EACCES')).toBe(false);
  });

  it('is false when Claude exited before init with any other stderr', () => {
    expect(resumeIsGone('Claude Code process exited with code 1. stderr: Invalid API key')).toBe(false);
    expect(resumeIsGone('Claude Code process exited with code 137')).toBe(false);
  });
});
