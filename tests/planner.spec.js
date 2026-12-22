const { test, expect, openLocal, useFakeFirebase, seedRecipes } = require('./helpers');

test('sve stranice se otvaraju bez greške i bez vodoravnog scrolla', async ({ page }) => {
  await openLocal(page); await page.evaluate(seedRecipes);
  for (const h of ['#/', '#/kuharica', '#/kuharica/r1', '#/kuharica/r1/edit', '#/kuharica/new', '#/jelovnik', '#/smocnica', '#/kokteli', '#/kokteli/mojito', '#/kokteli/bar', '#/diy', '#/izleti', '#/kids', '#/notes', '#/web', '#/history', '#/tab/kuca']) {
    await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(380);
    await expect(page.locator('#view h1').first(), h).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), h + ' vodoravni scroll').toBeLessThanOrEqual(0);
  }
});

test('zadatak: dodaj, označi, obriši, poništi', async ({ page }) => {
  await openLocal(page);
  const inp = page.locator('.day-panel .day-add input'); await inp.fill('Kupiti vijke'); await inp.press('Enter');
  const t = page.locator('.day-panel .task', { hasText: 'Kupiti vijke' }); await expect(t).toHaveCount(1);
  await expect(inp).toBeFocused(); await expect(inp).toHaveValue('');
  await t.locator('.check').click(); await expect(t).toHaveClass(/is-done/);
  await page.evaluate(() => { const id = document.querySelector('.day-panel .task').dataset.id; deleteTask(id); }); await expect(t).toHaveCount(0);
  await page.locator('.toast button', { hasText: 'Poništi' }).last().click(); await expect(t).toHaveCount(1);
  await page.reload(); await expect(page.locator('.day-panel .task', { hasText: 'Kupiti vijke' })).toHaveCount(1);
});

test('kvačica mijenja postojeći element, stranica se ne crta ispočetka', async ({ page }) => {
  await openLocal(page); await page.evaluate(() => { addDay(getCurrentWeekKey(), formatDateKey(today()), 'A'); addDay(getCurrentWeekKey(), formatDateKey(today()), 'B'); saveData(); renderAll(); });
  await page.evaluate(() => { document.querySelectorAll('.day-panel .task').forEach((e, i) => { e.__m = i; }); });
  await page.locator('.day-panel .task .check').first().click();
  expect(await page.evaluate(() => [...document.querySelectorAll('.day-panel .task')].map((e) => e.__m))).toEqual([0, 1]);
});

test('razumije običnu rečenicu', async ({ page }) => {
  await openLocal(page);
  const r = await page.evaluate(() => {
    const f = (t) => { const p = parseQuick(t); return [p.text, p.date ? Math.round((p.date - today()) / 864e5) : null, p.time, p.prio, p.hot, p.list, p.shop]; };
    const dow = (t) => { const p = parseQuick(t); return [p.text, dayIdx(p.date), p.date > today()]; };
    return { a: f('sutra u 18h nazvati majstora !'), b: f('Kupiti pet jaja'), c: f('hitno platiti struju'), d: f('zamijeniti žarulju #kuća'), e: f('mlijeko, jaja #dućan'), g: f('sastanak danas 9:30'), h: dow('platiti račun do petka'), i: dow('u sri trening'), j: f('Peći kolač 2 h'), k: f('vidi https://x.hr/danas/18:30 !') };
  });
  expect(r.a).toEqual(['Nazvati majstora', 1, '18:00', 'high', false, null, false]);
  expect(r.b).toEqual(['Kupiti pet jaja', null, '', '', false, null, false]);
  expect(r.c).toEqual(['Platiti struju', null, '', 'high', true, null, false]);
  expect(r.d).toEqual(['Zamijeniti žarulju', null, '', '', false, 'kuca', false]);
  expect(r.e).toEqual(['Mlijeko, jaja', null, '', '', false, null, true]);
  expect(r.g).toEqual(['Sastanak', 0, '09:30', '', false, null, false]);
  expect(r.h).toEqual(['Platiti račun', 4, true]); expect(r.i).toEqual(['Trening', 2, true]);
  expect(r.j).toEqual(['Peći kolač 2 h', null, '', '', false, null, false]);
  expect(r.k).toEqual(['Vidi https://x.hr/danas/18:30', null, '', 'high', false, null, false]);
});

