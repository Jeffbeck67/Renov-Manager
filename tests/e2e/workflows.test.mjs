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

test('checklists matériel sur mobile, contrôle, modification, persistance et séparation des lieux', async () => {
  const page=await context.newPage();
  try {
    await page.goto('/?view=dashboard#checklists-materiel');
    const panel=page.locator('#checklists-materiel');
    const button=(name)=>panel.getByRole('button',{name,exact:true});
    const item=panel.getByLabel('Article',{exact:true});
    const field=panel.getByLabel('Quantité facultative');
    await item.waitFor();
    for (const title of ['Camion','Garage 1','Garage 2','Garage 3','Stockage rue de Hapsheim','Protection des sols et du chantier']) {
      await button(title).waitFor();
    }
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(process.env.RENOV_CAPTURE==='yes') {
      await panel.screenshot({path:'../controles/checklists-mobile.png'});
      await page.setViewportSize({width:1366,height:940});
      await panel.screenshot({path:'../controles/checklists-bureau.png'});
      await page.setViewportSize({width:390,height:844});
    }
    await button('Camion').click();
    await item.fill(tag);
    await field.fill('2 rouleaux');
    await button('Ajouter').click();
    const row=panel.getByRole('listitem').filter({hasText:tag});
    await row.getByRole('checkbox').click();
    await panel.getByText(/1 \/ 1 vérifiés/).waitFor();
    await button('Garage 1').click();
    await item.waitFor();
    assert.equal(await row.count(),0);
    await page.goto('/materiel');
    await button('Camion').click();
    await row.waitFor();
    assert.ok(await row.getByRole('checkbox').isChecked());
    await row.getByRole('button',{name:'Modifier'}).click();
    await field.fill('3 rouleaux');
    await button('Enregistrer').click();
    await row.getByText('3 rouleaux').waitFor();
    assert.equal(await row.getByRole('checkbox').isChecked(),false);
    page.once('dialog',d=>d.accept());
    await row.getByRole('button',{name:'Supprimer'}).click();
    await row.waitFor({state:'detached'});
    await page.locator('#rm-language-select').selectOption('ar');
    await panel.getByText('قوائم فحص المعدات',{exact:true}).waitFor();
    await button('المرآب 3').click();
    await panel.getByLabel('العنصر',{exact:true}).waitFor();
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.locator('#rm-language-select').selectOption('fr');
    await page.waitForFunction(()=>document.documentElement.lang==='fr');
  } finally {await page.close();}
});

test('assistant manuel, confirmation obligatoire et remise à zéro', {skip:email!=='manager@example.test'||password!=='fixture-only'},async()=>{
  await context.clearCookies({name:'rm_locale'});
  const page=await context.newPage();
  try {
    await page.goto('/assistant');
    await page.getByLabel('Que voulez-vous faire ?').selectOption('independent');
    await page.getByRole('button',{name:'Ajouter au brouillon'}).click();
    await page.getByLabel('Intitulé',{exact:true}).fill('Essai manuel');
    const apply=page.getByRole('button',{name:'Confirmer la création'});
    assert.ok(await apply.isDisabled());
    const confirm=page.getByRole('checkbox',{name:/J’ai vérifié/});
    await confirm.check();
    await page.getByLabel('Intitulé',{exact:true}).fill('Essai manuel corrigé');
    assert.ok(await apply.isDisabled());
    await confirm.check();
    await apply.click();
    await page.getByText(/1 tâche\(s\) enregistrée/).waitFor();
    assert.ok(await apply.isDisabled());
  } finally {await page.close();}
});

