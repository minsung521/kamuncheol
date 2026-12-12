import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

// iPhone portrait viewports (CSS px). safe = simulated home-screen-app insets (top,bottom),
// passed as ?safe= because desktop Chromium reports env(safe-area-inset-*) as 0.
const PHONES = [
  { name:'iPhone 15/16 (393×852, 홈 화면 앱)', width:393, height:852, safe:[59,34], capture:true },
  { name:'iPhone 13/14 (390×844, 홈 화면 앱)', width:390, height:844, safe:[47,34] },
  { name:'iPhone 16 Pro (402×874, 홈 화면 앱)', width:402, height:874, safe:[62,34] },
  { name:'iPhone Pro Max (430×932, 홈 화면 앱)', width:430, height:932, safe:[59,34] },
  { name:'iPhone SE (375×667, 홈 화면 앱)', width:375, height:667, safe:[20,0] },
  { name:'Safari 탭 (393×659, 주소창 있음)', width:393, height:659, safe:[0,0] },
];
const SCREENS = ['00','02','03-1','03-2','03-3','03-4','03-5','03-6'];
const OUT = process.env.KAMUNCHEOL_MOBILE_CAPTURE_DIR || 'verification/mobile';
const stage = page => page.locator('#stage');

async function open(page, query='') {
  await page.goto('/mobile.html'+query);
  await page.evaluate(() => window.demo.ready);
  await expect(stage(page)).toHaveClass(/ready/);
}

