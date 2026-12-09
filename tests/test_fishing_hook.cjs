/* Verify lip attachment on each positively identified fish mesh. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const html = path.resolve('build/lakeside-pc/Lakeside.html');
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(html).href);
    await page.click('#start');

    const results = await page.evaluate(async () => {
      const { scene: s, game: g } = Lakeside;
      g.paused = true;
      const records = [];
      for (const fish of Tide.FISH) {
        const template = await s.library.load(fish.id);
        g.fish = { ...fish };
        s.loadPhotoFish(g.fish);
        await s.modelReady;
        for (const hookSeat of [0, 1, 2]) {
          Object.assign(g, { phase: 'caught', lift: .63, hookSeat });
          s.render(g, 0, 16);
          const seat = template.userData.mouth[hookSeat];
          const eye = s.fishHook.localToWorld(s.hookEye.clone());
          const end = new THREE.Vector3().fromArray(s.linePositions, 64 * 3);
          const local = point => s.fishRoot.worldToLocal(s.fishHook.localToWorld(point.clone()));
          const tip = local(s.fishHookPoint), inner = local(s.fishHookInnerPoint);
          const outward = seat.outward.clone();
          const trace = new THREE.Raycaster(inner, outward, 0, inner.distanceTo(tip));
          const contact = trace.intersectObjects(template.children, false).at(-1)?.point;
          records.push({ id: fish.id, hookSeat, point: seat.point.toArray(),
            lipError: contact?.distanceTo(seat.point) ?? null,
            exposedTip: tip.clone().sub(seat.point).dot(outward),
            insidePoint: inner.clone().sub(seat.point).dot(outward),
            lineError: end.distanceTo(eye), visible: s.fishHook.visible,
            hookHeight: 1.38 * s.fishHook.scale.x });
        }
      }
      return records;
    });
    assert.equal(results.length, 96);
    for (const record of results) {
      assert.ok(record.lineError < 1e-5 && record.visible && record.hookHeight >= .03 && record.hookHeight < .10, JSON.stringify(record));
    }
    const misses = results.filter(r => r.lipError === null || r.lipError >= .002 || r.exposedTip <= .001 || r.insidePoint >= -.001);
    assert.deepEqual(misses, []);
    for (let i = 0; i < results.length; i += 3) {
      assert.equal(new Set(results.slice(i, i + 3).map(result => JSON.stringify(result.point))).size, 3);
    }
    const water = await page.evaluate(async () => {
      const { scene: s, game: g } = Lakeside;
      const records = [];
      const species = ['xiphias_gladius','makaira_nigricans','megalops_atlanticus','caranx_ignobilis'];
      for (const location of ['shore','harbor','offshore']) {
        await s.scenery.select(location);
        for (const id of species) {
          const fish = Tide.FISH.find(f => f.id === id);
          g.fish = { ...fish, kg: fish.kg * 1.2 };
          s.loadPhotoFish(g.fish);
          await s.modelReady;
          const point = new THREE.Vector3();
          let min = Infinity, lowestOnScreen = -Infinity, adjustedPoses = 0;
          for (const time of [0,2.1,7.4,14,23,31]) {
            s.time = time;
            s.render(g, 0, 16);
            if (s.catchHeightOffset > .01) adjustedPoses++;
            for (const mesh of s.fishRoot.children[0].children) {
              const positions = mesh.geometry.attributes.position;
              for (let i = 0; i < positions.count; i += 19) {
                point.fromBufferAttribute(positions, i);
                const tail = Math.max(0, Math.min(1, (1.15 - point.x) / 2.4)) ** 2;
                point.z += Math.sin(time * 12 + point.x * 4.8) * tail * .025;
                point.applyMatrix4(mesh.matrixWorld);
                min = Math.min(min, point.y - oceanHeight(point.x, point.z, time));
                lowestOnScreen = Math.max(lowestOnScreen, s.hands.project(point).y);
              }
            }
          }
          records.push({ location, id, minClearance: min, lowestOnScreen, adjustedPoses });
        }
      }
      return records;
    });
    for (const record of water) assert.ok(record.minClearance > .08 && record.lowestOnScreen < 900, JSON.stringify(record));
    assert.ok(water.some(record => record.adjustedPoses > 0));
    const crop = await page.evaluate(async () => {
      const { scene: s, game: g } = Lakeside;
      await s.scenery.select('shore');
      g.fish = { ...Tide.FISH.find(fish => fish.id === 'caranx_ignobilis'), kg: 25 };
      s.loadPhotoFish(g.fish);
      await s.modelReady;
      g.hookSeat = 1;
      s.render(g, 0, 16);
      const p = s.hands.project(s.fishHook.position);
      return { x: Math.round(p.x - 77), y: Math.round(p.y - 57), width: 155, height: 130 };
    });
    await page.screenshot({ path: 'build/fishing-hook62.png', clip: crop });
    await page.evaluate(() => { Lakeside.game.phase = 'ready'; });
    await page.waitForFunction(() => document.body.dataset.phase === 'ready');
    await page.evaluate(async () => {
      const { scene: s, game: g } = Lakeside;
      await s.scenery.select('offshore');
      g.fish = { ...Tide.FISH.find(fish => fish.id === 'makaira_nigricans'), kg: 62.4 };
      s.loadPhotoFish(g.fish);
      await s.modelReady;
      g.caught.push(g.fish);
      g.phase = 'caught';
      s.time = 7.4;
      s.render(g, 0, 16);
    });
    await page.waitForFunction(() => document.querySelector('#result h2')?.textContent === '蓝枪鱼');
    await page.screenshot({ path: 'build/fishing-catch-clearance63.png', scale: 'css' });
    assert.deepEqual(errors, []);
    const htmlSha256 = crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex');
    fs.writeFileSync('build/fishing-hook62.json', JSON.stringify({ htmlSha256, results, water, errors }, null, 2));
    console.log('96 inside-to-outside lip crossings and line endpoints, plus 72 catch poses above water');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
