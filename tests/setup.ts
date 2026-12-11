import '@testing-library/jest-dom';

// Ensure Web Storage works consistently even when Node 26 emits warnings without --localstorage-file
function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = String(value);
    },
  };
}

try {
  window.localStorage.setItem('__vitest_probe__', '1');
  window.localStorage.removeItem('__vitest_probe__');
} catch {
  Object.defineProperty(window, 'localStorage', { value: createMemoryStorage(), configurable: true });
}
