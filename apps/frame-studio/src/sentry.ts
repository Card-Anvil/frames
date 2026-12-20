import * as Sentry from "@sentry/react";

/**
 * Errors, traces and logs from installed copies, to Sentry. Only a release build with a DSN
 * (`VITE_SENTRY_DSN`, set by the release workflow) sends anything: a development build, a test
 * run and a build without one stay silent. The Sentry Vite plugin stamps the release name, so an
 * event says which version it came from.
 */
export function startSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!import.meta.env.PROD || dsn === undefined || dsn === "") {
    return;
  }
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
    ],
    tracesSampleRate: 1,
  });
}

/** React's error hooks, for `createRoot`: what React catches reaches Sentry too. */
export const reactErrorHandlers = {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
};
