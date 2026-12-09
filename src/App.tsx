import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Icon, type IconName } from './components/Icon';
import { DialogProvider } from './components/Dialogs';
import { cx } from './components/ui';
import { useActiveWorkout, useApplyTheme, useSettings } from './hooks/useData';
import { UpdateProvider, useAppUpdate } from './pwa/UpdateContext';
import { HomePage } from './features/home/HomePage';
import { ProgramsPage } from './features/programs/ProgramsPage';
import { ProgramDetailPage } from './features/programs/ProgramDetailPage';
import { TemplateEditorPage } from './features/programs/TemplateEditorPage';
import { WorkoutPage } from './features/workout/WorkoutPage';
import { FinishScreen } from './features/workout/FinishSheet';
import { HistoryPage } from './features/history/HistoryPage';
import { WorkoutDetailPage, WorkoutEditPage } from './features/history/WorkoutDetailPage';
import { ProgressionPage } from './features/progression/ProgressionPage';
// Pages avec graphiques chargées à la demande (démarrage plus rapide)
const ExerciseProgressPage = lazy(() => import('./features/progression/ExerciseProgressPage').then((m) => ({ default: m.ExerciseProgressPage })));
const StatsPage = lazy(() => import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })));
import { SettingsPage } from './features/settings/SettingsPage';
import { LibraryPage } from './features/library/LibraryPage';
import { ExerciseDetailPage } from './features/library/ExerciseDetailPage';

const TABS: { to: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { to: '/', label: 'Accueil', icon: 'home', match: (p) => p === '/' || p.startsWith('/parametres') },
  { to: '/programmes', label: 'Programmes', icon: 'programs', match: (p) => p.startsWith('/programmes') || p.startsWith('/exercices') },
  { to: '/entrainement', label: 'Entraînement', icon: 'dumbbell', match: (p) => p.startsWith('/entrainement') },
  { to: '/historique', label: 'Historique', icon: 'history', match: (p) => p.startsWith('/historique') },
  { to: '/progression', label: 'Progression', icon: 'chart', match: (p) => p.startsWith('/progression') || p.startsWith('/statistiques') },
];

/** Vrai quand un champ de saisie a le focus (clavier iOS ouvert). */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'file', 'button'].includes((el as HTMLInputElement).type)));
    const onIn = (e: FocusEvent) => setOpen(isField(e.target));
    const onOut = () => setTimeout(() => setOpen(isField(document.activeElement)), 50);
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => {
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
    };
  }, []);
  return open;
}

function TabBar() {
  const { pathname } = useLocation();
  const active = useActiveWorkout();
  const keyboard = useKeyboardOpen();
  // Masquée pendant la saisie : sur iPhone, elle remonterait au-dessus du clavier
  if (keyboard) return null;
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-xl">
        {TABS.map((t) => {
          const on = t.match(pathname);
          return (
            <NavLink key={t.to} to={t.to} className={cx('relative flex flex-1 flex-col items-center justify-center gap-0.5', on ? 'text-accent' : 'text-muted')}>
              <span className="relative">
                <Icon name={t.icon} size={25} strokeWidth={on ? 2.3 : 1.9} />
                {t.to === '/entrainement' && active && <span className="absolute -top-0.5 -right-1.5 h-2.5 w-2.5 rounded-full border-2 border-bg bg-success" aria-label="Séance en cours" />}
              </span>
              <span className="text-[10.5px] font-medium">{t.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

/** Bandeau de mise à jour : masqué pendant une séance en cours. */
function UpdateBanner() {
  const { needRefresh, apply, dismiss } = useAppUpdate();
  const active = useActiveWorkout();
  if (!needRefresh || active !== null) return null;
  return (
    <div className="fixed inset-x-3 z-40 flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-bg shadow-xl" style={{ bottom: 'calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 10px)' }}>
      <div className="min-w-0 flex-1 text-[15px] leading-tight">Nouvelle version disponible. Vos données sont conservées.</div>
      <button className="text-[15px] opacity-70" onClick={dismiss}>
        Plus tard
      </button>
      <button className="rounded-full bg-accent px-3 py-1.5 text-[15px] font-semibold text-accent-fg" onClick={apply}>
        Mettre à jour
      </button>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Shell() {
  const settings = useSettings();
  useApplyTheme(settings.theme);
  return (
    <>
      <ScrollToTop />
      <main className="mx-auto max-w-xl">
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/programmes" element={<ProgramsPage />} />
          <Route path="/programmes/:id" element={<ProgramDetailPage />} />
          <Route path="/programmes/:id/seances/:tid" element={<TemplateEditorPage />} />
          <Route path="/entrainement" element={<WorkoutPage />} />
          <Route path="/bravo/:id" element={<FinishScreen />} />
          <Route path="/historique" element={<HistoryPage />} />
          <Route path="/historique/:id" element={<WorkoutDetailPage />} />
          <Route path="/historique/:id/modifier" element={<WorkoutEditPage />} />
          <Route path="/progression" element={<ProgressionPage />} />
          <Route path="/progression/exercice/:id" element={<ExerciseProgressPage />} />
          <Route path="/statistiques" element={<StatsPage />} />
          <Route path="/exercices" element={<LibraryPage />} />
          <Route path="/exercices/:id" element={<ExerciseDetailPage />} />
          <Route path="/parametres" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      <UpdateBanner />
      <TabBar />
    </>
  );
}

export function App() {
  return (
    <HashRouter>
      <UpdateProvider>
        <DialogProvider>
          <Shell />
        </DialogProvider>
      </UpdateProvider>
    </HashRouter>
  );
}