// Rect geometry checks run in the page. Returns a list of human-readable problems.
function inspect(screen) {
  const r = el => { const b = el.getBoundingClientRect(); return { x:b.left, y:b.top, r:b.right, b:b.bottom, w:b.width, h:b.height }; };
  const vis = el => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && el.closest('[hidden]') === null;
  const q = s => document.querySelector(s);
  const fit = window.demo.fit, eps = 0.75, problems = [];
  const overlap = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > eps && Math.min(a.b, b.b) - Math.max(a.y, b.y) > eps;
  const inside = (a, box) => a.x >= box.x - eps && a.r <= box.r + eps && a.y >= box.y - eps && a.b <= box.b + eps;
  const safeBox = { x:0, y:fit.top, r:fit.W, b:fit.H - fit.bottom };
  const named = sels => sels.map(s => [s, q(s)]).filter(([, el]) => vis(el)).map(([s, el]) => [s, r(el)]);
  const noOverlap = list => { for (let i=0;i<list.length;i++) for (let j=i+1;j<list.length;j++) if (overlap(list[i][1], list[j][1])) problems.push(`${screen}: ${list[i][0]} ∩ ${list[j][0]}`); };
  const allInside = (list, box, label) => list.forEach(([s, a]) => { if (!inside(a, box)) problems.push(`${screen}: ${s} outside ${label} ${JSON.stringify(a)}`); });
  const textInside = (containerSel, textSel) => { const c = q(containerSel); if (!vis(c)) return; const box = r(c);
    c.querySelectorAll(textSel).forEach(t => { if (vis(t) && !inside(r(t), box)) problems.push(`${screen}: text "${t.textContent.trim()}" overflows ${containerSel}`); }); };

  let blocks = [];
  if (screen === '00') blocks = named(['.upload-logo-row','.upload-headline','.upload-card','#analyze']);
  if (screen === '02') blocks = named(['.analysis-logo-row','.analysis-speech','.progress-card']);
  if (screen.startsWith('03') && screen !== '03-6') {
    blocks = named(['.result-logo-row','.case-header','#stamp','#ratio-card','.replay','.breakdown','#verdict']);
    const reaction = [...document.querySelectorAll('#reaction img')].find(vis);
    if (reaction) {
      const a = r(reaction);
      // The face may cover the breakdown (it stands on the screen bottom), but never the ratio
      // card, the header, or the highlighted line (bubble + tag) it reacts to.
      for (const s of ['#ratio-card','.case-header','.result-logo-row']) if (overlap(a, r(q(s)))) problems.push(`${screen}: reaction ∩ ${s}`);
      // Exact test against the rotated image (its bounding box is bigger than the photo).
      const angle = (getComputedStyle(reaction).transform.match(/matrix\(([^,]+),\s*([^,]+)/) || []).slice(1).map(Number);
      const rot = angle.length ? Math.atan2(angle[1], angle[0]) : 0, cx = (a.x + a.r) / 2, cy = (a.y + a.b) / 2;
      const scale = a.w / (reaction.offsetWidth * Math.abs(Math.cos(rot)) + reaction.offsetHeight * Math.abs(Math.sin(rot)));
      const hw = reaction.offsetWidth * scale / 2, hh = reaction.offsetHeight * scale / 2;
      const poly = [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x, y]) => [cx + x*Math.cos(rot) - y*Math.sin(rot), cy + x*Math.sin(rot) + y*Math.cos(rot)]);
      const rectPoly = b => [[b.x,b.y],[b.r,b.y],[b.r,b.b],[b.x,b.b]];
      const sat = (p1, p2) => [p1, p2].every(P => P.every((p, i) => { const n = P[(i+1)%4], ax = [-(n[1]-p[1]), n[0]-p[0]];
        const proj = Q => Q.map(([x, y]) => x*ax[0] + y*ax[1]); const A = proj(p1), B = proj(p2);
        return Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)) > eps; }));
      document.querySelectorAll('.message.highlighted .chat-bubble, .message.highlighted .message-tag').forEach(el => {
        if (vis(el) && sat(poly, rectPoly(r(el)))) problems.push(`${screen}: reaction covers the highlighted line "${el.textContent}"`); });
      if (q('#reaction').dataset.anchor === 'bottom') {
        // Stands on the physical screen bottom (its chest cut-off edge leaves the screen); top/left/right stay on screen.
        if (a.x < -eps || a.r > fit.W + eps || a.y < fit.top) problems.push(`${screen}: reaction cut off ${JSON.stringify(a)}`);
        if (a.b < fit.H - 1) problems.push(`${screen}: bottom-anchored reaction floats above the screen bottom`);
      } else if (!inside(a, safeBox)) problems.push(`${screen}: reaction cut off ${JSON.stringify(a)}`);
    }
  }
  if (screen === '03-6') {
    // The enlarged ratio card may run off the right edge; its numbers must stay on screen.
    noOverlap(named(['#final-bubble img','#ratio-card','#details']));
    blocks = named(['#final-bubble img','#details','#reporter-number','.ratio-colon','#other-number','#ratio-card .chip']);
    const han = r(q('#final-han'));
    // Han may bleed off the left/bottom edge (sleeve/waist) but his face must be on screen.
    if (han.x + 0.17*han.w < 0) problems.push(`${screen}: Han face cut`);
    if (han.b < fit.H - 1) problems.push(`${screen}: Han does not reach screen bottom (${han.b} < ${fit.H})`);
    textInside('#final-bubble', 'p');
    const bubble = r(q('#final-bubble img')), text = r(q('#final-bubble p'));
    if (!inside(text, bubble)) problems.push(`${screen}: bubble text outside bubble`);
  }
  noOverlap(blocks);
  allInside(blocks, safeBox, 'safe area');
  for (const [c, t] of [['#ratio-card','p, .chip'],['.breakdown','p, .chip'],['#verdict','p, span'],['.replay','.replay-header'],['.upload-card','p, .chip, img, .add-tile'],['.progress-card','span'],['#analyze',':scope'],['#details',':scope'],['.analysis-speech',':scope']]) if (t !== ':scope') textInside(c, t);
  for (const s of ['#analyze','#details','.analysis-speech','.case-header h2','.verdict>p']) { const el = q(s); if (vis(el) && el.scrollWidth > el.clientWidth + 1) problems.push(`${screen}: ${s} text clipped`); }
  return problems;
}

for (const phone of PHONES) {
  test.describe(phone.name, () => {
    test.use({ viewport:{ width:phone.width, height:phone.height }, deviceScaleFactor:phone.capture ? 2 : 1, isMobile:true, hasTouch:true });
    test('8 screens: no overlap / no clipping, local assets only' + (phone.capture ? ', captures' : ''), async ({ page }) => {
      const errors = [], external = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('request', req => { if (/^https?:/.test(req.url()) && !req.url().startsWith('http://127.0.0.1:4175')) external.push(req.url()); });
      await open(page, `?safe=${phone.safe.join(',')}`);
      if (phone.capture) await mkdir(OUT, { recursive:true });
      const measurements = {};
      for (const screen of SCREENS) {
        await page.evaluate(s => window.demo.jump(s), screen);
        await expect(stage(page)).toHaveAttribute('data-screen', screen);
        await expect(page.locator('#developer')).toBeHidden();
        const problems = await page.evaluate(inspect, screen);
        expect(problems, problems.join('\n')).toEqual([]);
        const images = await page.evaluate(() => [...document.images].filter(i => i.getClientRects().length && !i.closest('[hidden]')).map(i => ({ src:i.getAttribute('src'), loaded:i.complete && i.naturalWidth > 0 })));
        expect(images.every(i => i.loaded), JSON.stringify(images)).toBe(true);
        if (phone.capture) {
          await page.screenshot({ path:`${OUT}/${screen}.png` });
          measurements[screen] = await page.evaluate(() => ({ state:window.demo.state, fit:window.demo.fit,
            card:(b => ({ x:b.x, y:b.y, w:b.width, h:b.height }))(document.querySelector('#ratio-card').getBoundingClientRect()) }));
        }
      }
      expect(errors).toEqual([]); expect(external).toEqual([]);
      if (phone.capture) await writeFile(`${OUT}/measurements.json`, JSON.stringify({ browser:'Chromium (headless, isMobile, hasTouch)', viewport:[phone.width, phone.height], dpr:2, safe:phone.safe, errors, external, measurements }, null, 2));
    });
  });
}