const onlyFixture={skip:email!=='manager@example.test'||password!=='fixture-only'||process.env.RENOV_E2E_TEST_SIMPLE!=='yes'};
const workspace='e882516c-0f39-4ed1-b83b-6719c47d45a4';
test('assistant local, reprise après perte de réponse et clé de demande stable',onlyFixture,async()=>{
 const page=await context.newPage();
 const requests=[];
 try{
  await page.route('**/api/renov-ai',route=>{
   const body=route.request().postDataJSON();
   if(body.action==='apply'){
    requests.push(body.request_id);
    if(requests.length===1)return route.abort();
   }
   return route.continue();
  });
  await page.goto('/assistant');
  await page.getByLabel('Description des travaux').fill('Rappel personnel ; acheter des gants');
  await page.getByRole('button',{name:'Analyser et préparer un brouillon'}).click();
  await page.getByText(/Brouillon local/).waitFor();
  const checkbox=page.getByRole('checkbox',{name:/J’ai vérifié/});
  const submit=page.getByRole('button',{name:'Confirmer la création'});
  await checkbox.check();await submit.click();
  await page.getByText(/Enregistrement incertain/).waitFor();
  await page.reload();
  await page.getByText(/Enregistrement incertain/).waitFor();
  assert.ok(await submit.isDisabled());
  await checkbox.check();await submit.click();
  await page.getByText(/tâche\(s\) enregistrée/).waitFor();
  assert.equal(requests.length,2);assert.equal(requests[0],requests[1]);
 }finally{await page.close();}
});

test('questions vocales, arrêt et refus des requêtes hors espace',onlyFixture,async()=>{
 const page=await context.newPage();
 try{
  await page.addInitScript(()=>{
   window.SpeechRecognition=class {
    start(){
     const transcript=window.spoken?'stop':'Priorités';
     setTimeout(()=>{this.onresult?.({results:[[{transcript}]]});this.onend?.();},60);
    }
    abort(){}
   };
   Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},speak(u){window.spoken=u.text;setTimeout(()=>u.onend?.(),60);}}});
  });
  await page.goto('/assistant');
  await page.getByRole('button',{name:'Consulter',exact:true}).click();
  await page.getByRole('button',{name:'Conversation vocale'}).click();
  await page.getByText('Tâches ouvertes par priorité').waitFor();
  await page.getByRole('button',{name:'Conversation vocale'}).waitFor();
  assert.match(await page.evaluate(()=>window.spoken),/priorité/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(process.env.RENOV_CAPTURE==='yes')await page.screenshot({path:'../controles/assistant-mobile.png',fullPage:true});
  const api=data=>context.request.post('/api/assistant',{data});
  assert.equal((await api({action:'ask',query:'Camion',workspace:randomUUID()})).status(),403);
  assert.equal((await api({action:'report',workspace,project:randomUUID(),query:'test',confirmed:true})).status(),409);
  assert.equal((await api({action:'report',workspace,project:'c0d3bfe5-cf90-4134-a2d9-efc308fcaeec',query:'test',confirmed:false})).ok(),false);
 }finally{await page.close();}
});

