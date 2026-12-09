const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
 const browser = await chromium.launch({ channel: 'msedge' });
 try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(pathToFileURL(path.resolve('build/lakeside-pc/Lakeside.html')).href);
  await page.click('#start');
  const result = await page.evaluate(async () => {
   const { scene, game } = Lakeside;
   await Promise.all([scene.hands.ready, scene.environmentReady]);
   Object.assign(game, { paused: true, phase: 'waiting', distance: 24, lift: .27, dragTurns: 0 });
   scene.rotorCover.geometry.computeBoundingBox();
   const coverRadius = scene.rotorCover.geometry.boundingBox.max.x;
   const samples = [];
   for (let i = 0; i <= 48; i++) {
    game.handTurns = i * 4.6 / 48;
    scene.render(game, 0, 16);
    const point = index => new THREE.Vector3().fromArray(scene.guideLinePosition, index * 3);
    const takeoff = scene.spoolRoot.worldToLocal(point(0));
    const groove = Array.from({ length: 9 }, (_, i) => scene.lineRoller.worldToLocal(point(i + 1)).length());
    const wrapStart = new THREE.Vector3().fromArray(scene.windingPositions);
    const guideError = point(10).distanceTo(scene.guides[0].position);
     const coverEnd = scene.rotorCover.geometry.boundingBox.max.y + scene.bail.position.y;
     const skirtRear = scene.spoolRoot.position.y - .174;
    samples.push({
     axial: scene.spoolRoot.position.y, rotation: scene.spoolRoot.rotation.y,
     radial: Math.hypot(takeoff.x, takeoff.z), offset: takeoff.y,
     wrapError: wrapStart.distanceTo(takeoff), groove, guideError, coverOverlap: coverEnd - skirtRear
    });
   }
   scene.render(game, 0, 16);
   const stopped = scene.spoolRoot.position.y;
   game.phase = 'casting';
   scene.render(game, 0, 16);
   const cast = { count: scene.guideLineGeometry.drawRange.count, wrap: scene.windingTrail.visible };
   game.phase = 'fight';
   game.dragTurns = .75;
   scene.render(game, 0, 16);
   const drag = { axial: scene.spoolRoot.position.y, rotation: scene.spoolRoot.rotation.y };
   game.phase = 'waiting'; game.dragTurns = 0; game.handTurns = .14;
   scene.render(game, 0, 16);
   return { samples, stopped, cast, drag, coverRadius, guideCount: scene.guides.length,
    line: scene.line.material.color.getHexString(), spoolLit: scene.woundLine.material.emissiveIntensity };
  });
  const travel = result.samples.map(s => s.axial);
  assert.ok(Math.abs(result.coverRadius - .12) < 1e-6);
  assert.ok(Math.abs(Math.max(...travel) - Math.min(...travel) - .068) < 1e-6);
  assert.ok(Math.abs(travel.at(-1) - travel[0]) < 1e-7);
  for (const s of result.samples) {
   assert.ok(Math.abs(s.radial - .139) < 1e-5 && Math.abs(s.offset - .006) <= .03401);
   assert.ok(s.coverOverlap > .017);
   assert.ok(s.groove.every(r => Math.abs(r - .0147) < 1e-5));
   assert.ok(s.wrapError < .0015 && s.guideError < 1e-5);
   assert.ok(s.rotation === 0);
  }
  assert.deepEqual(result.cast, { count: result.guideCount + 2, wrap: false });
  assert.equal(result.stopped, travel.at(-1));
  assert.equal(result.drag.axial, result.stopped);
  assert.ok(Math.abs(result.drag.rotation + 1.5 * Math.PI) < 1e-7);
  assert.equal(result.line, '32d789');
  assert.ok(result.spoolLit > 0);
  await page.screenshot({ path: 'build/fishing-emerald-reel59.png', clip: { x: 700, y: 365, width: 490, height: 410 } });
  console.log('49 crank positions: roller groove, winding, axial stroke, independent drag and open-bail routing PASS');
 } finally {
  await browser.close();
 }
})().catch(error => { console.error(error); process.exitCode = 1; });

