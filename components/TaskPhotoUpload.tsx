'use client';

import {Tr} from '@/components/Language';
import { createBrowserClient } from '@supabase/ssr';
import { useRouter } from 'next/navigation';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/supabase/env';
import { inspectTaskPhoto, prepareTaskPhoto } from '@/lib/task-photo-browser';
import styles from './TaskPhotoUpload.module.css';
import { TASK_PHOTO_BUCKET, TASK_PHOTO_MAX_BYTES, type TaskPhotoMime } from '@/lib/task-photo';

type Selection = { file: File; mime: TaskPhotoMime };
type Status = { type: 'error' | 'success' | 'loading'; text: string };

export default function TaskPhotoUpload({ workspaceId, taskId, userId, refreshGallery = false }: {
  workspaceId: string; taskId: string; userId: string; refreshGallery?: boolean;
}) {
  const router = useRouter();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [original, setOriginal] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const selectionVersion = useRef(0);
  const uploading = useRef(false);
  const busy = status?.type === 'loading';
  const canKeepOriginal = !!selection && selection.mime !== 'image/heic' && selection.file.size <= TASK_PHOTO_MAX_BYTES;

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || uploading.current) return;
    const version = ++selectionVersion.current;
    setInspecting(true);
    setOriginal(false);
    setSelection(null);
    setStatus(null);
    try {
      const mime = await inspectTaskPhoto(file);
      if (version === selectionVersion.current) setSelection({ file, mime });
    } catch (error) {
      if (version === selectionVersion.current) {
        setStatus({ type: 'error', text: error instanceof Error ? error.message : 'Impossible de lire ce fichier.' });
      }
    } finally {
      if (version === selectionVersion.current) setInspecting(false);
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || uploading.current || inspecting) return;
    uploading.current = true;
    setStatus({ type: 'loading', text: original ? 'Envoi de la photo…' : 'Préparation de la photo…' });
    try {
      const prepared = await prepareTaskPhoto(selection.file, selection.mime, original && canKeepOriginal);
      setStatus({ type: 'loading', text: 'Envoi de la photo…' });
      const db = createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
      const path = [workspaceId, taskId, userId, crypto.randomUUID() + '.' + prepared.extension].join('/');
      const { error } = await db.storage.from(TASK_PHOTO_BUCKET).upload(path, prepared.file, {
        contentType: prepared.file.type, upsert: false,
      });
      if (error) {
        setStatus({ type: 'error', text: 'La photo n’a pas été envoyée. Vérifiez votre connexion et que la tâche est encore modifiable, puis réessayez.' });
        return;
      }
      setSelection(null);
      setOriginal(false);
      setStatus({ type: 'success', text: 'Photo ajoutée à la tâche.' });
      if (refreshGallery) router.refresh();
    } catch (error) {
      // The optimizer provides localized messages; any network errors normally
      // return through Supabase's error result rather than being thrown.
      setStatus({ type: 'error', text: error instanceof Error ? error.message : 'Impossible d’envoyer la photo.' });
    } finally {
      uploading.current = false;
    }
  }

  return <form onSubmit={upload} className="stack" style={{ marginTop: 12 }}>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <label className={`rm-primary ${styles.picker}`}>
        Prendre une photo
        <input aria-label="Prendre une photo" type="file" accept="image/*" capture="environment" disabled={busy} onChange={choose} />
      </label>
      <label className={`secondary ${styles.picker}`}>
        Choisir une photo
        <input aria-label="Choisir une photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" disabled={busy} onChange={choose} />
      </label>
    </div>
    <p className="muted" style={{ margin: 0 }}>Version optimisée à 2 mégapixels maximum, sans changer l’orientation.</p>
    {selection && <>
      <p style={{ margin: 0, overflowWrap: 'anywhere' }}>Photo sélectionnée : {selection.file.name}</p>
      {canKeepOriginal
        ? <label className="check"><input type="checkbox" checked={original} disabled={busy} onChange={event => setOriginal(event.target.checked)} /> <Tr text={"Conserver l’original (sans compression)"}/></label>
        : <small className="muted">{selection.mime === 'image/heic' ? 'Le HEIC sera converti en JPEG si votre navigateur peut le lire.' : 'Original trop volumineux (plus de 5 Mo) : la photo sera optimisée.'}</small>}
      <button type="submit" className="rm-primary" disabled={busy || inspecting} style={{ justifySelf: 'start', minHeight: 44 }}><Tr text={"Ajouter la photo"}/></button>
    </>}
    {inspecting && <p role="status"><Tr text={"Lecture de la photo…"}/></p>}
    {status && <p className={status.type === 'error' ? 'notice error' : 'notice'} role={status.type === 'error' ? 'alert' : 'status'}>{status.text}</p>}
  </form>;
}
