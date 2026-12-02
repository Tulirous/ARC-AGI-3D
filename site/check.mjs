import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
const release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
const paper=JSON.parse(fs.readFileSync(path.join(root,'paper-results.json'),'utf8'));
assert.equal(paper.schema,'arc-paper-results-v1');
assert.equal(paper.result_kind,'historical_paper_reported');
assert.equal(paper.official_rerun,false);
assert.equal(paper.rows.length,10);
assert.equal(new Set(paper.rows.map(r=>r.id)).size,10);
for(const row of paper.rows){
  for(const [key,total] of Object.entries({standard:48,abstract:48,independent:96,transfer_target_l3:24,overall:120})){
    const score=row[key];assert.equal(score.evaluated,total);
    assert.ok(Number.isInteger(score.completed)&&score.completed>=0&&score.completed<=total);
    if(score.percent_reported!==undefined)assert.ok(Math.abs(Number(score.percent_reported)-100*score.completed/total)<=0.051,`${row.id}: inconsistent ${key} percentage`);
  }
  assert.equal(row.standard.completed+row.abstract.completed,row.independent.completed);
  assert.equal(row.independent.completed+row.transfer_target_l3.completed,row.overall.completed);
}
assert.equal(paper.human_reference.evaluated,960);
assert.equal(paper.human_reference.participants,20);
for(let i=1;i<=12;i++)assert.ok(fs.existsSync(path.join(root,`assets/paper/rf${String(i).padStart(2,'0')}-cutaway.png`)));
assert.equal(catalog.length,12);assert.equal(new Set(catalog.map(s=>s.id)).size,12);
for(let i=0;i<12;i++){assert.equal(catalog[i].id,`RF${String(i+1).padStart(2,'0')}`);for(const field of ['en','zh','summary_en','summary_zh','event_en','event_zh'])assert.ok(catalog[i][field]);}
assert.equal(release.schema,'arc-public-site-v1');
for(const field of ['repository','runtime','paper','submission','demo_video']){if(release[field]!==null){assert.equal(typeof release[field],'string');assert.ok(['http:','https:'].includes(new URL(release[field]).protocol));}}
for(const file of ['index.html','guide.html']){const source=fs.readFileSync(path.join(root,file),'utf8');for(const match of source.matchAll(/(?:href|src)="([^"]+)"/g)){const url=match[1];if(/^(https?:|#|mailto:)/.test(url))continue;const local=url.split(/[?#]/)[0];assert.ok(fs.existsSync(path.join(root,local)),`${file}: missing ${local}`);}}
for(const [track,entries]of Object.entries(release.leaderboards)){assert.ok(['g1','mini2'].includes(track));for(const item of entries){assert.equal(item.verified,true);assert.ok(item.model&&item.protocol&&item.report);assert.equal(typeof item.score,'number');assert.ok(Number.isFinite(item.score));}}
if(process.argv.includes('--release')){assert.equal(release.status,'published','Full release acceptance must precede public deployment');for(const field of ['repository','runtime','paper','submission','citation'])assert.ok(release[field],`Missing confirmed ${field}`);for(const track of ['g1','mini2']){assert.equal(release.tracks[track].status,'published');assert.ok(release.tracks[track].version);}}
console.log(`Site checks passed: ${catalog.length*4} task configurations, two tracks, valid local resources${process.argv.includes('--release')?', published metadata':''}.`);
