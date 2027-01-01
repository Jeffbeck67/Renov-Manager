import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';

const url = new URL(process.env.RENOV_E2E_URL ?? 'http://127.0.0.1:3100');
assert.ok(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname),
  'Les tests écrivent des données de test : utiliser uniquement une instance locale reliée à une base jetable.');
assert.equal(process.env.RENOV_E2E_DISPOSABLE, 'yes', 'Confirmer que la base locale est jetable.');
const email = process.env.RENOV_E2E_MANAGER_EMAIL;
const password = process.env.RENOV_E2E_MANAGER_PASSWORD;
assert.ok(email && password, 'Utiliser un manager fictif déjà rattaché à un espace de test.');
const tag = 'Audit ' + randomUUID().slice(0, 8);
let browser;
let context;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.RENOV_E2E_CHROMIUM || undefined });
  context = await browser.newContext({ baseURL: url.origin, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(7500);
  const page = await context.newPage();
  await page.goto('/connexion');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByRole('heading', { name: 'Tableau de bord', exact: true }).waitFor();
  await page.close();
});
after(async () => { await browser?.close(); });

const steps = ['Préparation du chantier', 'Carrelage et plâtre', 'Plomberie sanitaire', 'Électricité'];
async function createProject(page, { name, client, preset, omitElectrical = false, rename }) {
  await page.goto('/?view=projects&new=1');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nom', { exact: true }).fill(name);
  if (client) {
    await dialog.locator('select[name=client_id]').selectOption('new');
    await dialog.getByLabel('Nom du client').fill(client);
  }
  if (preset) {
    await dialog.getByLabel('Type de chantier').selectOption({ label: 'Rénovation de salle de bain' });
    await dialog.getByText('Tâches principales (4)', { exact: true }).waitFor();
    if (omitElectrical) await dialog.getByRole('checkbox', { name: 'Électricité' }).uncheck();
    if (rename) {
      const row = dialog.getByRole('checkbox', { name: 'Préparation du chantier' }).locator('../..');
      await row.getByText('Renommer', { exact: true }).click();
      await row.getByLabel('Intitulé de la tâche').fill(rename);
    }
  }
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
  await page.getByRole('heading', { name, exact: true }).first().waitFor();
  await page.waitForURL(u => u.searchParams.has('project') && !u.searchParams.has('new'));
}
function tasks(page) { return page.locator('article.rm-task'); }
async function assertTaskNames(page, names) {
  assert.equal(await tasks(page).count(), names.length);
  for (const name of names) await tasks(page).getByRole('link', { name: new RegExp(name, 'u') }).waitFor();
}

test('client sans coordonnées et quatre tâches de salle de bain, enregistrés après actualisation', async () => {
  const page = await context.newPage();
  try {
    const client = tag + ' Client';
    await createProject(page, { name: tag + ' Salle de bain', client, preset: true });
    await page.reload();
    await page.getByText('Client : ' + client, { exact: true }).waitFor();
    await assertTaskNames(page, steps);
  } finally { await page.close(); }
});

test('personnalisation du modèle : tâche décochée, renommage et chantier libre', async () => {
  const page = await context.newPage();
  try {
    const rename = tag + ' Dépose';
    await createProject(page, { name: tag + ' Salle de bain personnalisée', preset: true, omitElectrical: true, rename });
    await assertTaskNames(page, [rename, steps[1], steps[2]]);
    await createProject(page, { name: tag + ' Chantier libre' });
    assert.equal(await tasks(page).count(), 0);
  } finally { await page.close(); }
});

test('le changement de statut persiste après actualisation', async () => {
  const page = await context.newPage();
  try {
    await createProject(page, { name: tag + ' Statuts', preset: true });
    const card = tasks(page).filter({ has: page.getByRole('link', { name: /Préparation du chantier/u }) });
    await card.getByLabel('Statut — Préparation du chantier', { exact: true }).selectOption('doing');
    const inProgress = page.locator('.rm-column').filter({ has: page.getByRole('heading', { name: /^En cours/u }) });
    await inProgress.getByRole('link', { name: /Préparation du chantier/u }).waitFor();
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
    await page.reload();
    await inProgress.getByRole('link', { name: /Préparation du chantier/u }).waitFor();
  } finally { await page.close(); }
});