test('jedno polje: dodaj više zadataka zaredom pa pronađi recept', async ({ page }) => {
  await openLocal(page); await page.evaluate(seedRecipes);
  await page.evaluate(() => openPalette('add')); const q = page.locator('#palQ');
  await q.fill('hitno nazvati servis'); await q.press('Enter'); await q.fill('danas u 23:59 iznijeti smeće'); await q.press('Enter');
  await expect(page.locator('.pal-added div')).toHaveCount(2); await q.press('Escape'); await expect(page.locator('.pal')).toHaveCount(0);
  await expect(page.locator('#hpList .task', { hasText: 'Nazvati servis' })).toHaveCount(1);
  await expect(page.locator('.day-panel .task', { hasText: 'Iznijeti smeće' }).locator('.chip-rem')).toHaveCount(1);
  await page.keyboard.press('Control+k'); await page.locator('#palQ').fill('strukl'); await page.locator('#palQ').press('Enter');
  await expect(page.locator('#view h1')).toContainText('Štrukli');
});

test('jelovnik zbraja iste namirnice iz više recepata', async ({ page }) => {
  await openLocal(page, '#/jelovnik'); await page.evaluate(seedRecipes);
  await page.evaluate(() => { MUI.wk = getWeekKey(addDays(today(), 7)); const m = mondayFromKey(MUI.wk); addMeal(localISO(m), 'l', { r: 'r1', x: 'Štrukli', n: 8 }); addMeal(localISO(addDays(m, 2)), 'd', { r: 'r2', x: 'Palačinke', n: 4 }); saveData(); renderAll(); });
  const li = (t) => page.locator('.buy-g li', { hasText: t });
  await expect(li('brašna')).toContainText('1,3 kg'); await expect(li('jaja')).toContainText('7 kom'); await expect(li('vrhnja')).toContainText('4 dl');
  await expect(li('luk')).toHaveText(/1 kom luk$/); await expect(li('sol')).toHaveClass(/have/); // osnovno se pretpostavlja da ima doma
  await li('mlijeka').locator('button').click(); await expect(li('mlijeka')).toHaveClass(/have/);
  await page.locator('[data-act=mealShop]').click();
  const list = () => page.evaluate(() => state.notes.find((n) => n.title.includes('dućan')).blocks.map((b) => b.x));
  expect((await list()).sort()).toEqual(['1 kom luk', '1,3 kg glatkog brašna', '4 dl vrhnja', '7 kom jaja']);
  await page.evaluate(() => { const m = Object.values(state.meals).flat().find((x) => x.r === 'r1'); m.n = 4; saveData(); renderAll(); }); await page.locator('[data-act=mealShop]').click();
  expect((await list()).sort()).toEqual(['1 kom luk', '2 dl vrhnja', '5 kom jaja', '800 g glatkog brašna']); // ažurirano, bez duplikata
});

test('jelovnik: odabir jela, upis bez recepta i brisanje', async ({ page }) => {
  await openLocal(page, '#/jelovnik'); await page.evaluate(seedRecipes);
  const day = page.locator('.mday.today'); await day.locator('.madd').first().click(); await page.locator('.pick', { hasText: 'Palačinke' }).click(); await expect(day.locator('.meal')).toHaveText(/Palačinke/);
  await day.locator('.madd').nth(1).click(); await page.locator('#mpQ').fill('Ostaci'); await page.locator('.pick[data-x]').click(); await expect(day.locator('.meal')).toHaveCount(2);
  await day.locator('.meal', { hasText: 'Ostaci' }).click(); await page.locator('[data-m=del]').click(); await expect(day.locator('.meal')).toHaveCount(1);
  await page.evaluate(() => { location.hash = '#/'; }); await expect(page.locator('.day-meals')).toContainText('Palačinke');
});

