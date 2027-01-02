/** API locale simulée. Ne démontre ni PostgreSQL, ni les droits, ni les transactions. */
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

const host = '127.0.0.1';
const port = 3101;
const workspace_id = 'e882516c-0f39-4ed1-b83b-6719c47d45a4';
const email = 'manager@example.test';
const user = {
  id: '36a374bf-b27e-4114-a113-c514588afdcb', email, aud: 'authenticated', role: 'authenticated',
  app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
};
const artisanUser = {...user,id:'f60bbfba-3fce-4aa3-96d2-8a55dde001eb',email:'artisan@example.test'};
const artisanId = 'c0d3bfe5-cf90-4134-a2d9-efc308fcaeeb';
const simpleProject = 'c0d3bfe5-cf90-4134-a2d9-efc308fcaeec';
const recordsFor = (actor) => [
  ...(actor?.id===user.id ? [{kind:'account',user_id:artisanUser.id,target_id:artisanUser.id,display_name:'Samir',role:'artisan'}]
    : [{kind:'account',user_id:user.id,target_id:user.id,display_name:'Camille',role:'manager'}])
].map(r=>({...r,workspace_id,workspace_name:'Atelier fictif',has_access:true}));
const record = (data) => ({ id: randomUUID(), workspace_id, ...data });
const other='fa971876-b48a-4260-bdcc-34a02d75c211';
const tables = {
  profiles:[{id:user.id,full_name:'Camille'},{id:artisanUser.id,full_name:'Samir'}],
  workspaces:[{id:workspace_id,name:'Atelier fictif'},{id:other,name:'Annexe fictive'}],
  tasks: [], projects: [], clients: [], artisans: [], task_templates: [], template_materials: [], material_checklist_items: [],
  detailed_quotes:[record({project_id:simpleProject,reference:'D-42',title:'Menuiserie',issued_on:'2026-11-14',total_ttc:320,lines:[{label:'Fenêtre oscillo-battante'}]})],
  project_receptions:[record({id:'54066d92-3eed-4452-a14b-565c471a9228',project_id:simpleProject,visit_date:'2026-12-10',notes:'Contrôle des façades'})],
  reception_reservations:[record({project_id:simpleProject,reception_id:'54066d92-3eed-4452-a14b-565c471a9228',title:'Poignée à remplacer'})],
  reception_signed_records:[],reception_manager_delivery:[],project_finance:[],
  task_quality_checks: [], task_reports: [], task_dependencies: [], materials: [], material_requests: [],
  memberships: [{ workspace_id, user_id: user.id, role: 'manager', active: true }],
};
if (process.env.RENOV_E2E_TEST_SIMPLE==='yes') {
  tables.memberships.push(record({workspace_id:other,user_id:user.id,role:'manager',active:true}));
  tables.artisans.push(record({id:artisanId,user_id:artisanUser.id,name:'Samir',active:true}));
  tables.memberships.push(record({user_id:artisanUser.id,role:'artisan',active:true}));
  tables.projects.push(record({id:simpleProject,name:'Chantier de test mobile',status:'in_progress'}));
  tables.tasks.push(record({title:'Poser les joints',project_id:simpleProject,artisan_id:artisanId,status:'todo',version:1}));
}
tables.personal_todos=[];
const endpointObject = 'application/vnd.pgrst.object+json';
const invites = [];
const toSegment = (data) => Buffer.from(JSON.stringify(data)).toString('base64url');

