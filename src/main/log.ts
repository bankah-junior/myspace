// Minimal logger. Replace with file logging (rotated, in the app-data folder) in M2.
const stamp = (): string => new Date().toISOString().slice(11, 23);

export const log = {
  info: (message: string): void => console.log(`${stamp()} INFO  ${message}`),
  warn: (message: string): void => console.warn(`${stamp()} WARN  ${message}`),
  error: (message: string, error?: unknown): void => console.error(`${stamp()} ERROR ${message}`, error ?? ''),
};
