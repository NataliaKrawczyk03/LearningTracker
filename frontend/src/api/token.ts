const STORAGE_KEY = 'learning-tracker.token';

const bus = new EventTarget();
const SESSION_EXPIRED = 'session-expired';

// Used when localStorage is blocked: the session then lasts until the tab is closed.
let memoryToken: string | null = null;

export function getToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return memoryToken;
  }
}

export function setToken(token: string | null) {
  memoryToken = token;
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore: memoryToken is used instead
  }
}

export function expireSession() {
  setToken(null);
  bus.dispatchEvent(new Event(SESSION_EXPIRED));
}

export function onSessionExpired(listener: () => void): () => void {
  bus.addEventListener(SESSION_EXPIRED, listener);
  return () => bus.removeEventListener(SESSION_EXPIRED, listener);
}
