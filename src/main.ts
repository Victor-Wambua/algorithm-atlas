import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import { App } from './ui/app';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app root element');
new App(root).start();

// Offline support: precache the app shell on first load. Skipped in dev so HMR is not cached.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Unsupported (private mode, file://): the app still works online.
    });
  });
}