test('une fiche sans compte est créée sans adresse et apparaît dans les choix d’assignation', async () => {
  const page = await context.newPage();
  try {
    const name = tag + ' Artisan';
    await createProject(page, { name: tag + ' Chantier de test' });
    const project = new URL(page.url()).searchParams.get('project');
    await page.goto('/?view=artisans&new=1');
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nom', { exact: true }).fill(name);
    await dialog.getByRole('button', { name: 'Créer la fiche', exact: true }).click();
    await page.waitForURL(u => u.searchParams.has('person'));
    await page.getByText('Fiche artisan créée sans compte.', { exact: true }).waitFor();
    await page.goto('/?view=tasks&new=1&project=' + project);
    const select = page.getByRole('dialog').locator('select[name=artisan_id]');
    const assigned = await select.selectOption({ label: name });
    assert.equal(assigned.length, 1);
  } finally { await page.close(); }
});

test('la création avec invitation génère un lien sans envoyer de message', async () => {
  const page = await context.newPage();
  try {
    const name = tag + ' Collaborateur';
    await page.goto('/?view=artisans&new=1');
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nom', { exact: true }).fill(name);
    await dialog.getByRole('checkbox', { name: 'Générer une invitation à l’application' }).check();
    await dialog.getByLabel('Adresse e-mail (obligatoire pour l’invitation)').fill(randomUUID() + '@example.test');
    await dialog.getByRole('button', { name: 'Créer et générer l’invitation', exact: true }).click();
    await page.waitForURL(u => u.searchParams.has('person'));
    await page.getByText('Fiche créée. Le lien d’invitation est prêt à être partagé.', { exact: true }).waitFor();
  } finally { await page.close(); }
});

test('la modification d’une tâche validée exige une confirmation de réouverture', async () => {
  const page = await context.newPage();
  try {
    await createProject(page, { name: tag + ' Validation', preset: true });
    const card = tasks(page).filter({ has: page.getByRole('link', { name: /Préparation du chantier/u }) });
    await card.getByLabel('Statut — Préparation du chantier', { exact: true }).selectOption('done');
    await card.getByRole('button', { name: 'Valider les travaux' }).click();
    await card.getByText('✓ Validée', { exact: true }).waitFor();
    await card.getByRole('link', { name: /Préparation du chantier/u }).click();
    const modal = page.getByRole('dialog');
    await modal.locator('select[name=status]').selectOption('doing');
    const confirm = modal.getByRole('checkbox', { name: /Je confirme la réouverture/u });
    assert.equal(await confirm.getAttribute('required'), '');
    await modal.getByRole('button', { name: 'OK' }).click();
    assert.equal(await modal.isVisible(), true);
    await confirm.check();
    await modal.getByRole('button', { name: 'OK' }).click();
    await modal.waitFor({ state: 'hidden' });
    await page.reload();
    assert.equal(await card.getByLabel('Statut — Préparation du chantier', { exact: true }).inputValue(), 'doing');
    assert.equal(await card.getByText('✓ Validée', { exact: true }).count(), 0);
  } finally { await page.close(); }
});

test('le tableau affiche le déplacement immédiatement, puis revient en arrière en cas de conflit', { skip: email !== 'manager@example.test' || password !== 'fixture-only' }, async () => {
  const page = await context.newPage();
  try {
    await createProject(page, { name: tag + ' Concurrence', preset: true });
    const inColumn = heading => page.locator('.rm-column').filter({ has: page.getByRole('heading', { name: heading }) });
    const status = container => container.getByLabel('Statut — Préparation du chantier', { exact: true });
    const todo = inColumn(/^À faire/u);
    const doing = inColumn(/^En cours/u);
    await status(todo).selectOption('doing');
    assert.equal(await status(doing).getAttribute('aria-busy'), 'true');
    await page.getByRole('alert').filter({ hasText: 'Le déplacement n’a pas été enregistré.' }).waitFor();
    assert.equal(await status(todo).inputValue(), 'todo');
    assert.equal(await status(doing).count(), 0);
  } finally { await page.close(); }
});

