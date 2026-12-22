/**
 * Application Logger
 *
 * A simple wrapper around `console` methods that ensures debug information
 * is ONLY printed when the application is running in Development mode.
 *
 * In Production mode:
 * - `debug` and `warn` are silenced.
 * - `error` is always logged.
 *
 * Critical security note: Never log sensitive user data, media streams, or device IDs.
 */

const isDev = (() => {
  const viteEnv = (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env
  if (typeof viteEnv?.DEV === 'boolean') {
    return viteEnv.DEV
  }

  const nodeEnv = (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env
    ?.NODE_ENV
  if (typeof nodeEnv === 'string') {
    return nodeEnv !== 'production'
  }

  return false
})()

/** The only part of an error a production log may contain; messages can name devices. */
export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'unknown'
}

export const logger = {
  debug(...args: unknown[]): void {
    if (isDev) {
      console.debug('[inner-echo]', ...args)
    }
  },

  // Intentionally suppressed in production: inner-echo is a client-only,
  // privacy-first app with no telemetry. Production users see errors via the
  // ErrorBoundary UI; warnings are only useful during development.
  warn(...args: unknown[]): void {
    if (isDev) {
      console.warn('[inner-echo]', ...args)
    }
  },

  error(...args: unknown[]): void {
    // Always log errors (dev and prod) but never include sensitive data
    console.error('[inner-echo]', ...args)
  },
}
