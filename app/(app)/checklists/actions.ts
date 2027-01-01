'use server';

import {createClient} from '@/lib/supabase/server';
import {managerMembership} from '@/lib/workspace';
import {isProjectId} from '@/lib/renov-ai-plan';
import {isList,validChange,type Change,type Item,type ListKey} from '@/lib/checklists';

const table='material_checklist_items';
const fields='id,label,quantity,checked,version';
const unavailable='Liste indisponible. Réessayez dans un instant.';

async function manager(workspace:string,key:ListKey) {
  if (!isProjectId(workspace) || !isList(key)) return null;
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if (!user) return null;
  const {data,error}=await managerMembership(db,user.id);
  return error || data?.workspace_id!==workspace ? null : db;
}

export async function readList(workspace:string,key:ListKey):Promise<{items:Item[];error?:string}> {
  const db=await manager(workspace,key);
  if (!db) return {items:[],error:unavailable};
  const items:Item[]=[];
  const size=200;
  for (let start=0; ; start+=size) {
    const {data,error}=await db.from(table).select(fields).eq('workspace_id',workspace).eq('list_key',key)
      .order('created_at').order('id').range(start,start+size-1);
    if (error || !data) return {items:[],error:unavailable};
    items.push(...data);
    if (data.length<size) return {items};
  }
}

export async function changeItem(workspace:string,key:ListKey,change:Change):Promise<{item?:Item;error?:string}> {
  if (!validChange(change)) return {error:'Vérifiez le nom et la quantité.'};
  const db=await manager(workspace,key);
  if (!db) return {error:unavailable};
  const target=db.from(table);
  const request=change.kind==='add'
    ? target.insert({workspace_id:workspace,list_key:key,label:change.label.trim(),quantity:change.quantity.trim()})
    : (change.kind==='remove' ? target.delete() : target.update(change.kind==='check'
        ? {checked:change.checked}
        : {label:change.label.trim(),quantity:change.quantity.trim(),checked:false}))
      .eq('workspace_id',workspace).eq('list_key',key).eq('id',change.id).eq('version',change.version);
  const {data,error}=await request.select(fields).maybeSingle();
  if (error?.code==='23505') return {error:'Cet article figure déjà dans cette liste.'};
  if (error) return {error:unavailable};
  if (!data) return {error:'La liste a changé. Actualisez-la avant de continuer.'};
  return {item:data};
}
