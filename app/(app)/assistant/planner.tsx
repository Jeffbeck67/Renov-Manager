'use client';

import {Tr} from '@/components/Language';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { supplyQuantity } from '@/lib/renov-calculations';
import { emptyProject, maxDescription, maxProjectDescription, maxRows, validRows, type Mode, type ProjectDraft, type Row } from '@/lib/renov-ai-plan';
import Dictation from './dictation';

type Template = { id: string; name: string; category: string; unit: string; minutes_per_unit: number; version: number };
type Material = { template_id: string; name: string; unit: string; coefficient: number; round_up: boolean };
type Done = { count: number; project: string; createdProject: boolean };
const customRow = { template_id: null, version: null, title: '', quantity: null, notes: '', generate: false };

export default function Planner({ projects, templates, materials }: {
  projects: { id: string; name: string }[]; templates: Template[]; materials: Material[];
}) {
  const [mode, setMode] = useState<Mode>(projects.length ? 'existing' : 'new');
  const [project, setProject] = useState(projects[0]?.id || '');
  const [description, setDescription] = useState('');
  const [draft, setDraft] = useState<ProjectDraft>(emptyProject);
  const [rows, setRows] = useState<Row[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'generate' | 'apply' | null>(null);
  const inFlight = useRef(false);
  const preview = useRef<HTMLElement>(null);
  const [listening, setListening] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [selection, setSelection] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const targetReady = mode === 'new' || Boolean(project);
  const canSave = mode === 'new' ? Boolean(draft.name.trim()) : Boolean(project);
  const locked = Boolean(busy || listening);
  const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 3 });

  function reset() { setRows([]); setWarnings([]); setDone(null); setError(''); setSelection(''); setConfirmed(false); }
  function patch(index: number, values: Partial<Row>) {
    setConfirmed(false);
    setRows(old => old.map((row, i) => i === index ? { ...row, ...values } : row));
  }
  function updateDraft(values: Partial<ProjectDraft>) { setDraft(old => ({ ...old, ...values })); setConfirmed(false); }
  function updateDescription(value: string) { setDescription(value); setConfirmed(false); }
  function add() {
    if (rows.length >= maxRows) return;
    if (mode === 'new' && selection === 'custom') {
      setRows(old => [...old, { ...customRow }]);
    } else {
      const t = templates.find(item => item.id === selection);
      if (!t) return;
      setRows(old => [...old, { template_id: t.id, version: t.version, title: t.name, quantity: null, notes: '', generate: true }]);
    }
    setSelection(''); setConfirmed(false);
  }
  async function run(action: 'generate' | 'apply') {
    if (locked || inFlight.current || !targetReady) return;
    if (action === 'apply' && (!confirmed || !canSave || !validRows(rows, mode))) return;
    inFlight.current = true;
    setBusy(action); setError(''); setDone(null);
    if (action === 'generate') setConfirmed(false);
    try {
      const response = await fetch('/api/renov-ai', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'generate'
          ? { action, mode, project, description }
          : { action, mode, project, draft, rows, confirmed: true }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Erreur');
      if (action === 'apply') {
        setDone({ count: data.count, project: data.project, createdProject: mode === 'new' });
        setRows([]); setWarnings([]); setConfirmed(false); setDraft(emptyProject); setDescription('');
      } else {
        setRows(data.rows);
        setWarnings(data.warnings);
        if (mode === 'new' && data.project) setDraft(old => ({
          name: old.name || data.project.name, address: old.address, description: old.description || data.project.description,
        }));
        preview.current?.focus();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      inFlight.current = false; setBusy(null);
    }
  }

  return <div className="stack">
    <section className="rm-panel stack" aria-label="Préparer les travaux">
      <label>Que voulez-vous faire ?
        <select disabled={locked} value={mode} onChange={event => {
          setMode(event.target.value as Mode); reset(); setDraft(emptyProject);
        }}>
          <option value="new"><Tr text={"Créer un nouveau chantier"}/></option>
          <option value="existing" disabled={!projects.length}><Tr text={"Ajouter des tâches à un chantier existant"}/></option>
        </select>
      </label>
      {mode === 'existing' && <label>Chantier
        <select disabled={locked} value={project} onChange={event => { setProject(event.target.value); reset(); }}>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>}
      <Dictation disabled={Boolean(busy)} onListeningChange={setListening} onText={text => {
        setDescription(old => [old.trim(), text].filter(Boolean).join(' ').slice(0, maxDescription)); setConfirmed(false);
      }}/>
      <label>Description des travaux
        <textarea disabled={Boolean(busy)} rows={5} maxLength={maxDescription} value={description}
          onChange={event => updateDescription(event.target.value)} placeholder="Ex. Rénover la salle de bain : déposer 20 m² de carrelage, puis poser une douche…"/>
      </label>
      <p className="muted"><Tr text={"L’analyse envoie le texte et le catalogue au fournisseur IA via Vercel. Évitez les noms et coordonnées dans la dictée. L’appel peut être facturé ; aucune analyse ne se lance automatiquement."}/></p>
      <button type="button" disabled={locked || !targetReady || description.trim().length < 10}
        onClick={() => run('generate')} className="rm-primary"><Tr text={busy === 'generate' ? 'Analyse en cours…' : 'Analyser et préparer un brouillon'}/></button>
    </section>
    {error && <p role="alert" className="notice error"><Tr text={error}/></p>}
    {done && <p role="status" className="notice">
      {done.createdProject ? 'Chantier créé. ' : ''}{done.count} tâche(s) enregistrée(s).{' '}
      <Link href={'/?view=projects&project=' + encodeURIComponent(done.project)}><Tr text={"Voir le chantier"}/></Link>
    </p>}
    <section className="rm-panel stack" ref={preview} tabIndex={-1} aria-labelledby="renov-ai-review">
      <h2 id="renov-ai-review"><Tr text={"Proposition à vérifier"}/></h2>
      {warnings.map((warning, i) => <p key={i} className="notice">{warning}</p>)}
      {mode === 'new' && <fieldset className="stack" disabled={locked}>
        <legend><Tr text={"Nouveau chantier"}/></legend>
        <label><Tr text={"Nom du chantier"}/><input maxLength={250} value={draft.name} onChange={e => updateDraft({ name: e.target.value })}/></label>
        <label><Tr text={"Adresse (facultative)"}/><input maxLength={500} value={draft.address} onChange={e => updateDraft({ address: e.target.value })}/></label>
        <label><Tr text={"Description du chantier (facultative)"}/><textarea maxLength={maxProjectDescription} value={draft.description} onChange={e => updateDraft({ description: e.target.value })}/></label>
      </fieldset>}
      {rows.map((row, i) => {
        const template = templates.find(t => t.id === row.template_id);
        return <fieldset key={i} disabled={locked} className="stack" style={{ border: '1px solid #dbe2eb', padding: 12, borderRadius: 8 }}>
          <legend>{template?.category ?? 'Tâche libre'}</legend>
          <label><Tr text={"Tâche"}/> {i + 1}<input maxLength={250} value={row.title} onChange={e => patch(i, { title: e.target.value })}/></label>
          {template && <>
            <label>Quantité ({template.unit})<input type="number" min=".001" max="1000000" step=".001" value={row.quantity ?? ''}
              placeholder={mode === 'new' ? 'Facultative, à préciser plus tard' : 'À renseigner'}
              onChange={e => patch(i, { quantity: e.target.value === '' ? null : Number(e.target.value) })}/></label>
            {row.quantity !== null
              ? <p><Tr text={"Charge :"}/> {fmt(row.quantity * Number(template.minutes_per_unit) / 60)} h</p>
              : <p className="muted"><Tr text={"Sans quantité, aucune durée ni fourniture n’est calculée."}/></p>}
            {row.quantity !== null && <label className="check"><input type="checkbox" checked={row.generate}
              onChange={e => patch(i, { generate: e.target.checked })}/><Tr text={"Générer le matériel"}/></label>}
            {row.generate && row.quantity !== null && materials.filter(m => m.template_id === template.id).map((material, j) =>
              <small key={j}>{material.name} : {fmt(supplyQuantity(row.quantity!, material.coefficient, material.round_up))} {material.unit}</small>)}
          </>}
          {(mode === 'existing' || !template)
            ? <label><Tr text={"Précisions"}/><textarea maxLength={1000} value={row.notes} onChange={e => patch(i, { notes: e.target.value })}/></label>
            : row.notes && <small className="muted"><Tr text={"À vérifier :"}/> {row.notes} (note de brouillon, non enregistrée).</small>}
          <button type="button" className="secondary" onClick={() => {
            setRows(old => old.filter((_, n) => n !== i)); setConfirmed(false);
          }}><Tr text={"Retirer la tâche"}/> {i + 1}</button>
        </fieldset>;
      })}
      <label>Ajouter une tâche manuellement
        <select disabled={locked} value={selection} onChange={e => setSelection(e.target.value)}>
          <option value=""><Tr text={"Sélectionner"}/></option>
          {mode === 'new' && <option value="custom"><Tr text={"Tâche libre"}/></option>}
          {templates.map(template => <option key={template.id} value={template.id}>{template.category} • {template.name}</option>)}
        </select>
      </label>
      <button type="button" className="secondary" disabled={locked || !selection || rows.length >= maxRows} onClick={add}><Tr text={"Ajouter au brouillon"}/></button>
      {rows.length > 0 && <strong><Tr text={"Charge estimée :"}/> {fmt(rows.reduce((total, row) =>
        total + (row.quantity ?? 0) * Number(templates.find(t => t.id === row.template_id)?.minutes_per_unit || 0) / 60, 0))} h (tâches chiffrées)</strong>}
      <p className="muted"><Tr text={"Les tâches sont créées sans intervenant ni dates. Aucun achat automatique."}/></p>
      <label className="check">
        <input type="checkbox" disabled={locked} checked={confirmed} onChange={event => setConfirmed(event.target.checked)}/>
        J’ai vérifié le brouillon et je confirme son enregistrement.
      </label>
      <button type="button" className="rm-primary" disabled={locked || !confirmed || !canSave || !validRows(rows, mode)}
        onClick={() => run('apply')}>
        {busy === 'apply' ? 'Enregistrement…' : mode === 'new'
          ? (rows.length ? 'Créer le chantier et ses tâches' : 'Créer le chantier')
          : 'Ajouter les tâches au chantier'}
      </button>
    </section>
  </div>;
}
