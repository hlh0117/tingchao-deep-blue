/* Run with NODE_PATH pointing to an installation of Playwright 1.58.2.
 * Tests actual pages with synthetic GATT data; never establishes a real radio link. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('lakeside-bindings-v1',JSON.stringify({rod:{id:'previous-browser-id',name:'Lakeside-1111',rodCalibrated:true,neutral:[0,0,1],rodTangent:[1,0,0],rodSpan:1}})));
  await page.goto(pathToFileURL(path.resolve(__dirname, '../build/lakeside-pc/Lakeside.html')).href);
  await page.click('[data-mode="keyboard"]');await page.click('#start');await page.evaluate(()=>{Lakeside.game.random=()=>0;});await page.keyboard.press('Enter');
  await page.waitForFunction(() => Lakeside.game.phase === 'bite', { timeout: 20000 });
  await page.keyboard.down('Space'); await page.keyboard.down('r');
  await page.waitForFunction(() => Lakeside.game.phase === 'fight');
  await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => Lakeside.game.spool > .5));
  await page.keyboard.up('r'); await page.keyboard.up('Space');
  await page.click('#pause');
  const before = await page.evaluate(() => Lakeside.game.clock); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => Lakeside.game.clock), before);
  await page.click('#resume'); assert.equal(await page.evaluate(() => Lakeside.game.paused), false);
  await page.click('#settings'); assert.ok(await page.evaluate(() => Lakeside.game.paused));
  await page.click('[data-mode="motion"]'); await page.click('#start');
  assert.ok(await page.locator('#setup').evaluate(e => e.open));
  assert.match(await page.locator('#setup-message').textContent(), /需要两台/);

  await page.evaluate(() => {
    const characteristic = () => Object.assign(new EventTarget(), { startNotifications: async function () { return this; } });
    function makeDevice(id) {
      const c = characteristic(); const d = Object.assign(new EventTarget(), { id, name: 'Lakeside-' + id, c });
      d.gatt = { connected: false, connect: async function () { this.connected = true; return this; },
        getPrimaryService: async () => ({ getCharacteristic: async () => c }),
        disconnect() { this.connected = false; d.dispatchEvent(new Event('gattserverdisconnected')); } };
      return d;
    }
    window.fakeDevices = [makeDevice('1111'), makeDevice('2222')]; window.nextDevice = 0;
    Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: async () => fakeDevices[nextDevice] } });
    window.sendSample = (device, seq, accel, gyro, buttons = 0) => {
      const b = new ArrayBuffer(20), v = new DataView(b); v.setUint8(0, 1); v.setUint8(1, 3);
      v.setUint8(2, buttons); v.setUint8(3, 84); v.setUint16(4, seq, true); v.setUint16(6, seq * 20 % 65536, true);
      accel.forEach((x, i) => v.setInt16(8 + i * 2, Math.round(x * 4096), true));
      gyro.forEach((x, i) => v.setInt16(14 + i * 2, Math.round(x * 16), true));
      device.c.value = v; device.c.dispatchEvent(new Event('characteristicvaluechanged'));
    };
  });
  await page.click('#connect-rod'); await page.waitForFunction(() => document.querySelector('#rod-device').textContent.includes('1111'));
  assert.ok(await page.evaluate(()=>Lakeside.motion.rod.rodCalibrated&&Lakeside.motion.rod.rodSpan===1),'Saved pose must survive browser device-ID rotation for the selected same named Passport');
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('lakeside-bindings-v1')).rod.rodCalibrated),'An unready connection must not erase a valid saved pose');
  await page.click('#connect-reel'); await page.waitForFunction(() => document.querySelector('#setup-message').textContent.includes('第二台'));
  assert.ok(await page.evaluate(() => fakeDevices[0].gatt.connected), 'Duplicate assignment must not disconnect the rod');
  await page.evaluate(() => { nextDevice = 1; }); await page.click('#connect-reel');
  await page.waitForFunction(() => document.querySelector('#reel-device').textContent.includes('2222'));
  await page.evaluate(() => {
    window.seqs = [0, 0]; window.accels = [[0, 0, 1], [0, 0, 1]]; window.gyros = [[0, 0, 0], [0, 0, 0]];window.physicalButtons=[0,0];
    window.feed = setInterval(() => fakeDevices.forEach((d, i) => {
      if (d.gatt.connected) {let a=accels[i],w=gyros[i];if(i===1&&window.circle){const t=performance.now()*.001*2*Math.PI;w=[Math.cos(t)*100,Math.sin(t)*80,0];}sendSample(d, ++seqs[i], a, w,physicalButtons[i]);}
    }), 20);
  });
  await page.waitForTimeout(100);
  await page.evaluate(()=>{window.savedRAF=requestAnimationFrame;window.queuedRAF=[];window.requestAnimationFrame=cb=>{queuedRAF.push(cb);return 0;};});
  await page.click('#rod-neutral');await page.waitForTimeout(2300);
  assert.ok(await page.evaluate(()=>Lakeside.motion.rod.pendingRodNeutral),'Rod countdown must finish even with rendering suspended');
  await page.evaluate(()=>{window.requestAnimationFrame=savedRAF;for(const cb of queuedRAF.splice(0))savedRAF(cb);});
  await page.evaluate(() => { accels[0] = [.8660254, 0, .5]; }); await page.waitForTimeout(100);
  await page.click('#rod-raised');await page.waitForFunction(()=>Lakeside.motion.rod.rodCalibrated); await page.click('#reel-start');
  await page.click('#reel-finish');assert.ok(await page.evaluate(()=>Lakeside.motion.reel.orbit.capturing&&Lakeside.motion.reel.orbitFallback.capturing));
  assert.equal(await page.inputValue('#reel-gesture'),'cone');
  await page.evaluate(() => { window.circle=true; }); await page.waitForTimeout(3500);
  await page.click('#reel-finish'); assert.match(await page.locator('#setup-message').textContent(), /摇轮校准完成/);
  await page.click('#connect-reel');
  await page.waitForFunction(()=>Lakeside.motion.reel.fresh(performance.now())&&document.querySelector('#reel-device').textContent.includes('2222'));
  assert.ok(await page.evaluate(()=>fakeDevices[0].gatt.connected&&Lakeside.motion.rod.rodCalibrated),'Reconnecting the reel must preserve the other controller and rod pose');
  await page.waitForFunction(()=>Lakeside.motion.reel.reelCalibrated);
  await page.click('#start'); if(await page.locator('#resume').isVisible())await page.click('#resume');
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => Lakeside.motion.rod.lift > .8 && Lakeside.motion.reel.rate > .75));
  await page.evaluate(()=>{const g=Lakeside.game;g.phase='fight';g.phaseTime=3;g.distance=80;g.tension=.65;g.lastInputLift=.1;g.lineJerkLoad=0;g.lastHardJerk=-Infinity;g.lineHazard=0;g.lineBudget=Infinity;g.hookBudget=Infinity;g.paused=true;document.querySelector('#paused').hidden=false;});
  await page.click('#resume');await page.waitForTimeout(100);assert.ok(await page.evaluate(()=>Lakeside.game.lineJerkLoad<.001),'Resuming with a changed held pose must not invent a damaging jerk');
  await page.evaluate(()=>{Lakeside.game.phase='ready';Lakeside.game.paused=false;physicalButtons[0]=4;});
  await page.waitForTimeout(250);
    assert.equal(await page.evaluate(()=>Lakeside.game.phase),'ready','Holding OK charges without auto casting');
  const crank=await page.evaluate(()=>Lakeside.scene.crank.rotation.x);await page.waitForTimeout(300);
  assert.ok(Math.abs(await page.evaluate(()=>Lakeside.scene.crank.rotation.x)-crank)>1,'Hand/crank must move before a fish is hooked');
    await page.evaluate(()=>{physicalButtons[0]=0;});
  await page.waitForFunction(()=>Lakeside.game.phase==='casting');
    const shortDistance=await page.evaluate(()=>Lakeside.game.castDistance);assert.ok(shortDistance>14&&shortDistance<30);
    await page.evaluate(()=>{Lakeside.game.phase='ready';physicalButtons[0]=4;});await page.waitForTimeout(1900);
    assert.equal(await page.evaluate(()=>Lakeside.game.phase),'ready');
    await page.evaluate(()=>{physicalButtons[0]=0;});await page.waitForFunction(()=>Lakeside.game.phase==='casting');
    assert.ok(await page.evaluate(()=>Lakeside.game.castDistance)>=35.5);
  await page.evaluate(() => { fakeDevices[1].gatt.disconnect(); });
  await page.waitForFunction(() => Lakeside.game.paused);
  assert.match(await page.locator('#pause-reason').textContent(), /断开/);
  await page.click('#resume'); assert.ok(await page.evaluate(() => Lakeside.game.paused));
  await page.evaluate(() => clearInterval(feed));
  await page.setViewportSize({ width: 900, height: 650 });
  await page.screenshot({ path: path.resolve(__dirname, '../build/fishing-browser-900.png') });
  assert.deepEqual(errors, []);
  await browser.close();
  console.log('Browser keyboard play, pause, calibration, dual synthetic GATT, duplicate-device rejection and disconnect handling: PASS');
})().catch(error => { console.error(error); process.exit(1); });
