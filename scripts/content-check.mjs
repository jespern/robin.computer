// Bounded static checks for the public site, not the private Robin runtime.
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createPublicKey,verify,createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
// These files authenticate/install/link, and a design refresh must preserve them.
for(const path of ['CNAME','.nojekyll','oauth/fastmail.json','link/fastmail/index.html','addons/index.json','addons/index.json.sig']){
 const baseline=execFileSync('git',['show',`d74688f:${path}`],{cwd:root});
 assert.deepEqual(await readFile(resolve(root,path)),baseline,`protected file changed: ${path}`);
}
// Provider sources may grow, but recorded marks keep their source and bytes.
const baselineSources=JSON.parse(execFileSync('git',['show','d74688f:assets/providers/sources.json'],{cwd:root}));
const sources=JSON.parse(await readFile(resolve(root,'assets/providers/sources.json'),'utf8'));
for(const [name,entry] of Object.entries(baselineSources))assert.deepEqual(sources[name],entry,'provider source changed: '+name);
for(const [name,entry] of Object.entries(sources)){
 const bytes=await readFile(resolve(root,'assets/providers',name));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,'provider mark changed: '+name);
 if(name.endsWith('.svg'))assert.doesNotMatch(bytes.toString('utf8'),/<script|href=|xlink:|<foreignObject/i,'active content in '+name);
}
const raw=await readFile(resolve(root,'addons/index.json'));
const signature=Buffer.from((await readFile(resolve(root,'addons/index.json.sig'),'utf8')).trim(),'base64');
// Robin's existing public verification key; never read a private signing key.
const publicKey=createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),Buffer.from('50c34b60aee7681357de16e44cab3252188580b414e757c56c5bbc5c955caf56','hex')]),format:'der',type:'spki'});
assert.equal(verify(null,raw,publicKey,signature),true,'existing catalog signature invalid');
const home=await readFile(resolve(root,'index.html'),'utf8');
const architecture=await readFile(resolve(root,'architecture/index.html'),'utf8');
const privacy=await readFile(resolve(root,'privacy/index.html'),'utf8');
const terms=await readFile(resolve(root,'terms/index.html'),'utf8');
// Home claims checked against the product on 4 December 2026 (docs/content-review.md).
// The repository links stay; the owner opens the repository on 4 December 2026.
assert.match(home,/href="https:\/\/github\.com\/jespern\/robin"/);
assert.match(home,/Robin is open source on GitHub/);
assert.match(home,/macOS today and Linux next/);
assert.match(home,/First up: adding confirmed events to your calendar/);
assert.match(home,/Shall I call to move us/);
assert.doesNotMatch(home,/confidential VM|I called the|Flight tracker|hard-deleted|only on sites you approve|Read-only access to your accounts/,'unsupported claim on home');
assert.match(architecture,/fresh context and no tools/);
assert.match(architecture,/Postgres 19/);
assert.match(architecture,/Cortex: commit to memory/);
assert.match(architecture,/Live · Brain v2/);
assert.doesNotMatch(architecture,/pgvector|semantic search is currently off/);
assert.match(architecture,/Mail triage and loop settlement remain on their policy-only paths/);
assert.match(architecture,/Each nap or dream makes one commit/);
for(const id of ['loops','brain','graph','integrations','tools','security','trust','access'])assert.match(home,new RegExp(`id="${id}"`),'missing section '+id);
const provenance=JSON.parse(await readFile(resolve(root,'assets/screens/provenance.json'),'utf8'));
assert.deepEqual(Object.keys(provenance.images),['graph-cartoon.png'],'unreviewed image in assets/screens');
for(const [path,meta] of Object.entries(provenance.images)){
 const image=await readFile(resolve(root,'assets/screens',path));
 assert.equal(createHash('sha256').update(image).digest('hex'),meta.sha256,'capture changed without review: '+path);
 assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],meta.pixels,'wrong capture dimensions: '+path);
}
// The hero's chat view is drawn by design and labelled as an image.
assert.match(home,/class="mock" role="img" aria-label="Robin's chat view/);
for(const [path,html] of [['index.html',home],['architecture/index.html',architecture],['addons/index.html',await readFile(resolve(root,'addons/index.html'),'utf8')],['privacy/index.html',privacy],['terms/index.html',terms]]){
 assert.match(html,/href="\/privacy\/"/,'privacy footer link missing: '+path);
 assert.match(html,/href="\/terms\/"/,'terms footer link missing: '+path);
 assert.doesNotMatch(html,/robin\.noehr|rails\.|victory|incus|172\.16\.|localhost/,'private deployment detail in '+path);
 assert.doesNotMatch(html,/<(?:script|link)[^>]+(?:src|href)=["']https?:/,'external runtime asset in '+path);
 assert.doesNotMatch(html,/(?:revolutioniz|unleash|seamlessly|game.chang|unlock your|supercharge)/i,'generic filler in '+path);
}
console.log('Content checks passed: feature boundaries, no private deployment details, protected infrastructure and valid unchanged catalog signature.');

for(const html of [privacy,terms]){
 assert.match(html,/Jesper Nøhr/);
 assert.match(html,/mailto:jesper@noehr.org/);
 assert.match(html,/Effective 4 December 2026/);
 assert.doesNotMatch(html,/TODO|\[insert|placeholder/i);
}
assert.match(privacy,/Limited Use requirements/);
assert.match(privacy,/Disconnecting does not automatically delete/);
assert.match(privacy,/general-purpose AI or machine-learning models/);
assert.match(privacy,/myaccount.google.com\/connections/);
