import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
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
for(const file of ['index.html','guide.html']){const source=fs.readFileSync(path.join(root,file),'utf8');for(const match of source.matchAll(/(?:href|src|poster)="([^"]+)"/g)){const url=match[1];if(/^(https?:|#|mailto:)/.test(url))continue;const local=url.split(/[?#]/)[0];assert.ok(fs.existsSync(path.join(root,local)),`${file}: missing ${local}`);}}

// Public motion media are finished renders only. Keep private replay inputs and
// detailed capture provenance outside this directory and outside the Git tree.
const motionRoot=path.join(root,'assets/motion');
const motionManifest=path.join(motionRoot,'manifest.json');
assert.ok(fs.existsSync(motionManifest),'Missing public motion manifest; all twelve scene clips must be ready before publishing the gallery');
const motion=JSON.parse(fs.readFileSync(motionManifest,'utf8'));
function exactKeys(value,keys,label){
  assert.ok(value&&typeof value==='object'&&!Array.isArray(value),`${label}: expected an object`);
  assert.deepEqual(Object.keys(value).sort(),[...keys].sort(),`${label}: unexpected or missing public metadata fields`);
}
exactKeys(motion,['schema','scope','all_12_complete','clips'],'motion manifest');
assert.equal(motion.schema,'arc-motion-gallery-v1');
assert.equal(motion.all_12_complete,true,'The twelve-scene motion gallery is incomplete');
assert.ok(typeof motion.scope==='string'&&motion.scope.length>0);
assert.ok(Array.isArray(motion.clips));assert.equal(motion.clips.length,12);
assert.deepEqual(motion.clips.map(c=>c.scene).sort(),catalog.map(c=>c.id).sort(),'Motion clips must cover RF01–RF12 exactly once');
const permittedMotionFiles=new Set(['manifest.json']);
for(const clip of motion.clips){
  exactKeys(clip,['scene','robot','duration_seconds','fps','speed','actual_planar_displacement_m','movie','poster'],clip.scene);
  assert.equal(clip.robot,'alohamini2');
  assert.equal(clip.duration_seconds,10,`${clip.scene}: the page describes ten-second clips`);
  assert.equal(clip.fps,25,`${clip.scene}: expected the recorded 25 Hz presentation`);
  assert.equal(clip.speed,1,`${clip.scene}: the page describes 1× simulation speed`);
  assert.ok(Number.isFinite(clip.actual_planar_displacement_m)&&clip.actual_planar_displacement_m>0,`${clip.scene}: movement evidence is missing`);
  for(const [kind,extension] of [['movie','mp4'],['poster','jpg']]){
    const metadata=clip[kind];exactKeys(metadata,['file','sha256','bytes'],`${clip.scene} ${kind}`);
    const expected=`${clip.scene.toLowerCase()}-mini2-motion.${extension}`;
    assert.equal(metadata.file,expected);
    assert.match(metadata.sha256,/^[0-9a-f]{64}$/);
    assert.ok(Number.isSafeInteger(metadata.bytes)&&metadata.bytes>0);
    const file=path.join(motionRoot,expected);
    assert.ok(fs.existsSync(file),`Missing motion asset: ${expected}`);
    assert.ok(fs.lstatSync(file).isFile(),`Motion assets must be regular files: ${expected}`);
    const bytes=fs.readFileSync(file);
    assert.equal(bytes.length,metadata.bytes,`${expected}: byte count differs from manifest`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),metadata.sha256,`${expected}: SHA-256 differs from manifest`);
    if(kind==='movie')assert.equal(bytes.subarray(4,8).toString('ascii'),'ftyp',`${expected}: missing MP4 header`);
    else assert.ok(bytes.length>3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff,`${expected}: missing JPEG header`);
    permittedMotionFiles.add(expected);
  }
}
assert.deepEqual(fs.readdirSync(motionRoot).sort(),[...permittedMotionFiles].sort(),'Only the twelve MP4/JPEG pairs and public manifest belong in assets/motion; exclude private traces and provenance');
for(const [track,entries]of Object.entries(release.leaderboards)){assert.ok(['g1','mini2'].includes(track));for(const item of entries){assert.equal(item.verified,true);assert.ok(item.model&&item.protocol&&item.report);assert.equal(typeof item.score,'number');assert.ok(Number.isFinite(item.score));}}
if(process.argv.includes('--release')){assert.equal(release.status,'published','Full release acceptance must precede public deployment');for(const field of ['repository','runtime','paper','submission','citation'])assert.ok(release[field],`Missing confirmed ${field}`);for(const track of ['g1','mini2']){assert.equal(release.tracks[track].status,'published');assert.ok(release.tracks[track].version);}}
console.log(`Site checks passed: ${catalog.length*4} task configurations, two tracks, ${motion.clips.length} motion clips with verified media hashes, valid local resources${process.argv.includes('--release')?', published metadata':''}.`);
