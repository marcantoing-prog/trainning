import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { db, requestPersistentStorage } from './data/db';
import './index.css';

// Ouvre la base (applique les migrations éventuelles) puis demande le stockage persistant.
db.open()
  .then(() => requestPersistentStorage())
  .catch((err) => {
    console.error('Ouverture de la base impossible', err);
    const root = document.getElementById('root');
    if (root)
      root.innerHTML =
        '<div style="padding:48px 24px;font-family:-apple-system,sans-serif;text-align:center"><h2>Base de données inaccessible</h2><p>Fermez complètement l’application puis rouvrez-la. Vos données ne sont pas effacées.</p></div>';
    throw err;
  })
  .then(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
