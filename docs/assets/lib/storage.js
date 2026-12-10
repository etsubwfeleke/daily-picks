// localStorage, wrapped: private browsing and blocked storage throw, and the
// site should still work (it just will not remember anything).

export function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function storageWorks() {
  return writeStore('dp.check', 1);
}
