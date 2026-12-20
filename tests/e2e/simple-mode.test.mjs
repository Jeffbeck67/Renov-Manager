import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url = new URL(process.env.RENOV_E2E_URL ?? 'http://127.0.0.1:3100');
test('mode simple : deux comptes fictifs, mémorisation, assignation, intervention et validation', {
  skip: process.env.RENOV_E2E_TEST_SIMPLE !== 'yes',
}, async () => {
  assert.ok(url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname));
  assert.equal(process.env.RENOV_E2E_DISPOSABLE,'yes');
  const browser=await chromium.launch({executablePath:process.env.RENOV_E2E_CHROMIUM||undefined});
  try {
    async function signIn(email, heading) {
      const ctx=await browser.newContext({baseURL:url.origin, viewport:{width:390,height:844}});
      const p=await ctx.newPage(); p.setDefaultTimeout(9000);
      await p.goto('/connexion'); await p.getByLabel('E-mail',{exact:true}).fill(email);
      await p.getByLabel('Mot de passe',{exact:true}).fill('fixture-only');
      await p.getByRole('button',{name:'Se connecter'}).click();
      await p.getByRole('heading',{name:heading,exact:true}).waitFor();
      return p;
    }
    const manager=await signIn('manager@example.test','Tableau de bord');
    await manager.getByRole('button',{name:'Mode simple',exact:true}).click();
    await manager.getByRole('heading',{name:'À faire',exact:true}).waitFor();
    assert.equal(await manager.getByRole('link',{name:'Devis',exact:true}).count(),0);
    await manager.goto('/');
    await manager.waitForURL('**/mode-simple');
    await manager.getByRole('link',{name:'+ Nouvelle tâche',exact:true}).click();
    await manager.getByPlaceholder(/Acheter des cartouches/).fill('Acheter des cartouches de silicone');
    await manager.getByLabel('Assigner à',{exact:true}).selectOption({label:'Samir (Artisan)'});
    await manager.getByRole('button',{name:'Ajouter',exact:true}).click();
    await manager.getByText('Tâche enregistrée.',{exact:true}).waitFor();
    const artisan=await signIn('artisan@example.test','Mes interventions');
    await artisan.getByRole('button',{name:'Mode simple',exact:true}).click();
    await artisan.getByRole('heading',{name:'Mes tâches',exact:true}).waitFor();
    assert.equal(await artisan.getByRole('link',{name:'Chantiers',exact:true}).count(),0);
    await artisan.getByRole('link',{name:'Voir les tâches indépendantes',exact:true}).click();
    await artisan.getByText('Acheter des cartouches de silicone',{exact:true}).waitFor();
    await artisan.getByRole('link',{name:'Mes tâches',exact:true}).click();
    await artisan.locator('summary').filter({hasText:'Poser les joints'}).click();
    await artisan.getByRole('button',{name:'Je commence',exact:true}).click();
    await artisan.getByText('Modification enregistrée.',{exact:true}).waitFor();
    await artisan.locator('summary').filter({hasText:'Poser les joints'}).click();
    await artisan.getByRole('button',{name:'Terminer',exact:true}).click();
    await artisan.getByText(/À valider · Chantier de test mobile/).waitFor();
    await manager.goto('/mode-simple?section=chantiers');
    await manager.getByRole('link',{name:'Chantier de test mobile',exact:true}).click();
    await manager.locator('summary').filter({hasText:'Poser les joints'}).click();
    await manager.getByRole('button',{name:'Valider la tâche',exact:true}).click();
    await manager.getByText(/Validée · Chantier de test mobile/).waitFor();
    await manager.getByRole('button',{name:'Mode complet',exact:true}).click();
    await manager.getByRole('heading',{name:'Tableau de bord',exact:true}).waitFor();
    await artisan.goto('/');
    await artisan.getByRole('heading',{name:'Mes tâches',exact:true}).waitFor();
  } finally { await browser.close(); }
});
