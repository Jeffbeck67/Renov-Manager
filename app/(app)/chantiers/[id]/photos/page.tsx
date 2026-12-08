/* eslint-disable @next/next/no-img-element */
import { Delete } from '@/components/Delete';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { Upload } from '@/components/Upload';
import { getProject, signedUrls } from '@/lib/data';
import { fmtDate } from '@/lib/labels';
import { addStage } from '../../../actions';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { supabase, user, profile, isManager } = await getProject(id);
  const [{ data: stages }, { data: photos }] = await Promise.all([
    supabase.from('stages').select('id, name').eq('project_id', id).order('position'),
    supabase.from('photos').select('*').eq('project_id', id).order('created_at'),
  ]);
  const urls = await signedUrls(supabase, (photos ?? []).map((p) => p.storage_path));
  const path = `/chantiers/${id}/photos`;
  const groups = [...(stages ?? []), { id: null, name: 'Sans étape' }];
  return (
    <>
      <Notice q={await searchParams} />
      <section className="card"><Upload companyId={profile.company_id} projectId={id} target={{ kind: 'photo', stages: stages ?? [] }} /></section>
      {groups.map((s) => {
        const list = (photos ?? []).filter((p) => p.stage_id === s.id);
        if (!list.length && s.id === null) return null;
        return (
          <section key={s.id ?? 'none'} className="card">
            <h2>{s.name} <span className="muted">({list.length})</span></h2>
            <div className="photos">
              {list.map((p) => (
                <figure key={p.id}>
                  <a href={urls.get(p.storage_path)} target="_blank" rel="noreferrer"><img src={urls.get(p.storage_path)} alt={p.caption ?? s.name} loading="lazy" /></a>
                  <figcaption className="muted">{p.caption} {fmtDate(p.created_at)}</figcaption>
                  {(isManager || p.created_by === user.id) && <Delete table="photos" id={p.id} back={path} />}
                </figure>
              ))}
            </div>
          </section>
        );
      })}
      {isManager && (
        <form action={addStage} className="card row">
          <input type="hidden" name="project_id" value={id} />
          <input name="name" required placeholder="Nouvelle étape" />
          <Submit className="secondary">Ajouter l’étape</Submit>
        </form>
      )}
    </>
  );
}
