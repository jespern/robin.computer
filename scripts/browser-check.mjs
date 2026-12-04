// Dependency-free visual/interaction checks. Uses an isolated headless Chrome
// profile and a local static server; never connects to the private Robin app.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const examples=JSON.parse(await readFile(join(root,'scripts/capture/scenarios.json'),'utf8')).map(s=>s.id);
const chrome = process.env.ROBIN_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const artifacts = resolve(process.env.ROBIN_SCREENSHOTS || join(tmpdir(), 'robin-landing-screenshots'));
const profile = await mkdtemp(join(tmpdir(), 'robin-landing-chrome-'));
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://fixture').pathname;
  const path = resolve(root, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  if (!path.startsWith(root + '/')) { res.writeHead(404).end(); return; }
  try {
    const bytes = await readFile(path);
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
let browser, closed, socket, command;
try {
  browser = spawn(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-sync', '--disable-extensions', '--disable-features=MediaRouter,OptimizationHints,Translate', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile, 'about:blank'], { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
  closed = new Promise(resolve => browser.once('close', resolve));
  const endpoint = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Chrome readiness timeout')), 15000);
    const lines = createInterface({ input: browser.stderr });
    lines.on('line', line => { const match = /DevTools listening on (ws:\/\/\S+)/.exec(line); if (match) { clearTimeout(timer); resolve(match[1]); } });
    browser.once('error', error => { clearTimeout(timer); reject(error); });
    browser.once('exit', () => { clearTimeout(timer); reject(Error('Chrome exited before readiness')); });
  });
  socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  let next = 0;
  const pending = new Map(), eventWaiters = new Map(), requests = [], errors = [], failedRequests = [];
  socket.addEventListener('message', event => {
    const value = JSON.parse(event.data);
    if(value.method&&eventWaiters.has(value.method)){for(const done of [...eventWaiters.get(value.method)])done();}
    if (value.id) {
      const request = pending.get(value.id);
      if (request) { clearTimeout(request.timer); pending.delete(value.id); value.error ? request.reject(Error(value.error.message)) : request.resolve(value.result); }
    } else if (value.method === 'Network.requestWillBeSent') requests.push(value.params.request.url);
    else if (value.method === 'Runtime.exceptionThrown') errors.push(value.params.exceptionDetails.text);
    else if (value.method === 'Network.loadingFailed') failedRequests.push(value.params.errorText);
    else if (value.method === 'Network.responseReceived' && value.params.response.status >= 400) failedRequests.push(value.params.response.url);
  });
  command = (method, params = {}, sessionId) => {
    const id = ++next;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout: ' + method)); }, 15000);
      pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  };
  const { targetId } = await command('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
  const call = (method, params) => command(method, params, sessionId);
  const evaluate = async expression => {
    const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const contrastCheck = `(() => {
    const rgb = value => (value.match(/[\\d.]+/g) || []).map(Number);
    const luminance = channels => channels.slice(0,3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((n,v,i) => n + v * [.2126,.7152,.0722][i], 0);
    return Array.from(document.body.querySelectorAll('*')).filter(el => !el.closest('[aria-hidden="true"],svg,script,style') && Array.from(el.childNodes).some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())).flatMap(el => {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return [];
      let ancestor = el, background;
      while (ancestor) {
        const candidate = rgb(getComputedStyle(ancestor).backgroundColor);
        if (candidate.length === 3 || candidate[3] === 1) { background = candidate; break; }
        ancestor = ancestor.parentElement;
      }
      if (!background) return [];
      const values = [luminance(rgb(style.color)), luminance(background)].sort((a,b) => a-b);
      const ratio = (values[1]+.05)/(values[0]+.05);
      const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.67 && parseFloat(style.fontWeight) >= 700);
      return ratio + .01 < (large ? 3 : 4.5) ? [{text:el.textContent.trim().slice(0,45),color:style.color,ratio:Math.round(ratio*100)/100}] : [];
    });
  })()`;
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
  await mkdir(artifacts, { recursive: true });
  function pageLoad(){
    let finish;const promise=new Promise((resolve,reject)=>{
      const done=()=>{clearTimeout(timer);eventWaiters.get('Page.loadEventFired')?.delete(done);resolve();};
      const timer=setTimeout(()=>{eventWaiters.get('Page.loadEventFired')?.delete(done);reject(Error('page load deadline'));},15000);
      if(!eventWaiters.has('Page.loadEventFired'))eventWaiters.set('Page.loadEventFired',new Set());
      eventWaiters.get('Page.loadEventFired').add(done);finish=done;
    });return {promise,cancel:()=>finish()};
  }
  async function navigate(path){
    // CDP observes the real load even when page JavaScript is disabled.
    const load=pageLoad();const result=await call('Page.navigate',{url:base+path});
    if(result.loaderId)await load.promise;else load.cancel();
  }
  async function tap(selector,mobile){
    const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('missing target');e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!e.contains(document.elementFromPoint(x,y)))throw Error('covered target');return{x,y}})()`);
    if(mobile){await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    else{await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});}
  }
  async function key(key,code=key){await call('Input.dispatchKeyEvent',{type:'keyDown',key,code});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code});}
  async function waitFor(expression){return evaluate(`new Promise((resolve,reject)=>{const check=()=>{if((${expression})){cleanup();resolve(true)}};const ob=new MutationObserver(check),timer=setTimeout(()=>{cleanup();reject(Error('UI condition deadline'))},5000);function cleanup(){clearTimeout(timer);ob.disconnect()}ob.observe(document,{subtree:true,attributes:true,childList:true,characterData:true});check()})`);}
  for(const path of ['/','/architecture/','/addons/','/privacy/','/terms/']){
    for(const width of [320,390,768,1024,1440,1920]){
      const mobile=width<600;
      await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile});
      await navigate(path);
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,`${path}: horizontal overflow at ${width}px`);
      assert.equal(await evaluate(`document.querySelectorAll('h1').length`),1,`${path}: missing/duplicate main heading`);
      assert.equal(await evaluate(`Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)`),true,`${path}: local image failure`);
      assert.equal(await evaluate(`Array.from(document.querySelectorAll('a[href^="#"]')).every(a=>a.hash===''||!!document.getElementById(a.hash.slice(1)))`),true,`${path}: broken section anchor`);
      assert.deepEqual(await evaluate(contrastCheck),[],`${path}: contrast below WCAG AA at ${width}px`);
      if(path==='/'){
        for(const name of [...examples.slice(1),examples[0]]){
          await tap(`[data-panel="${name}"]`,mobile);
          assert.equal(await evaluate(`document.querySelector('[role="tab"][aria-selected="true"]').dataset.panel`),name);
          assert.equal(await evaluate(`document.querySelectorAll('[role="tabpanel"]:not([hidden])').length`),1);
          assert.equal(await evaluate(`document.getElementById('panel-${name}').hidden`),false);
        }
        await key('ArrowRight');assert.equal(await evaluate(`document.activeElement.dataset.panel`),'suppliers','arrow key did not move tabs');
        assert.equal(await evaluate(`document.querySelector('[aria-selected="true"]').dataset.panel`),'suppliers');
        await key('End');assert.equal(await evaluate(`document.activeElement.dataset.panel`),'warranty');
        await tap('[data-step="1"]',mobile);assert.equal(await evaluate(`document.querySelector('[aria-selected="true"]').dataset.panel`),'trip','Next did not wrap');
        await tap('[data-step="-1"]',mobile);assert.equal(await evaluate(`document.querySelector('[aria-selected="true"]').dataset.panel`),'warranty','Previous did not wrap');
        assert.equal(await evaluate(`document.querySelector('[data-gallery]').classList.contains('is-playing')`),false,'manual interaction did not pause');
        if(mobile){
          await tap('[data-panel="trip"]',true);
          const point=await evaluate(`(()=>{const r=document.querySelector('.gallery-stage').getBoundingClientRect();return{x:r.x+r.width*.8,y:r.y+70,end:r.x+r.width*.2}})()`);
          await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x,y:point.y}]});
          await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.end,y:point.y}]});
          await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          await waitFor(`document.querySelector('[aria-selected="true"]').dataset.panel==='suppliers'`);
        }
        await tap('.gallery-play',mobile);
        await waitFor(`document.querySelector('[data-gallery]').classList.contains('is-playing')`);
        if(!mobile){
          const point=await evaluate(`(()=>{const r=document.querySelector('.gallery-stage').getBoundingClientRect();return{x:r.x+30,y:r.y+30}})()`);
          await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
          await waitFor(`!document.querySelector('[data-gallery]').classList.contains('is-playing')`);
          await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
          await waitFor(`document.querySelector('[data-gallery]').classList.contains('is-playing')`);
        }
        await evaluate(`window.scrollTo({top:0,behavior:'instant'})`);
        await waitFor(`!document.querySelector('[data-gallery]').classList.contains('is-playing')`);
        await evaluate(`document.querySelector('.gallery-stage').scrollIntoView({block:'center',behavior:'instant'})`);
        await waitFor(`document.querySelector('[data-gallery]').classList.contains('is-playing')`);
        const before=await evaluate(`document.querySelector('[aria-selected="true"]').dataset.panel`);
        // Finish a real CSS animation, exercising its event without a sleep.
        await evaluate(`document.querySelector('.gallery-progress span').getAnimations()[0].finish()`);
        await waitFor(`document.querySelector('[aria-selected="true"]').dataset.panel!==${JSON.stringify(before)}`);
        await tap('.gallery-play',mobile);
        assert.equal(await evaluate(`document.querySelector('[data-gallery]').classList.contains('is-playing')`),false,'Pause did not stop cycling');
        await tap('[data-panel="trip"]',mobile);
        if([390,1440].includes(width)){
          for(const name of examples){
            await tap(`[data-panel="${name}"]`,mobile);
            await evaluate(`document.querySelector('[data-gallery]').scrollIntoView({block:'start',behavior:'instant'});new Promise(requestAnimationFrame)`);
            const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile(join(artifacts,`${width}-gallery-${name}.png`),Buffer.from(shot.data,'base64'));
          }
          await evaluate(`document.getElementById('graph').scrollIntoView({block:'start',behavior:'instant'});new Promise(requestAnimationFrame)`);
          const graphShot=await call('Page.captureScreenshot',{format:'png'});await writeFile(join(artifacts,`${width}-graph-section.png`),Buffer.from(graphShot.data,'base64'));
        }
        if(mobile){
          await tap('.menu-toggle',true);assert.equal(await evaluate(`document.querySelector('.menu-toggle').getAttribute('aria-expanded')`),'true');
          await key('Escape');assert.equal(await evaluate(`document.activeElement.classList.contains('menu-toggle')`),true);
          await tap('.menu-toggle',true);await tap('#site-nav a[href="/#product"]',true);
          assert.equal(await evaluate(`document.querySelector('.menu-toggle').getAttribute('aria-expanded')`),'false','menu remains open after selection');
        }
      }
      if(path==='/addons/'){
        assert.equal(await evaluate(`document.querySelectorAll('.catalog-entry').length`),10);
        assert.equal(await evaluate(`document.querySelector('.catalog-note').textContent.includes('21 November 2026')`),true,'catalog date hidden');
        assert.equal(await evaluate(`!!document.querySelector('a[href="/addons/index.json.sig"]')`),true);
      }
      if(path==='/architecture/'){
        assert.equal(await evaluate(`document.querySelectorAll('.brain-layers tbody tr').length`),5,'brain model layers missing');
        assert.equal(await evaluate(`document.querySelector('#cortex .design-status').textContent`),'Agreed design · implementation in progress','unshipped brain presented as live');
        if([390,1440].includes(width)){
          await evaluate(`document.getElementById('cortex').scrollIntoView({block:'start',behavior:'instant'});new Promise(requestAnimationFrame)`);
          const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile(join(artifacts,`${width}-cortex.png`),Buffer.from(shot.data,'base64'));
        }
      }
      if([390,1440].includes(width)){
        await evaluate(`window.scrollTo({top:0,behavior:'instant'});new Promise(requestAnimationFrame)`);
        const name=path==='/'?'home':path.split('/')[1];
        const height=await evaluate('document.documentElement.scrollHeight');
        const full=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
        await writeFile(join(artifacts,`${width}-${name}-full.png`),Buffer.from(full.data,'base64'));
        const top=await call('Page.captureScreenshot',{format:'png'});await writeFile(join(artifacts,`${width}-${name}-top.png`),Buffer.from(top.data,'base64'));
      }
    }
  }
  await call('Emulation.setScriptExecutionDisabled',{value:true});
  for(const path of ['/','/architecture/','/addons/','/privacy/','/terms/']){
    await navigate(path);
    assert.equal(await evaluate(`document.querySelector('h1').textContent.trim().length>0`),true,'not readable without JS');
    assert.equal(await evaluate(`getComputedStyle(document.getElementById('site-nav')).display!=='none'`),true,'navigation hidden without JS');
    if(path==='/')assert.equal(await evaluate(`getComputedStyle(document.getElementById('panel-warranty')).display!=='none'`),true,'card examples hidden without JS');
  }
  await call('Emulation.setScriptExecutionDisabled',{value:false});
  await navigate('/');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.equal(await evaluate(`getComputedStyle(document.documentElement).scrollBehavior`),'auto');
  await waitFor(`document.querySelector('.gallery-play').hidden && !document.querySelector('[data-gallery]').classList.contains('is-playing')`);
  assert.deepEqual(errors,[],'browser exceptions');assert.deepEqual(failedRequests,[],'failed assets');
  assert.deepEqual(requests.filter(url=>/^https?:/.test(url)&&new URL(url).origin!==base),[],'external resource request');
  console.log('Chrome passed: all 5 pages at 6 widths; actual UI assets; gallery tabs, keyboard, swipe, automatic progression and pause; menu, contrast, reduced motion, no-JS cards/navigation and no remote resources.');
  console.log('Screenshots: '+artifacts);
} finally {
  if (browser) {
    const safety = setTimeout(() => { try { process.kill(-browser.pid, 'SIGKILL'); } catch {} }, 5000);
    try { if (command && socket?.readyState === WebSocket.OPEN) await command('Browser.close'); else browser.kill('SIGTERM'); } catch { browser.kill('SIGTERM'); }
    await closed;
    clearTimeout(safety);
  }
  socket?.close();
  await new Promise(resolve => server.close(resolve));
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
