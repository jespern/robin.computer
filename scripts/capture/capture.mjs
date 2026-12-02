// Actual Robin SPA, synthetic throwaway store only. Refuses any other server.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';

const [base, chrome] = process.argv.slice(2);
assert.equal(new URL(base).hostname, '127.0.0.1');
const response = await fetch(base + '/connection');
assert.equal(response.headers.get('X-Robin-Test-Fixture'), 'synthetic');
const out = resolve(process.env.ROBIN_SITE_CAPTURE_OUT || '/tmp/robin-actual-ui');
const profile = await mkdtemp(join(tmpdir(), 'robin-site-capture-'));
await mkdir(out, { recursive: true });
let browser, closed, socket, command;
try {
 browser = spawn(chrome, ['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-extensions','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'], {detached:true,stdio:['ignore','ignore','pipe']});
 closed = new Promise(resolve=>browser.once('close',resolve));
 const endpoint = await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Chrome startup deadline')),15000);
  const lines=createInterface({input:browser.stderr});
  lines.on('line',line=>{const m=/DevTools listening on (ws:\/\/\S+)/.exec(line);if(m){clearTimeout(timer);resolve(m[1]);}});
  browser.once('error',e=>{clearTimeout(timer);reject(e);});
 });
 socket = new WebSocket(endpoint);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
 let next=0; const pending=new Map(), requests=[], errors=[];
 socket.addEventListener('message',event=>{
  const v=JSON.parse(event.data);
  if(v.id){const p=pending.get(v.id);if(p){clearTimeout(p.timer);pending.delete(v.id);v.error?p.reject(Error(v.error.message)):p.resolve(v.result);}}
  if(v.method==='Network.requestWillBeSent')requests.push(v.params.request.url);
  if(v.method==='Runtime.exceptionThrown')errors.push(v.params.exceptionDetails.text);
 });
 command=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++next;const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP deadline: '+method));},15000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});
 const {targetId}=await command('Target.createTarget',{url:'about:blank'});
 const {sessionId}=await command('Target.attachToTarget',{targetId,flatten:true});
 const call=(method,params={})=>command(method,params,sessionId);
 const evaluate=async(expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const wait=expression=>evaluate(`new Promise((resolve,reject)=>{const check=()=>{if((${expression})){cleanup();resolve(true)}};const ob=new MutationObserver(check);const timer=setTimeout(()=>{cleanup();reject(Error('fixture condition deadline'))},12000);function cleanup(){clearTimeout(timer);ob.disconnect()}ob.observe(document,{subtree:true,childList:true,attributes:true,characterData:true});check()})`);
 const frame=()=>evaluate('new Promise(requestAnimationFrame).then(()=>new Promise(requestAnimationFrame))');
 const shot=async(name,clip)=>{await frame();const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,...(clip?{clip}:{})});await writeFile(join(out,name+'.png'),Buffer.from(r.data,'base64'));};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('robin.theme','dark')`});
 async function open(width,height,mobile,count){
  await call('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});
  await call('Page.navigate',{url:base+'/?view=chat'});
  await wait(`document.querySelectorAll('.transcript .source-card').length===${count} && document.querySelector('.composer textarea') && document.body.innerText.includes('Renew your passport before your Australia trip')`);
  if(count===5)await wait(`document.body.innerText.includes('Waiting for your approval') && document.body.innerText.includes('Not saved yet') && document.body.innerText.includes('View schedule')`);
  await wait(`document.querySelector('.connection')?.title==='Connected'`);
  await evaluate(`document.fonts.ready.then(()=>true)`);
  const text=await evaluate('document.body.innerText');
  assert.ok(!/jesper|victory|@[a-z\d-]+\.(?:com|net|org)\b|[0-9A-HJKMNP-TV-Z]{26}/i.test(text),'non-placeholder personal detail or internal id');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  await evaluate(`document.activeElement?.blur()`);
  if(count===5)await evaluate(`document.querySelector('.steps')?.setAttribute('open','')`);
 }
 const dimensions=[];
 for(const [name,width,mobile] of [['desktop',1440,false],['phone',393,true]]){
  let height=900;
  await open(width,height,mobile,1);
  assert.equal(await evaluate(`document.querySelectorAll('.user-message').length`),0,'proactive preview must not be preceded by an owner question');
  assert.equal(await evaluate(`document.querySelectorAll('.steps').length`),0,'proactive preview should not show tool traces');
  height=await evaluate(`(()=>{const card=document.querySelector('.notice-card').getBoundingClientRect(),t=document.querySelector('.transcript').getBoundingClientRect();return Math.ceil(innerHeight-t.height+card.height+56)})()`);
  await call('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});await frame();
  await evaluate(`document.querySelector('.notice-card').scrollIntoView({block:'start',behavior:'instant'})`);await frame();
  await evaluate(`(()=>{const q=document.querySelector('.notice-card').getBoundingClientRect(),h=document.querySelector('.topbar').getBoundingClientRect();document.querySelector('.transcript').scrollBy({top:q.top-h.bottom-24,behavior:'instant'})})()`);
  await shot('chat-'+name);
  dimensions.push({name,width,height});
  const top=await evaluate(`document.querySelector('.notice-card').getBoundingClientRect().top`);
  assert.ok(top>=50 && top<150,'hero framing missed the finding');
  if(!mobile){
   await evaluate(`[...document.querySelectorAll('.nav-dropdown>button')].find(e=>e.textContent.includes('Sources'))?.click()`);
   await wait(`!!document.querySelector('.nav-dropdown-list:not([hidden])')`);
   await shot('menu-'+name);
  }
 }
 // Real GraphService traversal over the synthetic stored records.
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('alex.graph.connections',${JSON.stringify(JSON.stringify(['people','work','matters','events','orders','messages']))});localStorage.setItem('alex.graph.depth','2');localStorage.setItem('alex.graph.sheet','line');`});
 for(const [name,width,height,mobile] of [['desktop',1440,900,false],['phone',393,852,true]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});
  await call('Page.navigate',{url:base+'/?view=graph'});
  await wait(`document.querySelectorAll('.graph-label').length>=8 && document.querySelector('.graph-label.focus')?.textContent.includes('You') && parseFloat(getComputedStyle(document.querySelector('.graph-label.focus')).opacity)>.9`);
  assert.ok(!/jesper|victory|[0-9A-HJKMNP-TV-Z]{26}/i.test(await evaluate('document.body.innerText')),'private identity or internal id in graph');
  await frame();await shot('graph-'+name);
 }
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 assert.equal((await fetch(base+'/fixture/gallery',{method:'POST'})).status,204);
 for(const [name,width,height,mobile] of [['detail',760,1000,false],['phone',393,1100,true]]){
  await open(width,height,mobile,5);
  const cards=['travel','weather','reminder','memory','call'];
  for(let i=0;i<cards.length;i++){
   await evaluate(`document.querySelectorAll('.transcript .source-card')[${i}].scrollIntoView({block:'center',behavior:'instant'})`);await frame();
   const clip=await evaluate(`(()=>{const r=document.querySelectorAll('.transcript .source-card')[${i}].getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,scale:1}})()`);
   assert.ok(clip.width>200 && clip.height>50 && clip.y>=0 && clip.y+clip.height<=height,'card outside viewport');
   // Screenshot and geometry refer to the unchanged layout viewport.
   const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,clip});
   await writeFile(join(out,'card-'+cards[i]+'-'+name+'.png'),Buffer.from(r.data,'base64'));
  }
 }
 assert.deepEqual(errors,[]);
 assert.equal(requests.some(url=>/^https?:/.test(url)&&new URL(url).origin!==base),false,'app requested a remote resource');
 await writeFile(join(out,'provenance.json'),JSON.stringify({source:'Robin SPA',commit:'4dd85346',data:'fresh throwaway Postgres, synthetic only',styles:'unmodified production app CSS',views:dimensions,graph:'actual GraphService response, real store traversal with You at centre',cards:['proactive travel finding','weather','reminder','memory proposal','call proposal'],externalRequests:0},null,2)+'\n');
 console.log('Actual UI captured: desktop/phone navigation, composer and five real card components; synthetic DB only, no remote page requests.');
}finally{
 if(command)await command('Browser.close').catch(()=>{});
 socket?.close();
 if(browser&&browser.exitCode===null){browser.kill('SIGTERM');await closed;}
 await rm(profile,{recursive:true,force:true});
}
