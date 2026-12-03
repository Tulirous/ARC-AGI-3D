import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {validPaperResults,validPaperAnalysis} from './paper-charts.js';
const root=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
const release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
const paper=JSON.parse(fs.readFileSync(path.join(root,'paper-results.json'),'utf8'));
const analysis=JSON.parse(fs.readFileSync(path.join(root,'paper-analysis.json'),'utf8'));
assert.equal(validPaperResults(paper),true,'Paper counts, reported percentages and protocol must agree');
assert.equal(validPaperAnalysis(analysis,paper),true,'Difficulty and transfer results must agree with the main paper table');
assert.deepEqual(paper.human_reference,{participants:20,completed:846,evaluated:960,percent_reported:'88.13'});
const provenance=JSON.parse(fs.readFileSync(path.join(root,'assets/paper-provenance.json'),'utf8'));
assert.match(paper.source.sha256,/^[0-9a-f]{64}$/);
assert.equal(paper.source.sha256,provenance.source_sha256,'Figures and results must use the same manuscript');
assert.equal(analysis.source.file,paper.source.file);
assert.deepEqual(paper.source.tables,[2,5,6]);assert.deepEqual(analysis.source.tables,[2,5]);
assert.equal(analysis.protocol.comparisons,'descriptive');
assert.equal(analysis.difficulty.evaluated_per_level,24);
assert.equal(analysis.transfer.evaluated_per_condition,24);
assert.deepEqual(analysis.transfer.display_ids,['astra-h0','codex-astra','vista-astra','continual-astra']);
for(const id of analysis.transfer.display_ids)assert.equal(paper.rows.find(row=>row.id===id).backbone,'GPT-6 Astra');
for(const row of analysis.transfer.rows){
  assert.ok(Number.isFinite(row.delta_pp));
  assert.ok(Math.abs(row.delta_pp-100*(row.after_l2_l3-row.independent_l3)/24)<1e-10,`${row.id}: transfer difference must use exact counts`);
}
// Network JSON can be malformed even when the static dataset is valid. Keep
// these focused rejection checks tied to wrong denominators and broken rows.
function rejects(base,mutate,validate,label){
  const value=structuredClone(base);mutate(value);let accepted;
  assert.doesNotThrow(()=>{accepted=validate(value);},`${label}: malformed data must not throw`);
  assert.equal(accepted,false,`${label}: malformed data must be rejected`);
}
rejects(paper,data=>{data.rows[0].independent.percent_reported='NaN';},validPaperResults,'Non-numeric model percentage');
rejects(paper,data=>{data.human_reference.percent_reported='88.1';},validPaperResults,'Incorrect human percentage precision');
rejects(paper,data=>{data.rows[0].overall.evaluated=96;},validPaperResults,'Mixed independent/overall denominator');
const validateAnalysis=value=>validPaperAnalysis(value,paper);
rejects(analysis,data=>{data.difficulty.rows[0]=null;},validateAnalysis,'Null analysis row');
rejects(analysis,data=>{data.difficulty.rows[0].completed='8630';},validateAnalysis,'String difficulty counts');
rejects(analysis,data=>{data.transfer.rows[0].after_l2_l3+=1;},validateAnalysis,'Mismatched transfer counts');
for(let i=1;i<=12;i++)assert.ok(fs.existsSync(path.join(root,`assets/paper/rf${String(i).padStart(2,'0')}-cutaway.png`)));
assert.equal(catalog.length,12);assert.equal(new Set(catalog.map(s=>s.id)).size,12);
for(let i=0;i<12;i++){assert.equal(catalog[i].id,`RF${String(i+1).padStart(2,'0')}`);for(const field of ['en','zh','summary_en','summary_zh','event_en','event_zh'])assert.ok(catalog[i][field]);}
assert.equal(release.schema,'arc-public-site-v1');
for(const field of ['repository','runtime','paper','submission','demo_video']){if(release[field]!==null){assert.equal(typeof release[field],'string');assert.ok(['http:','https:'].includes(new URL(release[field]).protocol));}}
const pages=new Map(['index.html','guide.html'].map(file=>[file,fs.readFileSync(path.join(root,file),'utf8')]));
const pageIds=new Map();
for(const [file,source] of pages){
  const ids=[...source.matchAll(/\sid\s*=\s*['"]([^'"]+)['"]/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length,`${file}: duplicate element IDs`);
  pageIds.set(file,new Set(ids));
}
for(const [file,source] of pages){
  for(const match of source.matchAll(/\s(href|src|poster)\s*=\s*['"]([^'"]+)['"]/g)){
    const url=new URL(match[2],`https://arc.invalid/${file}`);
    if(url.origin!=='https://arc.invalid')continue;
    const local=decodeURIComponent(url.pathname.slice(1)),target=path.resolve(root,local);
    assert.ok(target.startsWith(root+path.sep),`${file}: local resource escapes site directory`);
    assert.ok(fs.existsSync(target),`${file}: missing ${local}`);
    if(match[1]==='href'&&url.hash&&pageIds.has(local))assert.ok(pageIds.get(local).has(decodeURIComponent(url.hash.slice(1))),`${file}: missing anchor ${local}${url.hash}`);
  }
}
const homepage=pages.get('index.html'),homeIds=pageIds.get('index.html');
for(const id of ['paper-highlights','completion-chart','completion-note','paper-findings','paper-results','benchmark','scene-explorer'])assert.ok(homeIds.has(id),`Missing results/viewer interface: ${id}`);
for(const id of ['task-search','task-grid','task-count','task-dialog','task-details'])assert.ok(!homeIds.has(id),`Removed task catalog node is still present: ${id}`);
assert.doesNotMatch(homepage,/\sdata-level\s*=/,'The old difficulty filter must not remain on the homepage');
const metrics=[...homepage.matchAll(/\sdata-result-metric\s*=\s*['"]([^'"]+)['"]/g)].map(match=>match[1]);
assert.deepEqual(metrics.sort(),['abstract','independent','overall','standard']);
// Follow local module imports as well as HTML resources, so a missing vendored
// viewer dependency cannot pass just because scene-viewer.js itself exists.
const checkedModules=new Set();
function checkModule(file){
  if(checkedModules.has(file))return;
  checkedModules.add(file);
  assert.ok(fs.existsSync(file),`Missing browser module: ${path.relative(root,file)}`);
  const syntax=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
  assert.equal(syntax.status,0,`Invalid browser module: ${syntax.stderr}`);
  const source=fs.readFileSync(file,'utf8');
  for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(['"])(\.{1,2}\/[^'"\n]+)\1/g)){
    const dependency=path.resolve(path.dirname(file),match[2]);
    assert.ok(dependency.startsWith(root+path.sep),'Browser module import escapes site directory');
    checkModule(dependency);
  }
}
for(const file of ['app.js','motion.js','scene-viewer.js'])checkModule(path.join(root,file));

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
function verifyMotionAsset(metadata,expected,kind){
  exactKeys(metadata,['file','sha256','bytes'],expected);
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
for(const clip of motion.clips){
  exactKeys(clip,['scene','robot','duration_seconds','fps','speed','actual_planar_displacement_m','movie','poster'],clip.scene);
  assert.equal(clip.robot,'alohamini2');
  assert.equal(clip.duration_seconds,10,`${clip.scene}: the page describes ten-second clips`);
  assert.equal(clip.fps,25,`${clip.scene}: expected the recorded 25 Hz presentation`);
  assert.equal(clip.speed,1,`${clip.scene}: the page describes 1× simulation speed`);
  assert.ok(Number.isFinite(clip.actual_planar_displacement_m)&&clip.actual_planar_displacement_m>0,`${clip.scene}: movement evidence is missing`);
  for(const [kind,extension] of [['movie','mp4'],['poster','jpg']]){
    verifyMotionAsset(clip[kind],`${clip.scene.toLowerCase()}-mini2-motion.${extension}`,kind);
  }
}
const gridManifest=path.join(motionRoot,'grid-manifest.json');
assert.ok(fs.existsSync(gridManifest),'Missing public composite motion manifest');
const grid=JSON.parse(fs.readFileSync(gridManifest,'utf8'));
exactKeys(grid,['schema','scope','width','height','duration_seconds','fps','speed','encoded_frames','audio','codec','pixel_format','layout','sources','movie','poster'],'motion grid manifest');
assert.equal(grid.schema,'arc-motion-grid-v1');
assert.ok(typeof grid.scope==='string'&&grid.scope.length>0);
for(const [field,value] of Object.entries({width:2560,height:1080,duration_seconds:10,fps:25,speed:1,encoded_frames:250,audio:false,codec:'H.264',pixel_format:'yuv420p'}))assert.equal(grid[field],value,`motion grid: unexpected ${field}`);
exactKeys(grid.layout,['rows','columns','order','cell_width','cell_height','labels'],'motion grid layout');
assert.deepEqual(grid.layout,{rows:3,columns:4,order:'row-major',cell_width:640,cell_height:360,labels:'scene-id'});
assert.ok(Array.isArray(grid.sources));assert.equal(grid.sources.length,12);
for(const [index,source] of grid.sources.entries()){
  exactKeys(source,['scene','row','column','file','sha256','bytes'],`motion grid source ${index}`);
  assert.equal(source.scene,catalog[index].id,'The composite must place RF01–RF12 in row-major order');
  assert.equal(source.row,Math.floor(index/4));assert.equal(source.column,index%4);
  const original=motion.clips.find(clip=>clip.scene===source.scene).movie;
  for(const field of ['file','sha256','bytes'])assert.equal(source[field],original[field],`${source.scene}: composite source differs from verified scene clip`);
}
verifyMotionAsset(grid.movie,'arc-12-scenes-grid.mp4','movie');
verifyMotionAsset(grid.poster,'arc-12-scenes-grid.jpg','poster');
permittedMotionFiles.add('grid-manifest.json');
assert.deepEqual(fs.readdirSync(motionRoot).sort(),[...permittedMotionFiles].sort(),'Only the twelve MP4/JPEG pairs, composite pair and two public manifests belong in assets/motion; exclude private traces and provenance');
// Share the publication boundary parser with the tracked-tree check. It checks
// the GLB JSON/BIN contents, not just the extension or manifest claims.
const previews=spawnSync('python3',[path.join(root,'../scripts/check_public_tree.py'),'--scene-previews-only'],{encoding:'utf8'});
assert.equal(previews.status,0,`Scene preview checks failed: ${previews.error?.message||previews.stderr||previews.stdout}`);
// A metadata-valid compressed buffer must also decode with the exact decoder
// shipped to visitors. This does not require a browser or a WebGL context.
let meshDecoder;
for(const scene of catalog){
  const file=path.join(root,'assets/scenes',`${scene.id.toLowerCase()}.glb`);
  const bytes=fs.readFileSync(file),jsonLength=bytes.readUInt32LE(12);
  const model=JSON.parse(bytes.subarray(20,20+jsonLength).toString('utf8'));
  const binStart=28+jsonLength;
  for(const view of model.bufferViews||[]){
    const compressed=view.extensions?.EXT_meshopt_compression;
    if(!compressed)continue;
    if(!meshDecoder){
      meshDecoder=(await import('./vendor/scene-three.js')).MeshoptDecoder;
      assert.ok(meshDecoder?.supported,'The bundled meshopt decoder is unavailable');
      await meshDecoder.ready;
    }
    const source=bytes.subarray(binStart+(compressed.byteOffset||0),binStart+(compressed.byteOffset||0)+compressed.byteLength);
    const target=new Uint8Array(view.byteLength);
    assert.doesNotThrow(()=>meshDecoder.decodeGltfBuffer(target,compressed.count,compressed.byteStride,source,compressed.mode,compressed.filter||'NONE'),`${scene.id}: compressed visual buffer cannot be decoded`);
  }
}
for(const [track,entries]of Object.entries(release.leaderboards)){assert.ok(['g1','mini2'].includes(track));for(const item of entries){assert.equal(item.verified,true);assert.ok(item.model&&item.protocol&&item.report);assert.equal(typeof item.score,'number');assert.ok(Number.isFinite(item.score));}}
if(process.argv.includes('--release')){assert.equal(release.status,'published','Full release acceptance must precede public deployment');for(const field of ['repository','runtime','paper','submission','citation'])assert.ok(release[field],`Missing confirmed ${field}`);for(const track of ['g1','mini2']){assert.equal(release.tracks[track].status,'published');assert.ok(release.tracks[track].version);}}
console.log(`Site checks passed: ${catalog.length*4} task configurations, two tracks, 12 visual scene previews, ${motion.clips.length} motion clips and a 3×4 composite with verified media hashes, valid local resources${process.argv.includes('--release')?', published metadata':''}.`);