test('compte rendu confirmé, devis, PV, recherche PDF locale avec page',onlyFixture,async()=>{
 const page=await context.newPage();
 const button=name=>page.getByRole('button',{name,exact:true});
 try{
  await page.goto('/assistant');
  await button('Compte rendu').click();
  await page.getByLabel('Chantier à consulter').selectOption({label:'Chantier de test mobile'});
  await page.getByLabel('Tâche du chantier').selectOption({label:'Poser les joints'});
  await page.getByLabel('Note de chantier').fill('Joint hydrofuge terminé');
  assert.ok(await button('Enregistrer le compte rendu').isDisabled());
  await page.getByLabel(/J’ai relu/).check();
  await button('Enregistrer le compte rendu').click();
  await page.getByText('Compte rendu enregistré.').waitFor();
  await button('Documents').click();
  for(const [q,match] of [['hydrofuge',/Joint hydrofuge/],['poignee',/Poignée à remplacer/],['fenetre',/Fenêtre oscillo/]]){
   await page.getByLabel('Mots à rechercher').fill(q);
   await button('Rechercher').click();await page.locator('article').filter({hasText:match}).first().waitFor();
  }
  const {PDFDocument}=await import('pdf-lib');
  const pdf=await PDFDocument.create();
  pdf.addPage().drawText('Introduction');pdf.addPage().drawText('Renfort du linteau');
  let sent=0;page.on('request',r=>{if(r.method()==='POST')sent++;});
  await page.locator('input[type=file]').setInputFiles({name:'exemple.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await button('Fermer le PDF local').waitFor();
  await page.getByLabel('Mots à rechercher').fill('linteau');
  await button('Rechercher').click();
  await page.getByText('exemple.pdf · p. 2').waitFor();
  assert.equal(sent,0);
 }finally{await page.close();}
});

test('choix d’espace, requête périmée et accès directs par rôle',onlyFixture,async()=>{
 const page=await context.newPage();
 const worker=await browser.newContext({baseURL:url.origin});
 worker.setDefaultTimeout(7500);
 try{
  for(const [path,heading] of [['/entreprise','Paramètres entreprise'],['/profil','Mon profil'],['/notifications','Notifications']]){
   await page.goto(path);
   await page.getByRole('heading',{name:heading,exact:true}).waitFor();
  }
  await page.goto('/assistant');
  await page.getByLabel('Espace / مساحة العمل').selectOption({label:'Annexe fictive'});
  await page.getByRole('button',{name:'Changer d’espace'}).click();
  await page.waitForURL(u=>u.pathname==='/');
  assert.equal((await context.cookies()).find(c=>c.name.startsWith('renov_workspace_'))?.value,'fa971876-b48a-4260-bdcc-34a02d75c211');
  const ask=id=>page.evaluate(async workspace=>{
   const result=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'ask',query:'priorités',workspace})});
   return {status:result.status,body:await result.json()};
  },id);
  assert.equal((await ask(workspace)).status,403);
  assert.equal((await ask('fa971876-b48a-4260-bdcc-34a02d75c211')).body.total,0);
  const artisan=await worker.newPage();
  await artisan.goto('/connexion');
  await artisan.getByLabel('E-mail',{exact:true}).fill('artisan@example.test');
  await artisan.getByLabel('Mot de passe',{exact:true}).fill(password);
  await artisan.getByRole('button',{name:'Se connecter'}).click();
  await artisan.waitForURL(u=>u.pathname==='/interventions');
  for(const path of ['/assistant','/entreprise']){
   await artisan.goto(path);await artisan.waitForURL(u=>u.pathname==='/interventions');
  }
  for(const path of ['/profil','/notifications']){
   await artisan.goto(path);assert.equal(new URL(artisan.url()).pathname,path);
  }
  for(const path of ['/api/assistant','/api/renov-ai']){
   const result=await worker.request.post(path,{data:{action:'ask',query:'Camion',workspace}});
   assert.equal(result.status(),403);
  }
 }finally{
  await context.clearCookies({name:/^renov_workspace_/});await page.close();await worker.close();
 }
});

