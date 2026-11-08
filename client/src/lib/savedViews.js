// Saved views live in this browser's localStorage. There are no accounts, so
// a view moves to another browser only as a share link.
const STORAGE_KEY = 've.savedViews';

export function loadSavedViews() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function storeSavedViews(views) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(views));
    return true;
  } catch {
    // Storage full or disabled (private mode).
    return false;
  }
}