test('natrag vraća na isto mjesto na stranici', async ({ page }) => {
  await openLocal(page, '#/kokteli'); await page.waitForTimeout(300);
  await page.evaluate(() => scrollTo(0, 700)); await page.waitForTimeout(150);
  await page.evaluate(() => { location.hash = '#/kokteli/mojito'; }); await expect(page.locator('#view h1')).toContainText('Mojito'); await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.waitForTimeout(400); await page.goBack(); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(650);
});

test('upisani HTML se prikazuje kao tekst (XSS)', async ({ page }) => {
  await openLocal(page); const x = '<img src=x onerror="window.__xss=1">';
  await page.evaluate((x) => { addHp(x); addMeal(localISO(today()), 'l', { x }); putDoc({ id: 'rx', kind: 'recipe', title: x, cat: x, servings: 2, ing: [parseIngLine('2 kom ' + x)], steps: [x], images: [], links: [], tags: [x] }); addMeal(localISO(today()), 'd', { r: 'rx', x, n: 2 }); saveData(); renderAll(); }, x);
  for (const h of ['#/jelovnik', '#/kuharica', '#/kuharica/rx', '#/']) { await page.evaluate((h) => { location.hash = h; }, h); await page.waitForTimeout(350); }
  await page.evaluate((x) => { openPalette('find'); const q = document.querySelector('#palQ'); q.value = x; q.dispatchEvent(new Event('input')); }, x); await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test.describe('bez interneta', () => {
  test.use({ serviceWorkers: 'allow' });
  test('aplikacija se otvara offline', async ({ page, context }) => {
    await openLocal(page); await page.evaluate(() => navigator.serviceWorker.ready); await page.evaluate(() => { addHp('Offline zadatak'); saveData(); });
    await context.setOffline(true); await page.reload();
    await expect(page.locator('#hpList .task', { hasText: 'Offline zadatak' })).toHaveCount(1);
    expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('700 16px "Schibsted Grotesk"', 'čćžšđ')))).toBe(true);
  });
});

test.describe('sinkronizacija (lažni Firebase)', () => {
  const cloud = (hp) => JSON.stringify({ 'planners/u1': { payload: JSON.stringify({ tabs: [], items: {}, highPriority: hp.map((t, i) => ({ id: 'h' + i, text: t, done: false })), notes: [{ id: 'n1', title: 'Popis', blocks: [{ id: 'b1', t: 'p', x: 'prvi red', d: false }] }] }), sharedWith: [] } });
  test.beforeEach(async ({ page }) => { await useFakeFirebase(page); await page.addInitScript((c) => { if (!localStorage.getItem('__cloud')) localStorage.setItem('__cloud', c); }, cloud(['Iz oblaka'])); });

  test('promjena napravljena offline preživi ponovno otvaranje', async ({ page }) => {
    await page.goto('/planner.html'); await expect(page.locator('#hpList .task')).toHaveCount(1);
    await page.evaluate(() => { localStorage.setItem('__off', '1'); addHp('Dodano offline'); saveData(); renderAll(); }); await page.waitForTimeout(700);
    await page.reload(); await expect(page.locator('#hpList .task', { hasText: 'Dodano offline' })).toHaveCount(1); await expect(page.locator('#hpList .task', { hasText: 'Iz oblaka' })).toHaveCount(1);
  });
  test('prije učitavanja se prikazuje kostur i ništa se ne prebriše', async ({ page }) => {
    await page.addInitScript(() => { window.__delay = 1500; }); await page.goto('/planner.html'); await expect(page.locator('.skel')).toBeVisible();
    await page.evaluate(() => { addHp('Prerano'); saveData(); }); await page.waitForTimeout(700);
    expect(await page.evaluate(() => localStorage.getItem('__cloud'))).toContain('Iz oblaka'); await expect(page.locator('#hpList .task')).toHaveCount(1); await expect(page.locator('#hpList')).toContainText('Iz oblaka');
  });
  test('kursor u bilješci ne skače kad stigne promjena s drugog uređaja', async ({ page }) => {
    await page.goto('/planner.html#/note/n1'); const ta = page.locator('.nb-in').first(); await ta.click(); await ta.press('Home'); await ta.pressSequentially('ABC');
    await page.evaluate(() => { const p = 'planners/u1', d = JSON.parse(localStorage.getItem('__cloud'))[p]; window.__remote(p, { ...d, sharedWith: ['x@y.hr'] }); }); await page.waitForTimeout(700); await ta.pressSequentially('DEF'); await page.waitForTimeout(700); await ta.pressSequentially('G');
    await expect(ta).toHaveValue('ABCDEFGprvi red');
  });
});

