export interface Session {
  el: HTMLElement;
  destroy(): void;
}

/** Hands a session what it needs from the app shell. */
export interface Env {
  /** Update the URL hash in place (no history entry, no re-render). */
  commit(params: Record<string, string | number | undefined>): void;
  toast(message: string): void;
}
