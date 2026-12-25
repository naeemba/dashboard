// What both ends of the line agree on: how a session's environment names it, and how its connection is made.

// Set for an agent of the runner's, and for nothing else.
export const LINE_VARIABLE = 'DASHBOARD_LINE';
export const isOnLine = (): boolean => process.env[LINE_VARIABLE] !== undefined;
export const LINE_HOST = '127.0.0.1';

// The one kind of cipher where the shared secret alone proves both ends, without a certificate. Node
// supports it up to TLS 1.2 only.
export const LINE_TLS = { minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2', ciphers: 'ECDHE-PSK-CHACHA20-POLY1305' } as const;

export type LineEnd = { port: number; session: string; secret: Buffer };

export const lineWords = ({ port, session, secret }: LineEnd): string => `${port} ${session} ${secret.toString('hex')}`;

export function lineEnd(words: string | undefined): LineEnd | null {
  const [, port, session, secret] = /^(\d+) (\S+) ([0-9a-f]{64})$/.exec(words ?? '') ?? [];
  return secret === undefined ? null : { port: Number(port), session, secret: Buffer.from(secret, 'hex') };
}
