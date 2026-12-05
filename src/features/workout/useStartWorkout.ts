import { useNavigate } from 'react-router-dom';
import { useDialogs } from '../../components/Dialogs';
import { getActiveWorkout, startFree, startFromTemplate, startFromWorkout } from '../../data/repo';

/**
 * Démarre une séance. S'il y en a déjà une en cours, propose de la reprendre
 * (jamais d'écrasement silencieux).
 */
export function useStartWorkout() {
  const nav = useNavigate();
  const { confirm } = useDialogs();

  const guard = async (): Promise<boolean> => {
    const active = await getActiveWorkout();
    if (!active) return true;
    await confirm({
      title: 'Séance en cours',
      message: `« ${active.name} » n’est pas terminée. Terminez-la ou abandonnez-la avant d’en commencer une autre.`,
      confirmLabel: 'Reprendre',
      cancelLabel: 'Fermer',
    }).then((resume) => resume && nav('/entrainement'));
    return false;
  };

  return {
    fromTemplate: async (templateId: string) => {
      if (!(await guard())) return;
      await startFromTemplate(templateId);
      nav('/entrainement');
    },
    free: async () => {
      if (!(await guard())) return;
      await startFree();
      nav('/entrainement');
    },
    fromWorkout: async (workoutId: string) => {
      if (!(await guard())) return;
      await startFromWorkout(workoutId);
      nav('/entrainement');
    },
  };
}