test('la durée choisie persiste et l’édition refuse une fin avant le début', async () => {
  const page = await context.newPage();
  try {
    const name = tag + ' Avec durée';
    await createProject(page, { name: tag + ' Durées' });
    const projectUrl = page.url();
    const id = new URL(projectUrl).searchParams.get('project');
    await page.goto('/?view=tasks&new=1&project=' + id);
    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name=name]').fill(name);
    const durations = dialog.locator('select[name=labour_hours]');
    assert.deepEqual(await durations.locator('option').evaluateAll(options => options.map(o => o.value)),
      ['', '2', '4', '8', '16', '24', '40', '80', '120', '160', '240']);
    await durations.selectOption('4');
    await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.goto(projectUrl);
    const card = tasks(page).filter({ hasText: name });
    await card.getByText(/Charge estimée : 4 h/u).waitFor();
    await card.getByRole('link', { name: new RegExp(name, 'u') }).click();
    await dialog.locator('input[name=start_date]').fill('2027-01-03');
    await dialog.locator('input[name=end_date]').fill('2027-01-02');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await dialog.getByRole('alert').filter({ hasText: /fin.*début/iu }).waitFor();
  } finally { await page.close(); }
});


test('le chantier est prioritaire, regroupement et langue globale français-arabe', async () => {
  const page=await context.newPage();
  try {
    const name=tag+' Regroupement';
    await createProject(page,{name,preset:true});
    await page.goto('/?view=tasks&filter=open');
    const projectFilter=page.locator('.rm-task-toolbar select');
    await projectFilter.selectOption({label:name});
    await tasks(page).first().waitFor();
    assert.equal(await tasks(page).count(),4);
    const first=tasks(page).first();
    assert.equal(await first.locator('.rm-task-project').innerText(),name);
    assert.equal(await first.locator('.rm-task-project').evaluate(e=>e.nextElementSibling?.classList.contains('rm-priority')),true);
    assert.equal(await page.locator('.rm-translation').count(),0);
    await page.getByRole('button',{name:'Par chantier',exact:true}).click();
    await page.locator('.rm-task-group').first().waitFor();
    assert.equal(await page.locator('.rm-task-group').count(),1);
    assert.equal(await tasks(page).count(),4);
    await page.reload();
    await page.getByRole('button',{name:'Par chantier',exact:true,pressed:true}).waitFor();
    await page.locator('#rm-language-select').selectOption('ar');
    await page.waitForFunction(()=>document.documentElement.dir==='rtl');
    await page.getByRole('button',{name:'حسب المشروع',exact:true,pressed:true}).waitFor();
    assert.equal(await page.locator('.rm-translation').count(),0);
    await page.locator('#rm-language-select').selectOption('fr');
    await page.getByRole('button',{name:'Par statut',exact:true}).click();
  } finally { await page.close(); }
});


test('tableau de bord : horizons sans date, priorité persistante et interface arabe',async()=>{
 const page=await context.newPage();
 try{
  const name=tag+' Horizons';
  await createProject(page,{name,preset:true});
  await page.goto('/?view=dashboard');
  const section=page.locator('.rm-operational');
  await section.getByRole('heading',{name:'Priorités opérationnelles',exact:true}).waitFor();
  await section.getByRole('button',{name:'Par chantier',exact:true}).click();
  const project=section.locator('tr').filter({has:page.getByRole('link',{name,exact:true})});
  await project.locator('td.later').getByRole('link',{name:'Préparation du chantier',exact:true}).waitFor();
  await section.getByRole('button',{name:'Par priorité',exact:true}).click();
  const more=section.locator('.rm-operation-column.later').getByRole('button',{name:/Afficher toutes les tâches/});
  if(await more.count())await more.click();
  const card=section.locator('.rm-operation-card').filter({has:page.getByRole('link',{name,exact:true})}).filter({has:page.getByRole('link',{name:'Préparation du chantier',exact:true})});
  await card.locator('select').selectOption('urgent');
  await section.locator('.rm-operation-column.now').locator('.rm-operation-card').filter({has:page.getByRole('link',{name,exact:true})}).getByRole('link',{name:'Préparation du chantier',exact:true}).waitFor();
  await page.reload();
  await section.locator('.rm-operation-column.now').locator('.rm-operation-card').filter({has:page.getByRole('link',{name,exact:true})}).getByRole('link',{name:'Préparation du chantier',exact:true}).waitFor();
  await page.locator('#rm-language-select').selectOption('ar');
  await page.waitForFunction(()=>document.documentElement.dir==='rtl');
  await section.getByRole('heading',{name:'الأولويات التشغيلية',exact:true}).waitFor();
  await page.locator('#rm-language-select').selectOption('fr');
  await section.getByRole('heading',{name:'Priorités opérationnelles',exact:true}).waitFor();
 }finally{await page.close();}
});
