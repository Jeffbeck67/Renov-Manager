'use client';

import {useEffect,useRef,useState} from 'react';
import {useTranslate} from '@/components/Language';
import {lists,protections,type ListKey,type Item,type Change} from '@/lib/checklists';
import {changeItem,readList} from './actions';
import css from './lists.module.css';

function Icon({name}:{name:ListKey}) {
  const paths = name==='protection' ? 'M12 2 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6z M8 12l3 3 5-6'
    : name==='truck' ? 'M2 17V5h12v12H8 M14 9h5l3 5v3h-2 M14 17h2 M8 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M20 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0'
    : name==='hapsheim' ? 'M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
    : 'M2 21V8l10-5 10 5v13H2 M6 21V10h12v11 M6 14h12 M6 18h12';
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths}/></svg>;
}

export default function MaterialChecklists({workspace,initial='protection'}:{workspace:string;initial?:ListKey}) {
  const tr=useTranslate();
  const [selected,setSelected]=useState<ListKey>(initial);
  const [revision,refresh]=useState(0);
  const [items,setItems]=useState<Item[]|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [editing,edit]=useState<Item|null>(null);
  const [label,setLabel]=useState('');
  const [quantity,setQuantity]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const unavailable='Liste indisponible. Réessayez dans un instant.';
  const done=items?.filter(x=>x.checked).length??0;
  const suggestions=protections.map(p=>tr(p)).filter(p=>!items?.some(x=>x.label.toLowerCase()===p.toLowerCase()));

  function startForm(item:Item|null) {
    edit(item); setLabel(item?.label??''); setQuantity(item?.quantity??'');
    if(item) input.current?.focus();
  }
  function selectList(key:ListKey) {
    if(lock.current) return;
    setError(''); setItems(null); startForm(null); setSelected(key); refresh(n=>n+1);
  }
  useEffect(()=>{
    let current=true;
    readList(workspace,selected).then(result=>{
      if(current) {setError(result.error??''); setItems(result.error?null:result.items);}
    }).catch(()=>{if(current) setError(unavailable);});
    return ()=>{current=false;};
  },[selected,workspace,revision]);

  async function save(change:Change) {
    if(lock.current || !items) return;
    lock.current=true; setBusy(true); setError('');
    try {
      const {item,error}=await changeItem(workspace,selected,change);
      if(!item) {setError(error??unavailable);return;}
      setItems(change.kind==='add' ? [...items,item]
        : change.kind==='remove' ? items.filter(x=>x.id!==item.id)
        : items.map(x=>x.id===item.id?item:x));
      if(change.kind==='edit'||change.kind==='add'||editing?.id===item.id) startForm(null);
    } catch {setError(unavailable);}
    finally {lock.current=false;setBusy(false);}
  }
  return <section id="checklists-materiel" className={'rm-panel '+css.panel} aria-labelledby="checklists-title">
    <div className={css.top}>
      <h2 id="checklists-title">{tr('Checklists matériel')}</h2>
      <button type="button" className="secondary" disabled={busy} onClick={()=>selectList(selected)}>{tr('Actualiser')}</button>
    </div>
    <p className="muted">{tr('Cochez chaque article après vérification. Ces listes sont partagées entre les managers de votre espace.')}</p>
    <div className={css.tabs} role="group" aria-label={tr('Choisir une liste')}>
      {lists.map(([key,title])=><button key={key} type="button" aria-pressed={selected===key}
        disabled={busy} onClick={()=>{if(selected!==key)selectList(key);}}><Icon name={key}/>{tr(title)}</button>)}
    </div>
    <div aria-live="polite">
      {error&&<p className="notice error" role="alert">{tr(error)}</p>}
      {!items&&!error&&<p>{tr('Chargement de la liste…')}</p>}
      {items&&<div className={css.top}>
        <strong>{tr(lists.find(([key])=>key===selected)![1])}</strong>
        <span className={css.count}>{done} / {items.length} {tr('vérifiés')}</span>
      </div>}
    </div>
    {items&&<>
      {items.length>0&&<progress className={css.progress} value={done} max={items.length} aria-label={tr('Articles vérifiés')}/>}
      <form className={css.add} onSubmit={e=>{
        e.preventDefault();
        void save(editing?{kind:'edit',id:editing.id,version:editing.version,label,quantity}:{kind:'add',label,quantity});
      }}>
        <label>{tr('Article')}<input dir="auto" ref={input} value={label} maxLength={120} required disabled={busy}
          onChange={e=>setLabel(e.target.value)}/></label>
        <label>{tr('Quantité facultative')}<input dir="auto" placeholder={tr('Ex. 2 rouleaux')} value={quantity}
          maxLength={40} disabled={busy} onChange={e=>setQuantity(e.target.value)}/></label>
        <button className="rm-primary" disabled={busy||!label.trim()}>{tr(editing?'Enregistrer':'Ajouter')}</button>
        {editing&&<button type="button" className="secondary" disabled={busy} onClick={()=>startForm(null)}>{tr('Annuler')}</button>}
      </form>
      {editing&&<small>{tr('Après modification, l’article sera à vérifier de nouveau.')}</small>}
      {selected==='protection'&&!editing&&suggestions.length>0&&<div className={css.suggestions}>
        <small>{tr('Suggestions à ajouter')}</small>
        {suggestions.map(p=><button className="secondary" type="button" key={p} disabled={busy||!!label||!!quantity}
          onClick={()=>void save({kind:'add',label:p,quantity:''})}>+ {p}</button>)}
      </div>}
      {!items.length&&<p className="muted">{tr('Aucun article dans cette liste.')}</p>}
      <ul className={css.items}>{items.map(item=><li key={item.id}>
        <label className="check"><input type="checkbox" checked={item.checked} disabled={busy||!!editing}
          onChange={e=>void save({kind:'check',id:item.id,version:item.version,checked:e.target.checked})}/>
          <bdi>{item.label}</bdi>{item.quantity&&<bdi className={css.count}>{item.quantity}</bdi>}
        </label>
        <div>
          <button type="button" className="secondary" disabled={busy||!!editing}
            onClick={()=>startForm(item)}>{tr('Modifier')}</button>
          <button type="button" className="link" disabled={busy||!!editing} onClick={()=>{
            if(window.confirm(tr('Retirer cet article de la liste ?')+' '+item.label))
              void save({kind:'remove',id:item.id,version:item.version,confirmed:true});
          }}>{tr('Supprimer')}</button>
        </div>
      </li>)}</ul>
    </>}
  </section>;
}