test.describe('touch controls and URL parameters (393×852)', () => {
  test.use({ viewport:{ width:393, height:852 }, isMobile:true, hasTouch:true });

  test('Han photos only as accents: big 03-4 shocked face and 03-6 verdict; removed ones are never loaded', async ({ page }) => {
    const requested = [];
    page.on('request', r => requested.push(decodeURIComponent(r.url())));
    await open(page);
    const HAN = /\/assets\/(02_주먹|04_|05_|07_|09_|10_|11_|12_|14_|15_)/;
    const expected = { '00':[], '02':[], '03-1':[], '03-2':[], '03-3':[], '03-4':['11_'], '03-5':[], '03-6':['04_'] };
    for (const [screen, want] of Object.entries(expected)) {
      await page.evaluate(s => window.demo.jump(s), screen);
      const shown = await page.evaluate(src => [...document.images].filter(i => i.getClientRects().length && !i.closest('[hidden]') && getComputedStyle(i).opacity !== '0' && new RegExp(src).test(i.src ? decodeURIComponent(i.src) : '')).map(i => decodeURIComponent(i.src).split('/assets/')[1].slice(0,3)), HAN.source);
      expect(shown, screen).toEqual(want);
    }
    // Whole playback: reactions appear only during 03-4.
    const end = await page.evaluate(() => window.demo.endTime);
    for (let t = 0; t <= end; t += 40) {
      const st = await page.evaluate(t => { window.demo.seek(t); return { screen:window.demo.state.screen, reaction:!document.querySelector('#reaction').hidden }; }, t);
      if (st.reaction) expect(st.screen, `reaction at ${t}ms`).toBe('03-4');
    }
    // The shocked face is big: at least 70% of the screen width, standing on the screen bottom.
    await page.evaluate(s => window.demo.jump(s), '03-4');
    const face = await page.locator('#reaction img:not([hidden])').boundingBox();
    expect(face.width).toBeGreaterThan(393 * 0.7);
    const loadedHan = [...new Set(requested.filter(u => HAN.test(u)).map(u => u.split('/assets/')[1].slice(0,3)))].sort();
    expect(loadedHan).toEqual(['04_','11_']);
  });

  test('nothing starts before fonts/images are ready; then one tap runs the whole sequence', async ({ page }) => {
    let release; const gate = new Promise(r => release = r);
    await page.route('**/assets/11_*', async route => { await gate; await route.continue(); });
    await page.goto('/mobile.html', { waitUntil:'domcontentloaded' });
    await page.waitForFunction(() => window.demo);
    await page.touchscreen.tap(200, 500);
    expect(await page.evaluate(() => window.demo.state)).toMatchObject({ screen:'00', running:false, ready:false });
    await expect(stage(page)).not.toHaveClass(/ready/);
    release(); await page.evaluate(() => window.demo.ready);
    await page.clock.install();
    await page.touchscreen.tap(200, 500);
    await expect(stage(page)).toHaveAttribute('data-screen', '02');
    await page.clock.runFor(2500); await expect(stage(page)).toHaveAttribute('data-screen', '03-1');
    await page.clock.runFor(1000); await expect(page.locator('#reaction')).toBeHidden();
    await expect(page.locator('.fault-row').nth(1)).toHaveCSS('opacity', '1');
    await page.clock.runFor(2200); await expect(stage(page)).toHaveAttribute('data-screen', '03-2'); // t≈5.7 s
    await expect(page.locator('#reaction')).toBeHidden();
    await page.clock.runFor(5300); await expect(stage(page)).toHaveAttribute('data-screen', '03-4'); // t≈11.0 s, face 10.62–12.32 s
    await expect(page.locator('#reaction')).toBeVisible();
    await page.clock.runFor(6000);
    expect(await page.evaluate(() => window.demo.state)).toMatchObject({ screen:'03-6', running:false });
    expect(await page.evaluate(() => window.demo.state.time)).toBe(await page.evaluate(() => window.demo.endTime));
    // Taps in the middle of the final screen do nothing; the details button goes back to 03-5 and stays.
    await page.touchscreen.tap(200, 400); expect(await page.evaluate(() => window.demo.state.screen)).toBe('03-6');
    const d = await page.locator('#details').boundingBox();
    await page.touchscreen.tap(d.x + d.width/2, d.y + d.height/2);
    await page.clock.runFor(5000);
    expect(await page.evaluate(() => window.demo.state)).toMatchObject({ screen:'03-5', detailsLocked:true, running:false });
  });

  test('hidden reset: three taps in the top-left corner → 00 at any moment; two taps do not', async ({ page }) => {
    await page.clock.install(); await open(page);
    for (const t of [500, 1600, 2700, 5200, 11000, 13200, 15600]) {
      await page.evaluate(t => { window.demo.seek(t); window.demo.resume(); }, t);
      await page.clock.runFor(30);
      await page.touchscreen.tap(20, 20); await page.touchscreen.tap(20, 20);
      expect(await page.evaluate(() => window.demo.state.screen)).not.toBe('00');
      await page.touchscreen.tap(20, 20);
      await page.clock.runFor(17000);
      expect(await page.evaluate(() => window.demo.state)).toMatchObject({ screen:'00', running:false, time:0, detailsLocked:false });
      await expect(page.locator('#result')).toBeHidden(); await expect(page.locator('.highlighted')).toHaveCount(0);
    }
    // A corner tap on 00 must not start the analysis.
    await page.touchscreen.tap(20, 20); await page.clock.runFor(2000);
    expect(await page.evaluate(() => window.demo.state)).toMatchObject({ screen:'00', running:false });
  });

  test('?autoplay=1 starts 1 s after ready', async ({ page }) => {
    await page.clock.install(); await open(page, '?autoplay=1');
    await page.clock.runFor(900); expect(await page.evaluate(() => window.demo.state)).toMatchObject({ screen:'00', running:false });
    await page.clock.runFor(200); expect(await page.evaluate(() => window.demo.state)).toMatchObject({ screen:'02', running:true });
    await page.clock.runFor(17000); expect(await page.evaluate(() => window.demo.state.screen)).toBe('03-6');
  });

  test('02 analysis: the three steps flip 대기 → 진행 중 → 완료 one by one, and the bar stalls mid-way', async ({ page }) => {
    await open(page);
    const A = await page.evaluate(() => window.demo.timing.analysis);
    const at = frac => page.evaluate(t => { window.demo.seek(t); return { screen:window.demo.state.screen,
      chips:[...document.querySelectorAll('.progress-step .chip')].map(c => c.textContent),
      fill:document.querySelector('#progress-fill').getBoundingClientRect().width,
      percent:document.querySelector('#progress-percent').textContent }; }, frac * A);
    const s0 = await at(0.1), s1 = await at(0.5), s2 = await at(0.85), s3 = await at(0.97);
    for (const s of [s0, s1, s2, s3]) expect(s.screen).toBe('02');
    expect(s0.chips).toEqual(['진행 중','대기','대기']);
    expect(s1.chips).toEqual(['완료','진행 중','대기']);
    expect(s2.chips).toEqual(['완료','완료','진행 중']);
    expect(s3.chips).toEqual(['완료','완료','완료']);
    expect(s3.percent).toBe('100%');
    // Stall: from 30% to 45% of the analysis the bar barely moves (vs. a big jump right after).
    const a = await at(0.30), b = await at(0.45), c = await at(0.60);
    expect(b.fill - a.fill).toBeLessThan(5);
    expect(c.fill - b.fill).toBeGreaterThan(40);
    expect(a.percent).toBe('34%');
  });

  test('?screen=03-5 opens a frozen still; taps do not start anything', async ({ page }) => {
    await page.clock.install(); await open(page, '?screen=03-5');
    await expect(stage(page)).toHaveAttribute('data-screen', '03-5');
    const before = await page.evaluate(() => window.demo.state);
    await page.touchscreen.tap(200, 500); await page.clock.runFor(3000);
    expect(await page.evaluate(() => window.demo.state)).toEqual(before);
    expect(before.running).toBe(false);
    await expect(page.locator('#reporter-number')).toHaveText('80');
  });

  test('?dev=1 shows viewport and DPR', async ({ page }) => {
    await open(page, '?dev=1&screen=03-1');
    await expect(page.locator('#developer')).toBeVisible();
    await expect(page.locator('#developer')).toContainText('뷰포트 393×852');
    await expect(page.locator('#developer')).toContainText('DPR');
  });
});
