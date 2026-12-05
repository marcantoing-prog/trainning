import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Button, Chip, Segmented, TextInput, cx } from '../../components/ui';
import { EQUIPMENT_LABELS, EQUIPMENTS, MUSCLE_LABELS, MUSCLES, TYPE_LABELS, TYPES } from '../../models/labels';
import type { Equipment, Exercise, ExerciseType, MuscleGroup, WeightUnit } from '../../models/types';
import { createExercise, updateExercise, type ExerciseInput } from '../../data/repo';
import { useSettings } from '../../hooks/useData';

export function isValidUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isYouTubeUrl(s: string): boolean {
  try {
    const h = new URL(s).hostname.replace(/^www\.|^m\./, '');
    return h === 'youtube.com' || h === 'youtu.be' || h === 'youtube-nocookie.com';
  } catch {
    return false;
  }
}

const selectCls = 'h-12 w-full appearance-none rounded-xl bg-fill px-3.5 text-[17px] outline-none';

/** Création / modification d'un exercice. */
export function ExerciseForm({
  open,
  onClose,
  exercise,
  initialName,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  exercise?: Exercise;
  initialName?: string;
  onSaved?: (id: string) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={exercise ? 'Modifier l’exercice' : 'Nouvel exercice'} full>
      {open && <FormBody exercise={exercise} initialName={initialName} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  );
}

function FormBody({ exercise, initialName, onClose, onSaved }: { exercise?: Exercise; initialName?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const settings = useSettings();
  const [name, setName] = useState(exercise?.name ?? initialName ?? '');
  const [primary, setPrimary] = useState<MuscleGroup>(exercise?.primaryMuscle ?? 'pectoraux');
  const [secondary, setSecondary] = useState<MuscleGroup[]>(exercise?.secondaryMuscles ?? []);
  const [equipment, setEquipment] = useState<Equipment>(exercise?.equipment ?? 'halteres');
  const [type, setType] = useState<ExerciseType>(exercise?.type ?? 'free');
  const [unit, setUnit] = useState<WeightUnit>(exercise?.unit ?? settings.defaultUnit);
  const [url, setUrl] = useState(exercise?.youtubeUrl ?? '');
  const [saving, setSaving] = useState(false);

  const urlTrim = url.trim();
  const urlInvalid = urlTrim !== '' && !isValidUrl(urlTrim);
  const urlNotYt = urlTrim !== '' && !urlInvalid && !isYouTubeUrl(urlTrim);
  const canSave = name.trim().length > 0 && !urlInvalid && !saving;

  const toggleSecondary = (m: MuscleGroup) => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]));

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    const input: ExerciseInput = {
      name,
      primaryMuscle: primary,
      secondaryMuscles: secondary.filter((m) => m !== primary),
      equipment,
      type,
      unit,
      youtubeUrl: urlTrim || undefined,
      variantOf: exercise?.variantOf,
    };
    let id = exercise?.id;
    if (id) await updateExercise(id, input);
    else id = await createExercise(input);
    setSaving(false);
    onSaved?.(id);
    onClose();
  };

  return (
    <form
      className="space-y-4 px-4 pb-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <TextInput label="Nom" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Développé couché" autoFocus={!exercise} enterKeyHint="done" />

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Muscle principal</span>
          <select className={selectCls} value={primary} onChange={(e) => setPrimary(e.target.value as MuscleGroup)}>
            {MUSCLES.map((m) => (
              <option key={m} value={m}>
                {MUSCLE_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Équipement</span>
          <select className={selectCls} value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
            {EQUIPMENTS.map((m) => (
              <option key={m} value={m}>
                {EQUIPMENT_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Muscles secondaires</span>
        <div className="flex flex-wrap gap-1.5">
          {MUSCLES.filter((m) => m !== primary).map((m) => (
            <Chip key={m} active={secondary.includes(m)} onClick={() => toggleSecondary(m)}>
              {MUSCLE_LABELS[m]}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Type d’exercice</span>
        <div className="grid grid-cols-2 gap-1.5">
          {TYPES.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setType(t)}
              className={cx('press h-11 rounded-xl text-[15px] font-medium', t === type ? 'bg-ink text-bg' : 'bg-fill')}
            >
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 px-1 text-[13px] leading-snug text-muted">
          {type === 'bodyweight' && 'Le champ poids sert au lest éventuel. Exclu du volume de charge.'}
          {type === 'assisted' && 'Le champ poids sert à l’assistance : moins d’assistance = meilleure performance. Exclu du volume de charge.'}
          {(type === 'free' || type === 'machine') && 'Charge × répétitions compte dans le volume.'}
        </p>
      </div>

      <div>
        <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Unité de poids</span>
        <Segmented
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'lb', label: 'Livres (lb)' },
            { value: 'kg', label: 'Kilogrammes (kg)' },
          ]}
        />
        {exercise && exercise.unit !== unit && (
          <p className="mt-1.5 px-1 text-[13px] text-muted">L’historique est conservé dans son unité d’origine et converti à l’affichage.</p>
        )}
      </div>

      <div>
        <TextInput
          label="Vidéo YouTube (facultatif)"
          type="url"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=…"
        />
        {urlInvalid && <p className="mt-1 px-1 text-[13px] text-danger">Lien invalide (doit commencer par https://).</p>}
        {urlNotYt && <p className="mt-1 px-1 text-[13px] text-muted">Ce lien ne semble pas être YouTube ; il sera tout de même ouvert.</p>}
      </div>

      <Button type="submit" block size="lg" disabled={!canSave}>
        Enregistrer
      </Button>
    </form>
  );
}
