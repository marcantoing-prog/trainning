/**
 * Enregistrement de fichiers.
 * Sur iPhone, la feuille de partage (Web Share API) propose
 * « Enregistrer dans Fichiers », y compris iCloud Drive.
 * Ailleurs, on retombe sur un téléchargement classique.
 */
export type SaveResult = 'shared' | 'downloaded' | 'cancelled' | 'blocked';

export async function saveFile(content: string, filename: string, mime: string): Promise<SaveResult> {
  const blob = new Blob([content], { type: mime });
  try {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    }
  } catch (err) {
    const name = (err as DOMException)?.name;
    if (name === 'AbortError') return 'cancelled';
    // Safari exige un geste récent de l'utilisateur : l'appelant redemandera un toucher
    if (name === 'NotAllowedError') return 'blocked';
    // Autre erreur de partage : on tente le téléchargement
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

export function stampForFilename(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}