test('Réception mobile · aperçu, réserve illustrée, signatures tactiles et PDF figé',onlyFixture,async()=>{
 const mobile=await browser.newContext({baseURL:url.origin,viewport:{width:390,height:844},hasTouch:true,isMobile:true,storageState:await context.storageState()});
 const page=await mobile.newPage();
 page.setDefaultTimeout(11000);
 const cdp=await mobile.newCDPSession(page);
 const button=name=>page.getByRole('button',{name,exact:true});
 const ready=async()=>{
   const canvas=page.locator('canvas');
   await canvas.waitFor({state:'visible'});
   assert.ok(await canvas.evaluate(c=>c.width>1000&&c.height>1000));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 };
 async function sign(name,clear=false){
  await button(name).click();
  const modal=page.getByRole('dialog',{name});
  const pad=modal.getByRole('img');
  const trace=async()=>{
   const box=await pad.boundingBox();assert.ok(box.width>290);
   for(let i=0;i<12;i++){
    await cdp.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':'touchMove',
     touchPoints:[{x:box.x+35+i*19,y:box.y+box.height*(.48+.27*Math.sin(i)),id:1}]});
   }
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await modal.locator('polyline').waitFor();
  };
  await trace();
  if(process.env.RENOV_CAPTURE==='yes'&&name==='Signature de l’artisan')await page.screenshot({path:'../controles/signature-artisan-43.png'});
  if(clear){
   await button('Effacer').click();assert.ok(await button('Valider la signature').isDisabled());
   await trace();
   if(process.env.RENOV_CAPTURE==='yes')await page.screenshot({path:'../controles/signature-43.png'});
  }
  await button('Valider la signature').click();
  await modal.waitFor({state:'hidden'});
 }
 try{
  await createProject(page,{name:'Visite de réception'});
  const projectURL=page.url();
  await button('Réception').click();await ready();
  const visit=page.url();
  assert.ok(visit.includes('/reception-signature?id='));
  await page.goto(projectURL);await button('Réception').click();await ready();
  assert.equal(page.url(),visit);
  assert.ok(await button('Enregistrer la réception signée').isDisabled());
  await page.getByRole('link',{name:'+ Ajouter une réserve'}).click();
  const modal=page.getByRole('dialog');
  await modal.locator('input[name=title]').fill('Finition du seuil');
  const pixel=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=80;c.height=50;const ctx=c.getContext('2d');ctx.fillStyle='#287970';ctx.fillRect(0,0,80,50);return c.toDataURL().split(',')[1];});
  await modal.locator('input[type=file]').setInputFiles({name:'seuil.png',mimeType:'image/png',buffer:Buffer.from(pixel,'base64')});
  await modal.locator('img').waitFor();
  await button('OK').click();
  await page.waitForURL(visit);await ready();
  assert.equal(await page.getByRole('radio',{name:'Reçue sans réserve'}).count(),0);
  await page.getByRole('radio',{name:'Reçue avec réserves'}).check();
  await ready();
  if(process.env.RENOV_CAPTURE==='yes')await page.screenshot({path:'../controles/pv-mobile-43.png',fullPage:true});
  await sign('Signature du client',true);
  await page.getByLabel('Nom de l’artisan',{exact:true}).fill('Pierre Exemple');
  assert.equal(await page.locator('input[name=client_strokes]').inputValue(),'[]');
  await sign('Signature du client');await sign('Signature de l’artisan');
  assert.ok(await button('Enregistrer la réception signée').isDisabled());
  await page.getByLabel(/Les deux signataires/).check();
  await button('Enregistrer la réception signée').click();
  const link=page.getByRole('link',{name:'Télécharger la réception signée (PDF)'});
  await link.waitFor();await ready();
  const response=await mobile.request.get(await link.getAttribute('href'));
  assert.equal(response.headers()['content-type'],'application/pdf');
  assert.match(response.headers()['cache-control'],/no-store/);
  const {PDFDocument}=await import('pdf-lib');
  const pdf=await PDFDocument.load(await response.body());
  assert.equal(pdf.getTitle(),'Réception des travaux');
  assert.ok(pdf.getPageCount()>=1);
  await page.reload();await link.waitFor();
  assert.equal(await button('Enregistrer la réception signée').count(),0);
  const id=new URL(visit).searchParams.get('id');
  const oldDraft=await mobile.request.get('/api/reception-pdf?id='+id+'&draft='+'a'.repeat(64));
  assert.equal(oldDraft.status(),409);
  await page.goto('/documents?type=reception&reception='+id);
  await link.waitFor();assert.equal(page.url(),visit);
  await page.locator('#rm-language-select').selectOption('ar');
  await page.waitForFunction(()=>document.documentElement.dir==='rtl');
  await ready();
  await page.locator('#rm-language-select').selectOption('fr');
  await page.waitForFunction(()=>document.documentElement.dir==='ltr');
  await page.goto('/gestion?tab=reception');
  await page.getByRole('link',{name:'Voir la réception signée'}).first().waitFor();
 }catch(error){
  if(process.env.RENOV_CAPTURE==='yes')await page.screenshot({path:'../controles/pv-failure-43.png'});
  throw error;
 }finally{await mobile.close();}
});
