import { render } from 'preact';

declare global {
  interface Window {
    __tooOld?: boolean;
  }
}

if (!window.__tooOld) render(<h1>{import.meta.env.VITE_APP_NAME}</h1>, document.getElementById('app')!);
