import '@fontsource-variable/inter';
import '@fontsource-variable/lora';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import '@/shared/styles/tokens.css';
import '@/shared/styles/global.css';
import '@/shared/styles/academy.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
