import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, devices } from 'playwright';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:8094/lepoglava/');
const output = process.env.LEPOGLAVA_SHOTS;
const [mode = '--default', extra] = process.argv.slice(3);
const modes = ['--default','--covers','--belostenca','--barriers','--edges','--gallery','--capture'];
assert.ok(modes.includes(mode) && extra === undefined, 'Choose one check: ' + modes.join(', '));
const browser = await chromium.launch({
  executablePath: process.env.LEPOGLAVA_CHROMIUM,
  args: ['--use-gl=angle', `--use-angle=${process.env.DRIVE_TEST_ANGLE || 'gl'}`, '--enable-webgl'],
});

async function ready(page) {
  await page.locator('body[data-ready]').waitFor({ state: 'attached', timeout: 90_000 });
  assert.equal(await page.locator('body').getAttribute('data-ready'), 'true', await page.locator('#stage').textContent());
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 15_000 });
}

async function open(page, query) {
  const url = new URL(query, origin);
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await ready(page);
  assert.equal((await page.locator('#hud h1').textContent()).trim(), 'Lepoglava');
}

function watch(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  return errors;
}

async function screenshot(page, name) {
  if (!output) return;
  await mkdir(output, { recursive: true });
  await page.screenshot({ path: join(output, `${name}.png`) });
}

// Pause the initial drive import so even a warm local cache shows the
// progress indicator. Release it before exercising the real startup path.
async function checkMeter(page,query,shot) {
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route(/\/drive\.js(?:\?|$)/,async route => {
    await gate;
    await route.continue();
  },{times:1});
  try {
    await page.goto(new URL(query, origin).href,{waitUntil:'domcontentloaded'});
    if (!query) {
      const picker = page.locator('#opening-weather');
      await picker.waitFor({state:'visible'});
      const cards = picker.locator('button img');
      assert.equal(await cards.count(),4);
      await cards.evaluateAll(images => Promise.all(images.map(img => img.decode())));
      await screenshot(page,'weather-before');
      await picker.locator('[data-weather=sun]').click();
    }
    await page.locator('#loading-eta:not([hidden])').waitFor({state:'visible'});
    const cover = await page.locator('#loading picture img').evaluate(async image => {
      await image.decode();
      const path = new URL(image.currentSrc).pathname;
      const requested = performance.getEntriesByType('resource')
        .filter(entry => /\/cover(?:-portrait|-tablet)?\.webp/.test(entry.name));
      return { file:path.split('/').pop(), count:requested.length, aspect:innerWidth/innerHeight };
    });
    assert.equal(cover.file,cover.aspect<.6?'cover-portrait.webp':cover.aspect<=1?'cover-tablet.webp':'cover.webp');
    assert.equal(cover.count,1,'Only preload the selected church view');
    const meter = await page.locator('#opening-progress').evaluate(root => {
      const rect = id => root.querySelector(id).getBoundingClientRect();
      const stage=rect('#stage'), percent=rect('#loading-percent'), track=rect('#loading-track');
      const eta=rect('#loading-eta'), label=root.querySelector('#loading-eta span');
      const row=Math.round(-new DOMMatrix(getComputedStyle(label).transform).m42/20);
      return { clear:stage.right<=percent.left && percent.bottom<=track.top && track.bottom<=eta.top &&
        eta.left>=0 && eta.right<=innerWidth && eta.bottom<=innerHeight,
        message:label.textContent.split('\n')[row] };
    });
    assert.ok(meter.clear,'Loading text, bar and remaining time must fit');
    assert.match(meter.message,/^Još /);
    if (!query) {
      const gap = await page.evaluate(() => {
        const rect = id => document.getElementById(id).getBoundingClientRect();
        const picker = rect('opening-weather');
        return picker.height ? rect('opening-progress').top - picker.bottom : -Infinity;
      });
      assert.ok(gap >= 0, 'Progress must not cover the weather choices');
      console.log('Weather chooser gap:',gap,'px');
    }
    if (shot) await screenshot(page,shot);
  } finally { resume(); }
  await ready(page);
  assert.equal(await page.locator('#loading-eta').isVisible(),false);
}

