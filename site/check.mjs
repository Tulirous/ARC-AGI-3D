import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
const release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
assert.equal(catalog.length,12);assert.equal(new Set(catalog.map(s=>s.id)).size,12);
for(let i=0;i<12;i++){assert.equal(catalog[i].id,`RF${String(i+1).padStart(2,'0')}`);for(const field of ['en','zh','summary_en','summary_zh','event_en','event_zh'])assert.ok(catalog[i][field]);}
assert.equal(release.schema,'arc-public-site-v1');
for(const field of ['repository','runtime','paper','submission','demo_video']){if(release[field]!==null){assert.equal(typeof release[field],'string');assert.ok(['http:','https:'].includes(new URL(release[field]).protocol));}}
for(const file of ['index.html','guide.html']){const source=fs.readFileSync(path.join(root,file),'utf8');for(const match of source.matchAll(/(?:href|src)="([^"]+)"/g)){const url=match[1];if(/^(https?:|#|mailto:)/.test(url))continue;const local=url.split(/[?#]/)[0];assert.ok(fs.existsSync(path.join(root,local)),`${file}: missing ${local}`);}}
for(const [track,entries]of Object.entries(release.leaderboards)){assert.ok(['g1','mini2'].includes(track));for(const item of entries){assert.equal(item.verified,true);assert.ok(item.model&&item.protocol&&item.report);assert.equal(typeof item.score,'number');assert.ok(Number.isFinite(item.score));}}
if(process.argv.includes('--release')){assert.equal(release.status,'published','Full release acceptance must precede public deployment');for(const field of ['repository','runtime','paper','submission','citation'])assert.ok(release[field],`Missing confirmed ${field}`);for(const track of ['g1','mini2']){assert.equal(release.tracks[track].status,'published');assert.ok(release.tracks[track].version);}}
console.log(`Site checks passed: ${catalog.length*4} task configurations, two tracks, valid local resources${process.argv.includes('--release')?', published metadata':''}.`);
