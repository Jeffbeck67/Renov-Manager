import {Tr} from '@/components/Language';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {managerMembership} from '@/lib/workspace';
import {allRows} from '@/lib/paged';
import AssistantPanel from './panel';
import Planner from './planner';

export default async function Assistant(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/connexion');
 const {data:m}=await managerMembership(db,user.id);
 if(!m)redirect('/interventions');
 const w=m.workspace_id;
 const [p,t,i,a,c]=await Promise.all([
  allRows(db.from('projects').select('id,name,status').eq('workspace_id',w).order('name').order('id')),
  allRows(db.from('task_templates').select('id,name,category,unit,minutes_per_unit,version').eq('workspace_id',w).eq('active',true).order('category').order('name').order('id')),
  allRows(db.from('template_materials').select('template_id,name,unit,coefficient,round_up').eq('workspace_id',w).order('id')),
  allRows(db.from('artisans').select('id,name').eq('workspace_id',w).eq('active',true).order('name').order('id')),
  allRows(db.from('clients').select('id,name').eq('workspace_id',w).order('name').order('id')),
 ]);
 if(!p.data||!t.data||!i.data||!a.data||!c.data)return <p role="alert"><Tr text="Impossible de charger le catalogue."/></p>;
 const active=p.data.filter(project=>['preparation','in_progress'].includes(project.status));
 return <div style={{maxWidth:1000,margin:'auto',padding:'18px 12px'}}>
  <header className="rm-heading"><div><h1><Tr text="Assistant IA chantier"/></h1></div><Link href="/"><Tr text="Retour au tableau de bord"/></Link></header>
  <AssistantPanel key={w} workspace={w} projects={p.data} active={active}
   planner={{user:user.id,workspace:w,projects:active,templates:t.data,materials:i.data,artisans:a.data,clients:c.data}}/>
 </div>;
}