async function speed(page, minimum) {
  await page.waitForFunction((min) => Number(document.querySelector('#speed').textContent) >= min, minimum);
}

// Restore a real parked pose using Tour's normal session recovery. A
// spinning speedometer alone does not establish that the tyres made progress.
async function checkFreeDrive(page,vehicle,pose,field,target,label) {
  await page.evaluate(({vehicle,pose})=>{
    sessionStorage.setItem('lepoglava.drive.resume',JSON.stringify({...pose,vehicle,at:Date.now()}));
  },{vehicle,pose});
  await open(page,'?vrijeme=sunce');
  assert.equal(await page.locator('body').getAttribute('data-vehicle'),vehicle);
  const position=()=>page.evaluate(k=>Number(document.body.dataset[k]),field);
  const start=await position();
  const direction=Math.sign(target-start);
  assert.ok(Math.abs(target-start)>3,label+' starts on the near side');
  await page.keyboard.down('ArrowUp');
  try {
    await page.waitForFunction(([k,end,dir])=>dir*(Number(document.body.dataset[k])-end)>=0,[field,target,direction],{timeout:12000});
    await screenshot(page,label);
  } finally { await page.keyboard.up('ArrowUp'); }
  assert.ok(direction*((await position())-start)>3,label+' must move in world space');
}

// Approach each physical rail head on. Check displacement, not just
// the speedometer, so a missing wall or an early invisible stop fails.
async function checkBarriers(page) {
  const {roadEnds} = await import('../src/route-data.js');
  await page.goto(origin.href+'?vrijeme=sunce&pogled=polaziste');
  await ready(page);
  for (const [i,{point:[x,z],dx,dz}] of roadEnds.entries()) {
    for (const vehicle of ['fico','tractor']) {
      const pose={x:x-8*dx,z:z-8*dz,yaw:Math.atan2(-dx,-dz),vehicle};
      await page.evaluate(p=>sessionStorage.setItem('lepoglava.drive.resume',
        JSON.stringify({...p,at:Date.now()})),pose);
      await open(page,'?vrijeme=sunce');
      assert.equal(await page.locator('body').getAttribute('data-vehicle'),vehicle);
      // Project onto the road direction, including streets parallel to X.
      const gap=({x,z,dx,dz,limit})=>{
        const state=document.body.dataset;
        const remaining=(x-Number(state.lepoglavaX))*dx+(z-Number(state.lepoglavaZ))*dz;
        return limit===undefined?remaining:remaining<limit;
      };
      const barrier={x,z,dx,dz};
      const label='end-'+i+'-'+vehicle;
      assert.ok(Math.abs(await page.evaluate(gap,barrier)-8)<.2,label+' initial position');
      await page.keyboard.down('ArrowUp');
      try {
        await speed(page,2);
        await page.waitForFunction(gap,{...barrier,limit:2.2},{timeout:12000});
        await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)<3,
          undefined,{timeout:5000});
        await screenshot(page,label);
        const remaining=await page.evaluate(gap,barrier);
        assert.ok(remaining>1 && remaining<2.4,label+' distance to barrier '+remaining);
        console.log(label,remaining.toFixed(2)+' m');
      } finally { await page.keyboard.up('ArrowUp'); }
    }
  }
}

