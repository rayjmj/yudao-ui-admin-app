/**
 * Unified logger: wraps console calls behind __DEV__ checks.
 * In production, errors are sent to Sentry when available.
 */

function noop() {}

let Sentry: { captureException?: (e: unknown) => void } | null = null;
try {
  Sentry = require('@sentry/react-native');
} catch {
  // Sentry not installed
}

function prodError(...args: unknown[]) {
  if (Sentry?.captureException && args[0] instanceof Error) {
    Sentry.captureException(args[0]);
  }
}

export const logger = {
  debug: __DEV__ ? console.debug.bind(console) : noop,
  log: __DEV__ ? console.log.bind(console) : noop,
  info: __DEV__ ? console.info.bind(console) : noop,
  warn: __DEV__ ? console.warn.bind(console) : noop,
  error: __DEV__ ? console.error.bind(console) : prodError,
};

/** Extract error message from unknown catch value */
export function getErrorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  return String(e);
}
