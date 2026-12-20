/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Where errors, traces and logs go. Unset, as in development, and nothing is sent. */
  readonly VITE_SENTRY_DSN?: string;
}
