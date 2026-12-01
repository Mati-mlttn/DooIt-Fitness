/**
 * Minimal logger that stays silent in production builds.
 *
 * React Native keeps `console` available in release builds, so calling it
 * directly leaks diagnostics (and potentially user data) into production.
 */
const isDev = typeof __DEV__ !== "undefined" && __DEV__;

type LogArgs = readonly unknown[];

export const logger = {
  log: (...args: LogArgs) => {
    if (isDev) console.log(...args);
  },
  warn: (...args: LogArgs) => {
    if (isDev) console.warn(...args);
  },
  error: (...args: LogArgs) => {
    if (isDev) console.error(...args);
  },
  info: (...args: LogArgs) => {
    if (isDev) console.info(...args);
  },
  debug: (...args: LogArgs) => {
    if (isDev) console.debug(...args);
  },
};
