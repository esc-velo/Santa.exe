import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './santa.css';
import { installDefs } from './design/paperArt';
import App from './App';

installDefs();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
