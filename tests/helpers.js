const base = require('@playwright/test');
const fake = require('./fake-firebase');
// svaki test pada ako se u pregledniku pojavi JavaScript greška
const test = base.test.extend({
  page: async ({ page }, use) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); await use(page); base.expect(errs, 'JavaScript greške').toEqual([]); },
});
async function openLocal(page, hash = '#/') { await page.goto('/planner.html?local=1' + hash); await page.waitForSelector('#app.ready'); }
async function useFakeFirebase(page) {
  for (const k of ['app', 'auth', 'firestore']) await page.route(`https://www.gstatic.com/firebasejs/**/firebase-${k}.js`, (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fake[k] }));
}
// dva recepta s istim namirnicama u različitim padežima i mjerama
const seedRecipes = () => {
  const mk = (id, title, serv, ing) => putDoc({ id, kind: 'recipe', title, cat: 'Glavno jelo', servings: serv, prep: 10, cook: 20, ing: ing.map(parseIngLine), steps: ['Skuhaj. Peci 20 min.'], images: [], links: [], tags: [] });
  mk('r1', 'Štrukli', 4, ['500 g glatkog brašna', '2 jaja', '2 dl vrhnja', 'sol']);
  mk('r2', 'Palačinke', 4, ['0,3 kg glatko brašno', '3 jaja', '5 dl mlijeka', '1 kom luk, sitno sjeckan']);
  saveData(); renderAll();
};
module.exports = { test, expect: base.expect, openLocal, useFakeFirebase, seedRecipes };
