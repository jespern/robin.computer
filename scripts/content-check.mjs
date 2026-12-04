// Bounded static checks for the public site, not the private Robin runtime.
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createPublicKey,verify,createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
// These files authenticate/install/link, and a design refresh must preserve them.
for(const path of ['CNAME','.nojekyll','oauth/fastmail.json','link/fastmail/index.html','addons/index.json','addons/index.json.sig','assets/providers/sources.json']){
 const baseline=execFileSync('git',['show',`d74688f:${path}`],{cwd:root});
 assert.deepEqual(await readFile(resolve(root,path)),baseline,`protected file changed: ${path}`);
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
assert.match(home,/Mail actions are previews and dry runs/);
assert.match(home,/Semantic search is switched off/);
assert.match(home,/Live flight monitoring is parked/);
assert.match(home,/Purchases are not built/);
assert.match(home,/voice recognition are being evaluated/);
assert.match(home,/results do not drive decisions/);
assert.match(architecture,/fresh context and no tools/);
assert.match(architecture,/Postgres 19/);
assert.match(architecture,/Cortex: commit to memory/);
assert.match(architecture,/Agreed design · implementation in progress/);
assert.match(architecture,/Mail triage and loop settlement remain on their policy-only paths/);
assert.match(architecture,/Each nap or dream makes one commit/);
assert.match(home,/id="graph"/);
assert.match(home,/You’re at the centre/);
assert.match(home,/Workflow preview in the actual Robin interface/);
assert.match(home,/Flight monitoring and automatic web checks are planned/);
const provenance=JSON.parse(await readFile(resolve(root,'assets/screens/provenance.json'),'utf8'));
assert.equal(provenance.commit,'4dd85346');
assert.equal(provenance.externalRequests,0);
for(const [path,meta] of Object.entries(provenance.images)){
 const image=await readFile(resolve(root,'assets/screens',path));
 assert.equal(createHash('sha256').update(image).digest('hex'),meta.sha256,'capture changed without review: '+path);
 assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],meta.pixels,'wrong capture dimensions: '+path);
}
assert.doesNotMatch(home,/class="app-composer"|Product illustration/,'approximate app UI survived');
assert.equal((home.match(/class="gallery-panel"/g)||[]).length,8);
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
