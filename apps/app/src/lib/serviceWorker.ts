import { Platform } from 'react-native';

/** Registers the Workbox service worker in production web builds only (it doesn't exist in `expo start`). */
export function registerServiceWorker(): void {
  if (Platform.OS !== 'web' || process.env.NODE_ENV !== 'production') return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const register = () => { void navigator.serviceWorker.register('/sw.js').catch(() => {}); };
  // Routes load lazily, so this often runs after the window `load` event has already fired.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
