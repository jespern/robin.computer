// Render the public HTML only. The signed index and signature are untouched.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const index=JSON.parse(await readFile(resolve(root,'addons/index.json'),'utf8'));
const chrome=JSON.parse(await readFile(resolve(root,'scripts/site-chrome.json'),'utf8'));
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(index.format!==1||!Array.isArray(index.addons))throw Error('Unsupported signed catalog format');
const date=new Date(index.generated).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const field=(name,value)=>value?`<div><dt>${escape(name)}</dt><dd>${value}</dd></div>`:'';
const entries=index.addons.map(entry=>{
 const tools=entry.tools??[],hosts=(entry.egress??[]).map(h=>`<code>${escape(h)}</code>`).join(', ');
 const limits=(entry.limits??[]).map(l=>`${escape(l.description)}: ${Number(l.default).toLocaleString('en-GB')}`).join('; ');
 const resources=entry.resources?Object.entries(entry.resources).map(([k,v])=>`${escape(k.replaceAll('_',' '))}: ${escape(v)}`).join(' · '):'';
 return `<li class="catalog-entry" id="${escape(entry.name)}"><div><h2>${escape(entry.title)}</h2><p class="publisher">${entry.builtin?'Built in':'Installable'} · ${escape(entry.publisher)}</p></div><div><p>${escape(entry.summary)}</p><dl>${field('Can reach',hosts||escape(entry.reach)||'No external service declared')}${field('Keys',escape((entry.secrets??[]).join(', ')))}${field('Facts',escape((entry.facts??[]).join(', ')))}${field('Limits',limits)}${field('Resources',resources)}</dl>${tools.length?`<details><summary>${tools.length} tools in this snapshot</summary><ul>${tools.map(t=>`<li><code>${escape(t.name)}</code> — ${escape(t.description)}</li>`).join('')}</ul></details>`:''}<p class="catalog-use">${entry.always_on?'Always on in Robin.':'Configure in Robin’s Add-ons settings.'}</p></div></li>`;
}).join('\n');
const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#f8fafc"><meta name="description" content="The signed Robin add-on catalog: capabilities, network access, required keys and resource limits."><title>Add-ons — Robin</title><link rel="icon" href="/assets/robin-app.png" type="image/png"><link rel="stylesheet" href="/assets/site.css?v=20261202-2"><script src="/assets/site.js?v=20261202-2" defer></script></head><body>${chrome.header}<main id="main"><section class="wrap section"><div class="catalog-head"><p class="eyebrow">Published catalog</p><h1>Add-ons<br>and their reach.</h1><p class="lead">Each add-on declares its tools, required keys, network access and limits. Built-in capabilities are configured in the app; installable packs are reviewed before installation.</p><p class="catalog-note">Signed catalog snapshot: ${escape(date)}. This release artifact is separate from the current product overview. Newer built-in capabilities may not appear in this snapshot; see <a href="/#sources">connections</a> and <a href="/#status">project status</a>. Updating this page’s design does not change the signed install data.</p></div><ul class="catalog-list">${entries}</ul><p class="status-note">Published data: <a href="/addons/index.json">index.json</a> and its <a href="/addons/index.json.sig">signature</a>. Being listed is not an endorsement. Review each add-on’s access before installing it.</p></section></main>${chrome.footer}</body></html>\n`;
const target=resolve(root,'addons/index.html');
if(process.argv.includes('--check')){if(await readFile(target,'utf8')!==html)throw Error('Catalog HTML changed; run node scripts/catalog-page.mjs');}
else await writeFile(target,html);
