import {test} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';
const url=new URL(process.env.RENOV_E2E_URL??'http://127.0.0.1:3100');
test('French and Arabic: login, persistent RTL, Manager and artisan views',{skip:process.env.RENOV_E2E_DISPOSABLE!=='yes'},async()=>{
 assert.ok(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname));
 const browser=await chromium.launch({executablePath:process.env.RENOV_E2E_CHROMIUM||undefined});
 try{
 const context=await browser.newContext({baseURL:url.origin,viewport:{width:390,height:844}});const p=await context.newPage();p.setDefaultTimeout(10000);
 await p.goto('/connexion');await p.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
 await p.locator('#rm-language-select').selectOption('ar');
 await p.waitForFunction(()=>document.documentElement.lang==='ar'&&document.documentElement.dir==='rtl');
 await p.getByRole('heading',{name:'تسجيل الدخول',exact:true}).waitFor();
 await p.reload();assert.equal(await p.locator('html').getAttribute('dir'),'rtl');
 await p.getByLabel('البريد الإلكتروني',{exact:true}).fill(process.env.RENOV_E2E_MANAGER_EMAIL||'manager@example.test');
 await p.getByLabel('كلمة المرور',{exact:true}).fill(process.env.RENOV_E2E_MANAGER_PASSWORD||'fixture-only');
 await p.getByRole('button',{name:'دخول',exact:true}).click();
 await p.getByRole('heading',{name:'لوحة التحكم',exact:true}).waitFor();
 await p.goto('/?view=projects&new=1');await p.getByRole('heading',{name:'مشروع جديد',exact:true}).waitFor();
 await p.locator('#rm-language-select').selectOption('fr');await p.waitForFunction(()=>document.documentElement.lang==='fr'&&document.documentElement.dir==='ltr');
 await p.getByRole('heading',{name:'Nouveau chantier',exact:true}).waitFor();
 await context.close();
 const c=await browser.newContext({baseURL:url.origin,viewport:{width:390,height:844}});const a=await c.newPage();a.setDefaultTimeout(10000);
 await a.goto('/connexion');await a.getByLabel('E-mail',{exact:true}).fill('artisan@example.test');await a.getByLabel('Mot de passe',{exact:true}).fill('fixture-only');await a.getByRole('button',{name:'Se connecter',exact:true}).click();await a.getByRole('heading',{name:'Mes interventions',exact:true}).waitFor();
 await a.locator('#rm-language-select').selectOption('ar');await a.waitForFunction(()=>document.documentElement.dir==='rtl');await a.getByRole('heading',{name:'أعمالي',exact:true}).waitFor();
 await c.close();
 }finally{await browser.close();}
});