try {
  const desktop = await browser.newPage({ viewport: { width: 1100, height: 660 } });
  const desktopErrors = watch(desktop);
  if (mode === '--covers') {
    for (const [width,height] of [[1366,800],[820,1024],[390,844],[390,664]]) {
      await desktop.setViewportSize({width,height});
      await checkMeter(desktop,'?vrijeme=sunce&pogled=polaziste',`cover-${width}x${height}`);
      console.log('Cover, progress meter and startup passed',width,height);
    }
    // A weather URL bypasses the chooser. Exercise the real transition too.
    await checkMeter(desktop,'','weather-selected');
  } else if (mode === '--belostenca') {
    // The barrier moves in the exercise. Fix the camera relative to the junction.
    const {belostenca:road} = await import('../src/route-data.js');
    const pose = { x:road.x+54*road.dx, z:road.z+54*road.dz,
      yaw:Math.atan2(-road.dx,-road.dz), vehicle:'fico' };
    await desktop.setViewportSize({width:1280,height:800});
    await desktop.addInitScript(p => sessionStorage.setItem('lepoglava.drive.resume',
      JSON.stringify({...p,at:Date.now()})),pose);
    await open(desktop,'?vrijeme=sunce');
    const {lepoglavaX:x,lepoglavaZ:z,lepoglavaYaw:yaw} = await desktop.locator('body').evaluate(b=>({...b.dataset}));
    assert.ok(Math.hypot(x-pose.x,z-pose.z)<.02 && Math.abs(yaw-pose.yaw)<.002,'Pose at 54 m');
    await screenshot(desktop,'belostenca-54');
    await desktop.locator('#points').click();
    await desktop.locator('#map-search-input').waitFor({state:'visible'});
    await desktop.evaluate(()=>Promise.all(document.getAnimations().filter(a =>
      a.effect?.getTiming().iterations !== Infinity).map(a=>a.finished.catch(()=>{}))));
    await screenshot(desktop,'belostenca-54-map');
    console.log('Belostenca pose at 54 m verified',x,z,yaw);
  } else if (mode === '--barriers') {
    await checkBarriers(desktop);
  } else if (mode === '--edges') {
    await desktop.setViewportSize({width:1024,height:640});
    // A broad green patch in the path or the wall cap is a regression.
    // These are normalized checkpoints in fixed daylight views of the scene.
    const failures=[];
    for(const [id,rects] of [
      // Check the walkable steps and the return beside them separately.
      // A grey stairway in place of a bank used to pass every paving check.
      // The last two samples cover the triangles joining the toe to the walk.
      ['sv-prilaz',[[.29,.60,.36,.65],[.024,.514,.087,.585,'bank'],
        [.37,.693,.407,.72],[.355,.715,.38,.753]]],
      ['sv-povratak',[[.696,.61,.73,.628],[.784,.647,.871,.712,'bank']]],
      ['rub-trijem-1',[[.455,.631,.529,.703]]],
      ['rub-trijem-2',[[.49,.602,.56,.681]]],
      ['rub-spoj',[[.535,.537,.565,.605]]],
      ['rub-stube',[[.48,.67,.53,.73],[.48,.84,.53,.95]]],
      ['rub-ulaz',[[.535,.78,.605,.88]]],
      ['rub-zivica',[[.435,.61,.535,.675]]],
      ['rub-travnjak',[[.68,.514,.79,.54]]],
      ['rub-predvorje',[[.31,.69,.43,.74]]],
    ]){
      await open(desktop,'?vrijeme=sunce&pogled='+id);
      await desktop.addStyleTag({content:'#hud,#intro,.curtain{visibility:hidden!important}'});
      await screenshot(desktop,id);
      const png=await desktop.screenshot();
      const fractions=await desktop.evaluate(async({rects,image})=>{
        const img=new Image();
        img.src='data:image/png;base64,'+image;
        await img.decode();
        const canvas=document.createElement('canvas');
        const w=canvas.width=img.width,h=canvas.height=img.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0);
        return rects.map(([x,y,u,v])=>{
          const {data}=ctx.getImageData(x*w,y*h,(u-x)*w,(v-y)*h);
          let turf=0;
          for(let i=0;i<data.length;i+=4)if(data[i+1]>data[i]*1.12&&data[i+1]>data[i+2]*1.3)turf++;
          return turf*4/data.length;
        });
      },{rects,image:png.toString('base64')});
      fractions.forEach((value,i)=>{
        const bank=rects[i][4]==='bank';
        if(bank ? value<.7 : value>=.05) failures.push({id,area:bank?'bank':'paving',rect:rects[i],value});
      });
    }
    assert.deepEqual(failures,[]);
    console.log('Checked ten fixed daylight views of the stair banks, hedge, landings and paving.');
  } else if (mode === '--gallery') {
    await desktop.setViewportSize({ width: 900, height: 562 });
    for (const id of ['square', 'gallery', 'belostenca', 'crkva', 'crkva-ulaz', 'fico']) {
      await open(desktop, `?vrijeme=sunce&pogled=${id}`);
      await desktop.addStyleTag({ content: '#hud,.curtain { visibility:hidden!important }' });
      await screenshot(desktop, `view-${id}`);
    }
  } else if (mode === '--capture') {
    await open(desktop, '?vrijeme=sunce&pogled=square');
    await screenshot(desktop, 'lepoglava-approach');
    await open(desktop, '?vrijeme=sunce&pogled=polaziste');
    await screenshot(desktop, 'lepoglava-start-church-bound');
    await desktop.setViewportSize({ width: 1024, height: 640 });
    for(const [id,file] of [
      ['sv-prilaz','hall'],['sv-povratak','hall-reverse'],['sv-izlozi','shops'],
      ['sv-prijelaz','crossing'],['sv-trijem','gables'],['sv-north','north'],
      ['sv-samostan','monastery'],['sv-crkva-2025','church'],['sv-istok','return'],
    ]) {
      await open(desktop, '?vrijeme=sunce&pogled='+id);
      assert.equal(await desktop.locator('body').getAttribute('data-camera'),id);
      await desktop.addStyleTag({ content:'#hud,#intro,.curtain{visibility:hidden!important}' });
      await screenshot(desktop, 'lepoglava-'+file+'-street-view');
    }
    await desktop.setViewportSize({ width: 1480, height: 987 });
    await open(desktop, '?vrijeme=sunce&pogled=sv-crkva');
    await screenshot(desktop, 'lepoglava-church-crossing');
    if (await desktop.locator('body').getAttribute('data-camera') === 'sv-crkva') {
      await desktop.setViewportSize({ width: 1024, height: 768 });
      await open(desktop, '?vrijeme=sunce&pogled=crkva-ulaz');
      await screenshot(desktop, 'lepoglava-church-west');
    }
  } else {
    await checkMeter(desktop, '?vrijeme=sunce&pogled=polaziste');
    const start = await desktop.locator('body').evaluate(({ dataset }) => ({
      station: Number(dataset.lepoglavaStation), yaw: Number(dataset.lepoglavaYaw),
    }));
    assert.ok(Math.abs(start.station) < 1, `Starts at station ${start.station}`);
    assert.ok(Math.cos(start.yaw) > 0.95, `Points toward church at yaw ${start.yaw}`);
    await desktop.locator('#pause').click();
    await desktop.locator('#weather').click();
    const weather = await desktop.locator('#weather-kinds img').evaluateAll(async images =>
      Promise.all(images.map(async img=>{
        await img.decode();
        return [new URL(img.currentSrc).pathname.split('/').pop(),img.naturalWidth,img.naturalHeight];
      })));
    assert.equal(weather.length,4);
    assert.match(weather[0][0],/^weather-live(?:-autumn|-advent|-winter)?\.webp$/);
    assert.deepEqual(weather.slice(1).map(row=>row[0]),['weather-sun.webp','weather-autumn.webp','weather-snow.webp']);
    assert.ok(weather.every(([,w,h])=>w===384&&h===192));
    await desktop.locator('#close').click();
    await desktop.keyboard.down('ArrowUp');
    await speed(desktop, 2);
    await desktop.waitForFunction(() => Number(document.body.dataset.lepoglavaStation) <= -1);
    await desktop.keyboard.down('ArrowLeft');
    await desktop.waitForFunction(() => Number(document.body.dataset.lepoglavaYaw) > .59);
    await desktop.keyboard.up('ArrowLeft');
    await desktop.waitForFunction(() => Number(document.body.dataset.lepoglavaLateral) < -4.05,
      undefined, {timeout:15000});
    await desktop.waitForFunction(() => Number(document.querySelector('#speed').textContent) < 3,
      undefined, {timeout:10000});
    const edge=Number(await desktop.locator('body').getAttribute('data-lepoglava-lateral'));
    assert.ok(edge < -4 && edge > -5.8,`Footing should stop the car on the walk, got ${edge}`);
    await desktop.keyboard.up('ArrowUp');

    await open(desktop, '?vrijeme=sunce&pogled=polaziste');
    await desktop.locator('#tour').click();
    await desktop.locator('body[data-tour="on"]').waitFor({ state: 'attached' });
    if (output) for(const distance of [17,20,22,25,35,40,44,89,108,115,130,169,196,275]) {
      await desktop.waitForFunction(d => Number(document.body.dataset.lepoglavaStation) <= -d,
        distance, {timeout: 90_000});
      await screenshot(desktop, 'drive-'+distance);
    }
    await desktop.waitForFunction(() => Number(document.body.dataset.lepoglavaStation) <= -283.25,
      undefined, { timeout: 180_000 });
    await desktop.locator('body[data-camera="crkva"][data-tour="off"]').waitFor({ state: 'attached' });
    const stop=Number(await desktop.locator('body').getAttribute('data-lepoglava-station'));
    assert.ok(stop > -284 && stop < -283.25,'Keep the vehicle clear of the zebra crossing, got '+stop);
    await screenshot(desktop, 'lepoglava-guided-arrival');

    await open(desktop, '?vrijeme=sunce&pogled=polaziste');
    await desktop.locator('#pause').click();
    await desktop.getByRole('tab', { name: 'Vožnja' }).click();
    await desktop.locator('[data-vehicle="tractor"]').click();
    await desktop.locator('body[data-vehicle="tractor"]').waitFor({ state: 'attached' });
    await desktop.locator('#close').click();
    await desktop.keyboard.down('ArrowUp');
    await speed(desktop, 2);
    await desktop.keyboard.up('ArrowUp');
    await screenshot(desktop, 'lepoglava-ferguson');
    await desktop.locator('#pause').click();
    await desktop.getByRole('tab', { name: 'Vožnja' }).click();
    await desktop.locator('[data-vehicle="fico"]').click();
    await desktop.locator('body[data-vehicle="fico"]').waitFor({ state: 'attached' });
    const lawn={x:-63.305,z:-235.695,yaw:-.673};
    for(const vehicle of ['fico','tractor']){
      await checkFreeDrive(desktop,vehicle,lawn,'lepoglavaLateral',10,'grass-'+vehicle);
    }
    await checkFreeDrive(desktop,'fico',{x:1.72,z:10,yaw:Math.PI},'lepoglavaStation',17,'past-Belostenca');
    await checkFreeDrive(desktop,'fico',{x:-90,z:-252,yaw:.957},'lepoglavaStation',-295,'past-church');
    await open(desktop,'?vrijeme=sunce');
    await desktop.locator('#intro').waitFor({state:'visible'});
    await desktop.locator('#intro').waitFor({state:'hidden',timeout:45000});
    assert.equal(await desktop.locator('body').getAttribute('data-camera'),'chase');
    await desktop.emulateMedia({reducedMotion:'reduce'});
    await open(desktop,'?vrijeme=sunce');
    assert.ok(await desktop.locator('#intro').isHidden());
  }
  assert.deepEqual(desktopErrors, []);
  await desktop.close();
  if (mode === '--default') {
    const mobile = await browser.newPage(devices['iPhone 14']);
    const mobileErrors = watch(mobile);
    const parked = new Set();
    mobile.on('request',req=>{
      const path=new URL(req.url()).pathname;
      if(path.endsWith('.glb'))parked.add(path.split('/').pop());
    });
    await checkMeter(mobile, '?vrijeme=sunce&grafika=stednja');
    assert.deepEqual([...parked],['silver.glb']);
    await mobile.locator('#tour').tap();
    await mobile.locator('body[data-tour="on"]').waitFor({state:'attached'});
    assert.equal((await mobile.locator('#tour span').textContent()).trim(),'Preuzmi vožnju');
    await mobile.locator('#tour').tap();
    await mobile.locator('body[data-tour="off"]').waitFor({state:'attached'});
    const throttle = mobile.locator('#touch [data-input="forward"]');
    await throttle.waitFor({ state: 'visible' });
    const rect = await throttle.boundingBox();
    const touch = await mobile.context().newCDPSession(mobile);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }],
    });
    await speed(mobile, 2);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await screenshot(mobile, 'lepoglava-touch-saving');
    assert.deepEqual(mobileErrors, []);
    await mobile.close();
    console.log('Passed church-bound manual start, the guided stop before the church crossing, both Tour vehicles, and mobile emulated saving-mode touch driving.');
  } else if (mode === '--capture') console.log('Captured the starting direction and nine October 2025 viewpoints in desktop standard graphics.');
} finally {
  await browser.close();
}
