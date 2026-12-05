import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Header, List, Page, Row, Section, Segmented } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { useDialogs } from '../../components/Dialogs';
import { useActiveWorkout, useSettings } from '../../hooks/useData';
import { resetAll, setSetting } from '../../data/repo';
import { db, isStoragePersisted, requestPersistentStorage } from '../../data/db';
import { applyBackup, buildBackup, parseBackup, BackupError, type ImportPreview } from '../../services/backup';
import { workoutsToCsv } from '../../services/csv';
import { readFileAsText, saveFile, stampForFilename } from '../../services/files';
import { fmtRelativeDay, fmtShortDate, fmtTime } from '../../logic/dates';
import type { ThemeMode, WeightUnit } from '../../models/types';
import { useAppUpdate } from '../../pwa/UpdateContext';

const LB_STEPS = [1, 2.5, 5, 10];
const KG_STEPS = [0.5, 1, 1.25, 2.5, 5];

export function SettingsPage() {
  const nav = useNavigate();
  const settings = useSettings();
  const active = useActiveWorkout();
  const { confirm, toast } = useDialogs();
  const update = useAppUpdate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  const changeUnit = async (u: WeightUnit) => {
    if (u === settings.defaultUnit) return;
    await setSetting('defaultUnit', u);
    const count = await db.exercises.filter((e) => e.unit !== u).count();
    if (count === 0) return;
    const all = await confirm({
      title: `Passer tous les exercices en ${u} ?`,
      message: `${count} exercice${count > 1 ? 's sont' : ' est'} en ${u === 'kg' ? 'lb' : 'kg'}. L’historique reste enregistré dans son unité d’origine et sera converti à l’affichage.`,
      confirmLabel: 'Tout convertir',
      cancelLabel: 'Seulement les nouveaux',
    });
    if (all) {
      await db.exercises.toCollection().modify({ unit: u, updatedAt: Date.now() });
      toast(`Exercices en ${u}`);
    }
  };

  /** Partage le fichier ; si Safari a perdu le geste utilisateur, redemande un toucher. */
  const shareWithRetry = async (content: string, name: string, mime: string) => {
    let r = await saveFile(content, name, mime);
    if (r === 'blocked') {
      const ok = await confirm({ title: 'Fichier prêt', message: name, confirmLabel: 'Enregistrer', cancelLabel: 'Annuler' });
      r = ok ? await saveFile(content, name, mime) : 'cancelled';
    }
    return r;
  };

  const exportJson = async () => {
    setBusy(true);
    try {
      const backup = await buildBackup(__APP_VERSION__);
      const r = await shareWithRetry(JSON.stringify(backup, null, 1), `muscu-sauvegarde_${stampForFilename()}.json`, 'application/json');
      if (r === 'shared' || r === 'downloaded') {
        await setSetting('lastExportAt', Date.now());
        toast('Sauvegarde exportée');
      }
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    const ws = await db.workouts.where('status').equals('completed').toArray();
    if (!ws.length) return toast('Aucune séance à exporter');
    const r = await shareWithRetry(workoutsToCsv(ws), `muscu-series_${stampForFilename()}.csv`, 'text/csv');
    if (r === 'shared' || r === 'downloaded') toast('Export CSV créé');
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setPreview(parseBackup(await readFileAsText(f)));
    } catch (err) {
      await confirm({ title: 'Importation impossible', message: err instanceof BackupError ? err.message : 'Le fichier n’a pas pu être lu.', confirmLabel: 'OK', cancelLabel: 'Fermer' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doImport = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      await applyBackup(preview.file);
      setPreview(null);
      toast('Sauvegarde importée');
      setTimeout(() => window.location.reload(), 600);
    } catch {
      toast('Échec de l’importation : aucune donnée modifiée');
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    const ok = await confirm({
      title: 'Réinitialiser l’application ?',
      message: 'Tous vos programmes, exercices et votre historique seront définitivement effacés de cet appareil. Exportez une sauvegarde avant si nécessaire.',
      confirmLabel: 'Continuer',
      destructive: true,
    });
    if (!ok) return;
    const sure = await confirm({ title: 'Confirmation finale', message: 'Cette action est irréversible.', confirmLabel: 'Tout effacer', destructive: true });
    if (!sure) return;
    await resetAll();
    window.location.replace(window.location.pathname);
  };

  return (
    <Page>
      <Header title="Paramètres" back />

      <Section title="Unité de poids par défaut" footer="Utilisée pour les nouveaux exercices et les totaux de volume. Chaque exercice garde sa propre unité.">
        <Segmented
          value={settings.defaultUnit}
          onChange={changeUnit}
          options={[
            { value: 'lb', label: 'Livres (lb)' },
            { value: 'kg', label: 'Kilogrammes (kg)' },
          ]}
        />
      </Section>

      <Section title="Apparence">
        <Segmented
          value={settings.theme}
          onChange={(t: ThemeMode) => setSetting('theme', t)}
          options={[
            { value: 'auto', label: 'Automatique' },
            { value: 'light', label: 'Clair' },
            { value: 'dark', label: 'Sombre' },
          ]}
        />
      </Section>

      <Section title="Incréments des boutons + et −" footer="Valeur ajoutée ou retirée à la charge par les boutons + et − pendant une séance.">
        <div className="space-y-2 rounded-2xl bg-card p-3">
          <div className="flex items-center gap-3">
            <span className="w-8 text-[15px] font-medium">lb</span>
            <Segmented className="flex-1" size="sm" value={String(settings.incrementLb)} onChange={(v) => setSetting('incrementLb', Number(v))} options={LB_STEPS.map((s) => ({ value: String(s), label: String(s).replace('.', ',') }))} />
          </div>
          <div className="flex items-center gap-3">
            <span className="w-8 text-[15px] font-medium">kg</span>
            <Segmented className="flex-1" size="sm" value={String(settings.incrementKg)} onChange={(v) => setSetting('incrementKg', Number(v))} options={KG_STEPS.map((s) => ({ value: String(s), label: String(s).replace('.', ',') }))} />
          </div>
        </div>
      </Section>

      <Section>
        <List>
          <Row title="Bibliothèque d’exercices" icon="dumbbell" onClick={() => nav('/exercices')} />
        </List>
      </Section>

      <Section
        title="Sauvegarde"
        footer={
          <>
            Dernière exportation : {settings.lastExportAt ? `${fmtRelativeDay(settings.lastExportAt)} (${fmtShortDate(settings.lastExportAt)} à ${fmtTime(settings.lastExportAt)})` : 'jamais'}.
            {' '}Dans la feuille de partage, choisissez « Enregistrer dans Fichiers » puis iCloud Drive.
          </>
        }
      >
        <List>
          <Row title="Exporter une sauvegarde" subtitle="Fichier JSON avec toutes les données" icon="download" onClick={busy ? undefined : exportJson} />
          <Row title="Exporter les séries" subtitle="Fichier CSV pour Excel ou Numbers" icon="download" onClick={exportCsv} />
          <Row title="Importer une sauvegarde" subtitle="Remplace les données actuelles" icon="upload" onClick={() => fileRef.current?.click()} />
        </List>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </Section>

      <Section
        title="Stockage"
        footer="Sur iPhone, les données sont conservées tant que l’application installée sur l’écran d’accueil est utilisée. Exportez régulièrement une sauvegarde : c’est la seule garantie absolue."
      >
        <List>
          <Row
            title="Stockage persistant"
            value={persisted === null ? 'Non pris en charge' : persisted ? 'Accordé' : 'Non accordé'}
            onClick={
              persisted === false
                ? async () => {
                    const r = await requestPersistentStorage();
                    setPersisted(r);
                    toast(r ? 'Stockage persistant accordé' : 'Le navigateur a refusé la demande');
                  }
                : undefined
            }
          />
        </List>
      </Section>

      <Section title="Application">
        <List>
          <Row title="Version" value={`${__APP_VERSION__} · ${fmtShortDate(new Date(__BUILD_DATE__).getTime())}`} />
          <Row
            title={update.needRefresh ? 'Installer la mise à jour' : 'Rechercher une mise à jour'}
            icon="download"
            onClick={async () => {
              if (update.needRefresh) {
                if (active) return toast('Terminez la séance en cours avant la mise à jour');
                update.apply();
              } else {
                const found = await update.check();
                toast(found === null ? 'Hors ligne ou non disponible' : 'Vérification effectuée');
              }
            }}
          />
          <Row title="Réinitialiser l’application" icon="trash" iconClass="bg-danger/12 text-danger" danger onClick={reset} chevron={false} />
        </List>
      </Section>

      <Sheet open={!!preview} onClose={() => setPreview(null)} title="Importer la sauvegarde">
        {preview && (
          <div className="space-y-3 px-4 pb-6">
            <List>
              <Row title="Date de la sauvegarde" value={fmtShortDate(new Date(preview.exportedAt).getTime())} />
              <Row title="Exercices" value={preview.counts.exercises} />
              <Row title="Programmes" value={preview.counts.programs} />
              <Row title="Séances-modèles" value={preview.counts.templates} />
              <Row title="Séances réalisées" value={preview.counts.workouts} />
            </List>
            <p className="px-1 text-[14px] leading-snug text-muted">Fichier valide. L’importation remplacera toutes les données actuelles de cet appareil. Pensez à exporter d’abord les données actuelles si vous souhaitez les garder.</p>
            <Button block size="lg" variant="danger" disabled={busy} onClick={doImport}>
              Remplacer mes données
            </Button>
            <Button block variant="secondary" onClick={() => setPreview(null)}>
              Annuler
            </Button>
          </div>
        )}
      </Sheet>
    </Page>
  );
}
