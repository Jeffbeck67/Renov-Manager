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
const record = (data) => ({ id: randomUUID(), workspace_id, ...data });
const tables = {
  tasks: [], projects: [], clients: [], artisans: [], task_templates: [], task_template_items: [],
  task_quality_checks: [], task_reports: [], task_dependencies: [],
  memberships: [{ workspace_id, user_id: user.id, role: 'manager', active: true }],
};
const endpointObject = 'application/vnd.pgrst.object+json';
const invites = [];
const toSegment = (data) => Buffer.from(JSON.stringify(data)).toString('base64url');

function matches(row, params) {
  for (const [key, probe] of params) {
    if (probe.startsWith('eq.') && String(row[key]) !== probe.slice(3)) return false;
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
  if (request.pathname === '/auth/v1/token' && req.method === 'POST' && body.email === email && body.password === 'fixture-only') {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = toSegment({ alg: 'HS256', typ: 'JWT' }) + '.' + toSegment({ exp, sub: user.id }) + '.fixture';
    return send({ access_token: token, token_type: 'bearer', refresh_token: 'fixture-only', expires_in: 3600, expires_at: exp, user });
  }
  if (request.pathname === '/auth/v1/user') {
    return req.headers.authorization?.split('.')[2] === 'fixture'
      ? send(user) : send({ message: 'Fixture session missing' }, 401);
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
  const hit = request.pathname.match(/^\/rest\/v1\/([a-z_]+)$/u);
  const table = hit && tables[hit[1]];
  if (table) {
    if (req.method === 'POST' && hit[1] === 'artisans') {
      const row = record({ ...body, user_id: null, active: true });
      table.push(row);
      return send(req.headers.accept === endpointObject ? row : [row], 201);
    }
    if (req.method === 'POST' && hit[1] === 'tasks') {
      table.push(record({ ...body, status: 'todo', version: 1 }));
      return send(null, 201);
    }
    const rows = table.filter(row => matches(row, request.searchParams)).slice(0, Number(request.searchParams.get('limit') ?? table.length));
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