function matches(row, params) {
  for (const [key, probe] of params) {
    if(probe==='is.null'&&row[key]!=null)return false;
    if (probe.startsWith('eq.') && String(row[key]) !== probe.slice(3)) return false;
    if (probe.startsWith('in.(') && !probe.slice(4,-1).split(',').includes(String(row[key]))) return false;
    if (probe === 'is.null' && row[key] != null) return false;
  }
  return true;
}
async function handler(req, res) {
  const request = new URL(req.url, 'http://' + host);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
  const send = (payload, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
  };
  const signingIn = [user,artisanUser].find(actor=>actor.email===body.email);
  const actor = req.headers.authorization?.split('.')[2] === 'fixture-artisan' ? artisanUser : req.headers.authorization?.split('.')[2] === 'fixture' ? user : null;
  if (request.pathname === '/auth/v1/token' && req.method === 'POST' && signingIn && body.password === 'fixture-only') {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = toSegment({ alg: 'HS256', typ: 'JWT' }) + '.' + toSegment({ exp, sub: signingIn.id }) + (signingIn.id===user.id ? '.fixture' : '.fixture-artisan');
    return send({ access_token: token, token_type: 'bearer', refresh_token: 'fixture-only', expires_in: 3600, expires_at: exp, user:signingIn });
  }
  if (request.pathname === '/auth/v1/user') {
    return actor ? send(actor) : send({ message: 'Fixture session missing' }, 401);
  }
  if (request.pathname === '/rest/v1/rpc/independent_task_team') return send(recordsFor(actor));
  if (request.pathname === '/rest/v1/rpc/apply_voice_plan' && actor===user && body.p_workspace===workspace_id) {
    return send({mode:body.p_plan.mode,project:null,count:body.p_plan.rows.length});
  }
  if (request.pathname === '/rest/v1/rpc/save_independent_team_task' && actor) {
    const row=record({title:body.p_title,user_id:actor.id,assignee_id:body.p_target,starts_at:body.p_start,ends_at:body.p_end,is_done:false});
    tables.personal_todos.push(row);
    return send(row.id);
  }
  if (request.pathname === '/rest/v1/rpc/artisan_advance_task' && actor?.id===artisanUser.id) {
    const row=tables.tasks.find(t=>t.id===body.p_task&&t.artisan_id===artisanId&&t.version===body.p_version);
    const next = row?.status==='todo' ? 'doing' : row?.status==='doing' ? 'done' : null;
    if (!row || next!==body.p_status) return send({message:'Transition refusée dans la fixture'},409);
    row.status=next;row.version++;return send(null);
  }
  if (request.pathname === '/rest/v1/rpc/accept_artisan_invites') return send(null);
  if (request.pathname === '/rest/v1/rpc/list_artisan_invite_status') return send(invites);
  if (request.pathname === '/rest/v1/rpc/artisan_invite_link') return send('fixture-invite-link');
  if (request.pathname === '/rest/v1/rpc/create_invited_collaborator') {
    const person = record({ name: body.p_name, email: body.p_email, phone: body.p_phone, active: true, user_id: null });
    tables.artisans.push(person);
    invites.push({ artisan_id: person.id, role: body.p_role, status: 'pending', expires_at: new Date(Date.now() + 604800000).toISOString() });
    return send(person.id);
  }
  if (request.pathname === '/rest/v1/rpc/create_project_plan') {
    const client = body.p_new_client_name ? record({ name: body.p_new_client_name }) : null;
    const project = record({
      name: body.p_name, address: body.p_address, description: body.p_description,
      client_id: client?.id ?? body.p_client, status: 'preparation',
    });
    if (client) tables.clients.push(client);
    tables.projects.push(project);
    for (const task of body.p_tasks) {
      tables.tasks.push(record({ ...task, project_id: project.id, status: 'todo', priority: task.priority ?? 'normal', version: 1 }));
    }
    return send(project.id);
  }
  const pvSnapshot=id=>{
    const r=tables.project_receptions.find(x=>x.id===id);
    const p=tables.projects.find(x=>x.id===r?.project_id);
    if(!p||!r)return null;
    const reserves=tables.reception_reservations.filter(x=>x.reception_id===id);
    return {hash:(reserves.length+1).toString(16).padStart(64,'0'),data:{reception_id:id,workspace_id,project_id:p.id,
      project:p.name,address:p.address??'Rue des travaux',client:'Marie Exemple',company:'Atelier fictif',
      date:r.visit_date,status:r.status,notes:r.notes,reserves,
      works:tables.tasks.filter(t=>t.project_id===p.id&&t.status==='done').map(t=>t.title)}};
  };
  if(request.pathname==='/rest/v1/rpc/open_project_reception'&&actor===user&&body.p_workspace===workspace_id){
    const p=tables.projects.find(p=>p.id===body.p_project&&p.workspace_id===body.p_workspace);
    if(!p)return send(null,403);
    let visit=tables.project_receptions.find(r=>r.project_id===p.id);
    if(!visit){
      visit=record({project_id:p.id,visit_date:'2027-01-01',status:'draft',version:1});
      tables.project_receptions.push(visit);
    }
    return send(visit.id);
  }
  const receipt=body.p_reception;
  if(request.pathname==='/rest/v1/rpc/reception_signing_preview')return send(actor===user?pvSnapshot(receipt):null);
  if(request.pathname==='/rest/v1/rpc/record_reception_signature'&&actor===user){
    const preview=pvSnapshot(receipt);
    if(!preview||preview.hash!==body.p_hash)return send({code:'40001',message:'reception_changed'},409);
    if(tables.reception_signed_records.some(s=>s.reception_id===receipt))return send(null);
    tables.reception_signed_records.push(record({reception_id:receipt,snapshot:structuredClone(preview.data),outcome:body.p_outcome,
      signatory_client:body.p_client,signatory_manager:body.p_manager,client_signature:body.p_client_strokes,manager_signature:body.p_manager_strokes,
      signed_at:new Date().toISOString(),content_hash:'a'.repeat(64)}));
    return send(receipt);
  }
  const hit = request.pathname.match(/^\/rest\/v1\/([a-z_]+)$/u);
  const table = hit && tables[hit[1]];
  if (table) {
    if(['project_receptions','reception_reservations'].includes(hit[1])&&actor===user&&req.method==='POST'){
      const row=record({version:1,...body});table.push(row);
      return send(req.headers.accept===endpointObject?row:[row],201);
    }
    if(hit[1]==='material_checklist_items') {
      if(actor!==user) return send({message:'Accès refusé'},403);
      if(req.method==='POST') {
        const item=record({...body,checked:false,version:1});
        table.push(item);
        return send(item,201);
      }
      const found=table.filter(x=>matches(x,request.searchParams));
      if(req.method==='GET') {
        const start=Number(request.searchParams.get('offset')??0);
        return send(found.slice(start,start+Number(request.searchParams.get('limit')??200)));
      }
      const item=found[0];
      if(!item) return send(null);
      if(req.method==='PATCH') Object.assign(item,body,{version:item.version+1});
      if(req.method==='DELETE') table.splice(table.indexOf(item),1);
      return send(item);
    }
    if (req.method === 'POST' && hit[1] === 'artisans') {
      const row = record({ ...body, user_id: null, active: true });
      table.push(row);
      return send(req.headers.accept === endpointObject ? row : [row], 201);
    }
    if(req.method==='POST'&&hit[1]==='task_reports'&&actor===user){
      table.push(record({...body,created_at:new Date().toISOString()}));
      return send(null,201);
    }
    if (req.method === 'POST' && hit[1] === 'tasks') {
      table.push(record({ ...body, status: 'todo', version: 1 }));
      return send(null, 201);
    }
    const rows = table.filter(row => {
      if(hit[1]==='personal_todos' && (!actor || (row.user_id!==actor.id&&row.assignee_id!==actor.id))) return false;
      if(hit[1]==='tasks' && actor?.id===artisanUser.id && row.artisan_id!==artisanId) return false;
      return matches(row, request.searchParams);
    }).slice(Number(request.searchParams.get('offset')??0)).slice(0, Number(request.searchParams.get('limit') ?? table.length));
    if (req.method === 'PATCH' && hit[1] === 'tasks') {
      if ('validated_by' in body || 'version' in body) return send({ message: 'Colonne écrite par le serveur uniquement' }, 403);
      if (body.status) await new Promise(resolve => setTimeout(resolve, 500));
      if (body.status === 'doing' && rows.some(r => tables.projects.find(p => p.id === r.project_id)?.name.endsWith(' Concurrence'))) {
        return send(null); // Simulation d’une écriture concurrente entre lecture et mise à jour.
      }
      for (const row of rows) {
        const updated = { ...row, ...body, version: row.version + 1 };
        if (updated.status !== 'done' || !updated.validated_at) {
          updated.validated_at = null;
          updated.validated_by = null;
        } else if (body.validated_at) updated.validated_by = user.id;
        if (Boolean(updated.validated_at) !== Boolean(updated.validated_by) || (updated.validated_at && updated.status !== 'done')) {
          return send({ message: 'État de validation incohérent dans la fixture' }, 400);
        }
        Object.assign(row, updated);
      }
    }
    else if (req.method !== 'GET') return send({ message: 'Méthode hors scénario de test' }, 405);
    return send(req.headers.accept === endpointObject ? rows[0] ?? null : rows);
  }
  return send({ message: 'Route hors scénario de test : ' + request.pathname }, 404);
}
createServer((req, res) => void handler(req, res).catch(() => {
  res.statusCode = 500;
  res.end('Erreur de la fixture');
})).listen(port, host);
