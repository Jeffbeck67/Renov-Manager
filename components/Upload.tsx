'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/browser';

type Props = {
  companyId: string; projectId: string;
  target: { kind: 'photo'; stages: { id: string; name: string }[] } | { kind: 'document'; taskId: string };
};

/** Envoi direct du navigateur vers Supabase Storage (protégé par RLS). */
export function Upload({ companyId, projectId, target }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const photo = target.kind === 'photo';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const files = data.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) return;
    if (files.some((f) => f.size > 15 * 1024 * 1024)) return setError('15 Mo maximum par fichier.');
    setBusy(true); setError('');
    const supabase = createClient();
    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
      const path = `${companyId}/${projectId}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from('chantier').upload(path, file);
      if (up.error) { setError(`Envoi impossible : ${up.error.message}`); break; }
      const row = target.kind === 'photo'
        ? await supabase.from('photos').insert({ project_id: projectId, stage_id: data.get('stage_id') || null, caption: String(data.get('caption') || '') || null, storage_path: path })
        : await supabase.from('attachments').insert({ task_id: target.taskId, kind: 'file', name: file.name, storage_path: path });
      if (row.error) {
        await supabase.storage.from('chantier').remove([path]);
        setError(`Enregistrement impossible : ${row.error.message}`); break;
      }
    }
    setBusy(false); form.reset(); router.refresh();
  }

  return (
    <form onSubmit={submit} className="row">
      <input type="file" name="files" multiple required accept={photo ? 'image/*' : undefined} aria-label={photo ? 'Photos' : 'Fichiers'} />
      {target.kind === 'photo' && (
        <>
          <select name="stage_id" aria-label="Étape">
            <option value="">Sans étape</option>
            {target.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input name="caption" placeholder="Légende" />
        </>
      )}
      <button disabled={busy}>{busy ? 'Envoi…' : photo ? 'Ajouter les photos' : 'Joindre'}</button>
      {error && <p className="notice error" role="alert">{error}</p>}
    </form>
  );
}