test('imam doma: predlaže recepte i šalje što fali na popis', async ({ page }) => {
  await openLocal(page, '#/smocnica'); await page.evaluate(seedRecipes);
  await page.locator('#panIn').fill('brašno, jaja, vrhnje'); await page.locator('#panIn').press('Enter');
  const box = (t) => page.locator('.pan-r .card', { hasText: t });
  await expect(box('Možeš odmah').locator('.pan-row')).toHaveText(/Štrukli/); // sol se ne traži
  await expect(box('Fali još malo').locator('.pan-row')).toContainText('Fali: mlijeka, luk');
  await box('Fali još malo').locator('[data-act=panBuy]').click();
  expect(await page.evaluate(() => state.notes.find((n) => n.title.includes('dućan')).blocks.map((b) => b.x))).toEqual(['5 dl mlijeka', '1 kom luk, sitno sjeckan']);
});

test.describe('server (lažni)', () => {
  const S = 'https://planner-server.test.workers.dev'; let calls, recipe;
  test.beforeEach(async ({ page }) => {
    calls = []; recipe = { status: 200, json: { je_recept: true, naslov: 'Bakina sarma', kategorija: 'Meso', porcije: 6, priprema_min: 40, kuhanje_min: 0, sastojci: ['# Nadjev', '1 kg mljevenog mesa', '10 dag riže', 'sol'], koraci: ['Zamotaj.', 'Kuhaj 2 h.'], biljeske: 'Najbolja sutradan.', nejasno: ['količina riže: 10 ili 16 dag'] } };
    await useFakeFirebase(page);
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.PLANNER_SERVER='${S}';` }));
    await page.route(S + '/**', async (r) => {
      const q = r.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      calls.push({ m: q.method() + ' ' + u.pathname, b: q.postData(), a: q.headers().authorization });
      if (u.pathname === '/recipe') return r.fulfill({ headers: h, ...recipe });
      if (u.pathname === '/fetch') return r.fulfill({ headers: h, contentType: 'text/plain', body: '<script type="application/ld+json">' + JSON.stringify({ '@type': 'Recipe', name: 'Pogača', recipeIngredient: ['500 g brašna'], recipeInstructions: 'Ispeci.' }) + '</script>' + ' '.repeat(300) });
      return r.fulfill({ headers: h, json: u.pathname === '/push/key' ? { key: 'BAAA' } : { ok: true } });
    });
    await page.addInitScript(() => {
      if (!localStorage.getItem('__cloud')) localStorage.setItem('__cloud', JSON.stringify({ 'planners/u1': { payload: JSON.stringify({ tabs: [], items: {}, notes: [] }), sharedWith: [] } }));
      let sub = null; const reg = { pushManager: { getSubscription: async () => sub, subscribe: async () => (sub = { endpoint: 'https://fcm.googleapis.com/x', toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => { sub = null; return true; } }) }, showNotification: async () => {} };
      Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, addEventListener() {} } });
      window.PushManager = window.PushManager || function () {}; window.Notification = class { static permission = 'granted'; static async requestPermission() { return 'granted'; } };
    });
    await page.goto('/planner.html'); await page.waitForSelector('#hpCard');
  });
  const lists = () => calls.filter((c) => c.m === 'PUT /reminders').map((c) => JSON.parse(c.b).list);

  test('podsjetnici idu na server tek kad se obavijesti uključe', async ({ page }) => {
    await page.evaluate(() => { openPalette('add'); }); await page.locator('#palQ').fill('sutra u 7:30 odvesti auto na servis'); await page.locator('#palQ').press('Enter'); await page.locator('#palQ').press('Escape');
    await page.waitForTimeout(1800); expect(lists()).toEqual([]);
    await page.evaluate(() => openNotifications()); await page.locator('label:has(#pushSw)').click(); await expect(page.locator('#pushTest')).toBeVisible();
    await expect.poll(() => lists().length).toBeGreaterThan(0); const x = lists().at(-1); expect(x).toHaveLength(1); expect(x[0]).toMatchObject({ title: 'Odvesti auto na servis', body: '07:30' });
    expect(await page.evaluate((a) => new Date(a).getHours() * 60 + new Date(a).getMinutes(), x[0].at)).toBe(450); expect(calls.every((c) => c.a === 'Bearer t')).toBe(true);
    await page.evaluate(() => { closeSheet(); allTasksIter((t) => { t.done = true; }); saveData(); renderAll(); }); await expect.poll(() => lists().at(-1)).toEqual([]);
  });
  test('recept iz slike popuni polja i upozori na nejasno', async ({ page }) => {
    await page.evaluate(() => { location.hash = '#/kuharica'; }); await page.locator('.head-acts [data-file=recScan]').setInputFiles('icon-192.png');
    await expect(page.locator('#e_title')).toHaveValue('Bakina sarma'); await expect(page.locator('#e_ing')).toHaveValue('# Nadjev\n1 kg mljevenog mesa\n10 dag riže\nsol'); await expect(page.locator('#e_serv')).toHaveValue('6'); await expect(page.locator('#e_cook')).toHaveValue('');
    await expect(page.locator('.tip-card')).toContainText('10 ili 16 dag'); expect(calls.find((c) => c.m === 'POST /recipe').b).toMatch(/^\/9j\//);
    await page.locator('[data-act=draftSave]').first().click(); await expect(page.locator('#view h1')).toContainText('Bakina sarma'); const d = await page.evaluate(() => recipes()[0]); expect(d.images).toHaveLength(1); expect(d.cover).toBe('');
  });
  test('greška kod čitanja slike je razumljiva i ništa se ne gubi', async ({ page }) => {
    recipe = { status: 422, json: { error: 'Na slici nisam našao recept' } }; await page.evaluate(() => { location.hash = '#/kuharica/new?url=1'; }); await page.locator('#e_title').fill('Moj naslov');
    await page.locator('.import-box [data-file=recScan]').setInputFiles('icon-192.png'); await expect(page.locator('.toast')).toContainText('Na slici nisam našao recept'); await expect(page.locator('#e_title')).toHaveValue('Moj naslov');
  });
  test('link se čita preko vlastitog servera', async ({ page }) => {
    await page.evaluate(() => { location.hash = '#/kuharica/new?url=1'; }); await page.locator('#impUrl').fill('https://recepti.hr/pogaca'); await page.locator('#impUrl').press('Enter');
    await expect(page.locator('#e_title')).toHaveValue('Pogača'); expect(calls.some((c) => c.m === 'GET /fetch')).toBe(true);
  });
});

test.describe('obavijest na uređaju', () => {
  test.use({ serviceWorkers: 'allow', permissions: ['notifications'] });
  test('service worker prikaže obavijest sa servera', async ({ page, context }) => {
    const cdp = await context.newCDPSession(page); let id; cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { const r = e.registrations.find((x) => !x.isDeleted); if (r) id = r.registrationId; }); await cdp.send('ServiceWorker.enable');
    await openLocal(page); await page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => id).toBeTruthy();
    await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://127.0.0.1:4173', registrationId: id, data: JSON.stringify({ id: 'a1', title: 'Nazvati majstora', body: '18:00', url: '#/dash/a1' }) });
    await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body, n.data.url]))).toEqual([['Nazvati majstora', '18:00', '#/dash/a1']]);
  });
});
