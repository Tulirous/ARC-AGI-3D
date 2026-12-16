import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {scenes as demoScenes,keys as demoKeys,instant,aim,movePlayer} from './demo-game.js';
import {readScene} from './demo-assets.js';
import {bindControls} from './demo-input.js';
import {loadModel,release as releaseModel} from './demo-view.js';
import {THREE as T} from './vendor/scene-three.js';
import {resolveRollout,durationLabel} from './rollouts.js';
import {sampleState} from './engine.js';
import {validPaperResults,validPaperAnalysis} from './paper-charts.js';
import {validPaperAppendix} from './appendix-charts.js';
const root=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
const replayFiles={
  "rf03.webp": "e77c4faefb1483ffe9fd6f53447e74c5fae0b253b1a28aa844a740877ba6985d",
  "rf03.mp4": "27ed53c3f56b79575938b9bd8d2baffa65686492300c5fc69ec5d0ad3e2333af",
  "rf03.json": "dfed4e106bc176b86d047fde7e09cf5a108efce7793c8468579ab7e2a9c737b1"
};
for(const [name,hash] of Object.entries(replayFiles)){
  const data=fs.readFileSync(path.join(root,'assets/engine',name));
  assert.ok(data.length<3*1024*1024);
  assert.equal(createHash('sha256').update(data).digest('hex'),hash,'Unexpected RF03 asset '+name);
}
const recording=JSON.parse(fs.readFileSync(path.join(root,'assets/engine/rf03.json')));
assert.equal(recording.engine,'MuJoCo 4.1.0');
assert.equal(recording.minVertexHeightMm.length,440);
assert.deepEqual(sampleState(recording,280),{seconds:28,commands:1400,physics:11200,height:275});
assert.deepEqual(sampleState(recording,440),{seconds:44,commands:2200,physics:17600,height:1});
assert.throws(()=>sampleState(recording,0));
const release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
const paper=JSON.parse(fs.readFileSync(path.join(root,'paper-results.json'),'utf8'));
const analysis=JSON.parse(fs.readFileSync(path.join(root,'paper-analysis.json'),'utf8'));
const appendix=JSON.parse(fs.readFileSync(path.join(root,'paper-appendix.json'),'utf8'));
assert.equal(validPaperResults(paper),true,'Paper counts, reported percentages and protocol must agree');
assert.equal(validPaperAnalysis(analysis,paper),true,'Difficulty and transfer results must agree with the main paper table');
assert.equal(validPaperAppendix(appendix,paper),true,'Appendix outcomes, resource use and timings must keep their original denominators and missing values');
assert.deepEqual(appendix.source.tables,[7,8,9]);
assert.deepEqual(appendix.source.physical_pages,[18,22]);
assert.deepEqual(paper.human_reference,{participants:20,completed:846,evaluated:960,percent_reported:'88.13'});
const provenance=JSON.parse(fs.readFileSync(path.join(root,'assets/paper-provenance.json'),'utf8'));
assert.match(paper.source.sha256,/^[0-9a-f]{64}$/);
assert.equal(paper.source.sha256,provenance.source_sha256,'Figures and results must use the same manuscript');
const teaser=provenance.assets.find(asset=>asset.file==='teaser.png');
assert.ok(teaser,'The paper teaser must have extraction provenance');
assert.equal(teaser.figure,1);assert.equal(teaser.page,1);
const teaserBytes=fs.readFileSync(path.join(root,'assets/paper',teaser.file));
assert.equal(teaserBytes.length,teaser.bytes);
assert.equal(createHash('sha256').update(teaserBytes).digest('hex'),teaser.sha256,'The displayed teaser differs from the extracted paper figure');
assert.equal(teaserBytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
assert.deepEqual([teaserBytes.readUInt32BE(16),teaserBytes.readUInt32BE(20)],teaser.size);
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
const validateAppendix=value=>validPaperAppendix(value,paper);
rejects(appendix,data=>{data.termination.rows[0].outcomes.energy_depleted+=1;},validateAppendix,'Outcomes exceed denominator');
rejects(appendix,data=>{data.efficiency.rows.find(row=>row.id==='codex-astra').tokens_per_call_k=0;},validateAppendix,'Missing CLI usage must not become zero');
rejects(appendix,data=>{data.efficiency.rows.find(row=>row.id==='qwen36-h0').tokens_per_success_m=0;},validateAppendix,'Zero successes have undefined amortized tokens');
rejects(appendix,data=>{data.runtime.evaluated_per_configuration=120;},validateAppendix,'Runtime uses independent trials');
rejects(appendix,data=>{data.runtime.rows[0].simulation_ms_per_env_step='34';},validateAppendix,'Timings must be finite numbers');
rejects(appendix,data=>{data.runtime.metrics[0].unit='ms';},validateAppendix,'Timing units cannot silently change scale');
rejects(appendix,data=>{data.efficiency.metrics[2].decimals=0;},validateAppendix,'Token precision must match the source table');
for(let i=1;i<=12;i++)assert.ok(fs.existsSync(path.join(root,`assets/paper/rf${String(i).padStart(2,'0')}-cutaway.png`)));
assert.equal(catalog.length,12);assert.equal(new Set(catalog.map(s=>s.id)).size,12);
for(let i=0;i<12;i++){assert.equal(catalog[i].id,`RF${String(i+1).padStart(2,'0')}`);for(const field of ['en','zh','summary_en','summary_zh','event_en','event_zh'])assert.ok(catalog[i][field]);}
assert.equal(release.schema,'arc-public-site-v1');
for(const field of ['repository','runtime','paper','submission','demo_video']){if(release[field]!==null){assert.equal(typeof release[field],'string');assert.ok(['http:','https:'].includes(new URL(release[field]).protocol));}}
const pages=new Map(['index.html','guide.html'].map(file=>[file,fs.readFileSync(path.join(root,file),'utf8')]));
assert.equal(pages.get('guide.html').split('arc-eval verify-suite runs/mini2-independent').length, 3,
  'Both languages must show the offline suite check');
function attributes(tag){
  return Object.fromEntries([...tag.matchAll(/\b([\w-]+)\s*=\s*(['"])(.*?)\2/g)].map(([,key,,value])=>[key.toLowerCase(),value.replaceAll('&amp;','&')]));
}
function localResource(reference,from){
  const url=new URL(reference,`https://arc.invalid/${path.relative(root,from)}`);
  assert.equal(url.origin,'https://arc.invalid',`${path.basename(from)}: browser resources must be self-hosted`);
  const file=path.resolve(root,decodeURIComponent(url.pathname.slice(1)));
  assert.ok(file.startsWith(root+path.sep),`${path.basename(from)}: resource escapes the site directory`);
  assert.ok(fs.existsSync(file)&&fs.lstatSync(file).isFile(),`${path.basename(from)}: missing regular resource ${reference}`);
  return file;
}
const pageIds=new Map();
for(const [file,source] of pages){
  const ids=[...source.matchAll(/\sid\s*=\s*['"]([^'"]+)['"]/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length,`${file}: duplicate element IDs`);
  pageIds.set(file,new Set(ids));
}
for(const [file,source] of pages){
  for(const match of source.matchAll(/\s(href|src|poster)\s*=\s*['"]([^'"]+)['"]/g)){
    const url=new URL(match[2],`https://arc.invalid/${file}`);
    if(match[1]!=='href')assert.notEqual(url.protocol,'http:',`${file}: HTTP content must open as a link, not an embedded resource`);
    if(url.origin!=='https://arc.invalid')continue;
    const local=decodeURIComponent(url.pathname.slice(1)),target=path.resolve(root,local);
    assert.ok(target.startsWith(root+path.sep),`${file}: local resource escapes site directory`);
    assert.ok(fs.existsSync(target),`${file}: missing ${local}`);
    if(match[1]==='href'&&url.hash&&pageIds.has(local))assert.ok(pageIds.get(local).has(decodeURIComponent(url.hash.slice(1))),`${file}: missing anchor ${local}${url.hash}`);
  }
}
const homepage=pages.get('index.html'),homeIds=pageIds.get('index.html');
for(const id of ['paper-highlights','completion-chart','completion-note','paper-findings','paper-results','paper-appendix','benchmark','scene-explorer','v2','engine-video','engine-time','engine-play','engine-height'])assert.ok(homeIds.has(id),`Missing results/viewer interface: ${id}`);
assert.ok(!homeIds.has('hero-motion-toggle'),'The requested decorative background has no pause button');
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
const checkedStyles=new Set(),moduleEntries=new Set();
function checkStylesheet(file){
  if(checkedStyles.has(file))return;
  checkedStyles.add(file);
  const source=fs.readFileSync(file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  const dependencies=[...source.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi)].map(match=>match[1]??match[2]??match[3]);
  dependencies.push(...[...source.matchAll(/@import\s+(['"])([^'"]+)\1/gi)].map(match=>match[2]));
  for(const reference of dependencies){
    if(reference.startsWith('data:')||reference.startsWith('#'))continue;
    const dependency=localResource(reference.trim(),file);
    if(path.extname(dependency)==='.css')checkStylesheet(dependency);
  }
}
for(const [file,source] of pages){
  const styles=[];
  for(const [tag] of source.matchAll(/<link\b[^>]*>/gi)){
    const attr=attributes(tag);
    if(!attr.rel?.split(/\s+/).includes('stylesheet'))continue;
    const style=localResource(attr.href,path.join(root,file));styles.push(path.basename(style));checkStylesheet(style);
  }
  for(const required of ['fonts.css','presentation.css'])assert.ok(styles.includes(required),`${file}: missing ${required}`);
  for(const [tag] of source.matchAll(/<script\b[^>]*>/gi)){
    const attr=attributes(tag);if(attr.type!=='module')continue;
    assert.ok(attr.src,`${file}: browser module entries must be separate local files`);
    const module=localResource(attr.src,path.join(root,file));moduleEntries.add(path.basename(module));checkModule(module);
  }
}
for(const required of ['app.js','motion.js','scene-viewer.js','guide.js','demo.js','reveal.js'])assert.ok(moduleEntries.has(required),`Missing browser module entry: ${required}`);

// Font provenance is checked against the delivered files, without a network
// dependency or claiming the normalized license text is an original HTTP body.
const fontRoot=path.join(root,'assets/fonts');
const fonts=JSON.parse(fs.readFileSync(path.join(fontRoot,'font-manifest.json'),'utf8'));
assert.equal(fonts.schema,'arc-site-fonts-v1');
assert.equal(fonts.source_site,'https://supermimic.github.io/');
const fontCssSource=new URL(fonts.google_fonts_css_url);
assert.equal(fontCssSource.origin,'https://fonts.googleapis.com');assert.equal(fontCssSource.pathname,'/css2');
const expectedFonts=new Map([
  ['inter-latin.woff2',{family:'Inter',weights:[400,500,600],directory:'inter',license:'OFL-inter.txt'}],
  ['inter-tight-latin.woff2',{family:'Inter Tight',weights:[600],directory:'intertight',license:'OFL-inter-tight.txt'}],
  ['jetbrains-mono-latin.woff2',{family:'JetBrains Mono',weights:[400,500],directory:'jetbrainsmono',license:'OFL-jetbrains-mono.txt'}]
]);
assert.ok(Array.isArray(fonts.files));assert.equal(fonts.files.length,expectedFonts.size);
assert.deepEqual(fonts.files.map(font=>font.file).sort(),[...expectedFonts.keys()].sort());
const permittedFontFiles=new Set(['font-manifest.json']);
function verifyFontFile(file,size,hash){
  assert.equal(path.basename(file),file,'Font manifest paths must be direct filenames');
  assert.ok(Number.isSafeInteger(size)&&size>0&&size<=3*1024*1024);assert.match(hash,/^[0-9a-f]{64}$/);
  const target=path.join(fontRoot,file);assert.ok(fs.lstatSync(target).isFile(),`${file}: regular files only`);
  const bytes=fs.readFileSync(target);assert.equal(bytes.length,size,`${file}: byte count differs from manifest`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,`${file}: SHA-256 differs from manifest`);
  permittedFontFiles.add(file);return bytes;
}
for(const font of fonts.files){
  const expected=expectedFonts.get(font.file);
  assert.equal(font.family,expected.family);assert.deepEqual(font.weights,expected.weights);
  assert.equal(font.style,'normal');assert.equal(font.subset,'latin');assert.equal(font.license,'SIL-OFL-1.1');
  const source=new URL(font.source_url);
  assert.equal(source.origin,'https://fonts.gstatic.com');assert.ok(source.pathname.startsWith(`/s/${expected.directory}/`)&&source.pathname.endsWith('.woff2'));
  assert.equal(source.username+source.password+source.search+source.hash,'');
  assert.equal(font.license_file,expected.license);
  assert.equal(font.license_source_url,`https://raw.githubusercontent.com/google/fonts/main/ofl/${expected.directory}/OFL.txt`);
  const bytes=verifyFontFile(font.file,font.bytes,font.sha256);
  assert.ok(bytes.length>=48);assert.equal(bytes.subarray(0,4).toString('ascii'),'wOF2',`${font.file}: missing WOFF2 header`);
  assert.equal(bytes.readUInt32BE(8),bytes.length,`${font.file}: invalid WOFF2 declared length`);
  assert.ok(bytes.readUInt16BE(12)>0);assert.equal(bytes.readUInt16BE(14),0);
  assert.ok(bytes.readUInt32BE(20)>0&&bytes.readUInt32BE(20)<=bytes.length-48,`${font.file}: invalid WOFF2 compressed size`);
  const license=verifyFontFile(font.license_file,font.license_bytes,font.license_sha256).toString('utf8');
  assert.match(license,/Copyright.*Project Authors/);
  assert.match(license,/SIL OPEN FONT LICENSE\s+Version 1\.1 - 26 February 2007/);
  for(const section of ['PREAMBLE','DEFINITIONS','PERMISSION & CONDITIONS','TERMINATION','DISCLAIMER'])assert.ok(license.includes(section),`${font.license_file}: incomplete OFL text`);
}
assert.deepEqual(fs.readdirSync(fontRoot).sort(),[...permittedFontFiles].sort(),'Only declared fonts and their licenses belong in assets/fonts');
const declaredFaces=new Set();
for(const [,body] of fs.readFileSync(path.join(root,'fonts.css'),'utf8').matchAll(/@font-face\s*\{([^}]+)\}/g)){
  const declarations=Object.fromEntries(body.split(';').map(line=>line.trim()).filter(Boolean).map(line=>{const colon=line.indexOf(':');return [line.slice(0,colon),line.slice(colon+1).trim()];}));
  const family=declarations['font-family']?.replace(/^(['"])(.*)\1$/,'$2');
  const font=fonts.files.find(item=>item.family===family);assert.ok(font,`Unmanifested font face: ${family}`);
  const weight=Number(declarations['font-weight']);assert.ok(font.weights.includes(weight));
  assert.equal(declarations['font-style'],font.style);assert.equal(declarations['font-display'],'swap');
  const source=declarations.src?.match(/^url\(\s*(['"]?)([^'"\s)]+)\1\s*\)\s+format\(['"]woff2['"]\)$/);
  assert.ok(source,`${family}: font source must be one local WOFF2 file`);
  assert.equal(localResource(source[2],path.join(root,'fonts.css')),path.join(fontRoot,font.file));
  const key=`${family}:${weight}`;assert.ok(!declaredFaces.has(key),`Duplicate font face: ${key}`);declaredFaces.add(key);
}
assert.deepEqual([...declaredFaces].sort(),fonts.files.flatMap(font=>font.weights.map(weight=>`${font.family}:${weight}`)).sort());

// Practice is local. Exercise the same level modules, controls, decoder and
// targeting logic as the browser without a graphics context or network.
const demoIds=['rf02-L1','rf01-L1','rf12-L1'];
assert.deepEqual(Object.keys(demoScenes),demoIds);
for(const id of ['demo','demo-game','demo-scene','demo-stage','demo-launch','demo-stop','demo-pad','demo-poster','demo-goal','demo-hint','demo-pins']){
  assert.ok(homeIds.has(id),`Missing demo interface: ${id}`);
}
const demoSection=homepage.match(/<section\b[^>]*\bid="demo"[^>]*>([\s\S]*?)<\/section>/)?.[1];assert.ok(demoSection);
assert.doesNotMatch(demoSection,/<(?:a|iframe|object|embed)\b|\b(?:href|formaction)\s*=/i);
const buttons=[...demoSection.matchAll(/<button\b[^>]*>/g)].map(([tag])=>attributes(tag));
for(const id of ['demo-launch','demo-stop'])assert.equal(buttons.find(b=>b.id===id)?.type,'button',id);
const selectBody=demoSection.match(/<select\b[^>]*\bid="demo-scene"[^>]*>([\s\S]*?)<\/select>/)?.[1];assert.ok(selectBody);
assert.deepEqual([...selectBody.matchAll(/<option\b[^>]*>/g)].map(([tag])=>attributes(tag).value),demoIds);
for(const file of ['demo.js','demo-game.js','demo-input.js','demo-assets.js','demo-view.js',...demoIds.map(id=>'demo-'+id.slice(0,4)+'.js')]){
  assert.ok(checkedModules.has(path.join(root,file)),`Unreachable demo module: ${file}`);
  const source=fs.readFileSync(path.join(root,file),'utf8');
  assert.doesNotMatch(source,/(?:https?:|['"])\/\/|\b(?:window\.open|location|WebSocket|EventSource|XMLHttpRequest)\b/);
  for(const call of source.matchAll(/\bfetch\s*\(\s*([^,\n]+)/g))assert.match(call[1],/^['"]assets\/scenes\//);
}
const expectedKeys=[...'WASDCQEFR'].map(k=>'Key'+k).concat('ArrowUp','ArrowDown');
assert.deepEqual(demoKeys.map(k=>k[0]).sort(),expectedKeys.sort());
assert.deepEqual([...instant].sort(),['KeyC','KeyF','KeyR']);

// Exercise range loading, a truncated response and whole-file-only previews.
{
  const scene=fs.readFileSync(path.join(root,'assets/scenes/rf02.glb'));
  const signal=new AbortController().signal,progress=[],starts=[];
  const result=await readScene(async ({headers})=>{
    const [start,end]=headers.Range.slice(6).split('-').map(Number),last=Math.min(end,scene.length-1);
    starts.push(start);
    const truncate=start===1048576 && starts.filter(s=>s===start).length===1;
    return new Response(scene.subarray(start,last+(truncate?0:1)),{status:206,
      headers:{'Content-Range':'bytes '+start+'-'+last+'/'+scene.length,'ETag':'demo'}});
  },signal,p=>progress.push(p));
  assert.ok(scene.equals(Buffer.from(result)));
  assert.equal(starts.filter(start=>start===0).length,1);
  assert.equal(starts.filter(start=>start===1048576).length,2);
  assert.equal(progress.at(-1),100);
  assert.ok(progress.every((p,i)=>!i || p>progress[i-1]));
  const whole=await readScene(async()=>new Response(scene),signal,()=>{});
  assert.ok(scene.equals(Buffer.from(whole)));
  const aborted=new AbortController();
  aborted.abort();
  await assert.rejects(readScene(()=>assert.fail('canceled request'),aborted.signal,()=>{}),{name:'AbortError'});
}

async function demoModel(scene){
  // Remove texture references only in the in-memory JSON chunk. Positions,
  // indices, transforms and compressed data stay exactly as shipped.
  const data=fs.readFileSync(path.join(root,'assets/scenes',scene+'.glb'));
  const end=20+data.readUInt32LE(12),json=JSON.parse(data.subarray(20,end));
  delete json.images;delete json.textures;
  for(const m of json.materials)for(const part of [m,m.pbrMetallicRoughness,...Object.values(m.extensions||{})]){
    for(const key of Object.keys(part||{}))if(/texture/i.test(key))delete part[key];
  }
  const text=JSON.stringify(json);assert.ok(Buffer.byteLength(text)<=end-20);
  data.fill(32,20,end);data.write(text,20);
  return loadModel(data.buffer.slice(data.byteOffset,data.byteOffset+data.length));
}

function practiceElement(){
  return Object.assign(new EventTarget(),{
    style:{},dataset:{},classList:{add(){},remove(){}},closest(){return null;},focus(){},setPointerCapture(){},
    append(...children){this.lastElementChild=children.at(-1);},
    getContext(){return {fillRect(){},strokeRect(){},fillText(){}};}
  });
}
function checkPractice(id,model,createLevel,zh){
  const group=new T.Group(),player={walk:0,stride:0,pitch:-.28},t=(en,cn)=>zh?cn:en;
  group.add(model);
  function box(w,h,d,color,x,y,z,parent=group){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const level=createLevel({THREE:T,model,root:group,player,t,box});
  Object.assign(player,level.spawn);
  const focus=()=>aim(player,level.targets());
  assert.ok(level.canMove(player.x,player.z)&&focus()?.ready&&!level.done(),id);
  for(const text of [level.goal,level.hint(),focus().target.label])assert.equal(/\p{Script=Han}/u.test(text),zh,id);
  const initial=level.targets().map(item=>item.id);
  level.interact({id:'invalid'});
  assert.deepEqual(level.targets().map(item=>item.id),initial);
  const host=practiceElement(),pad=practiceElement(),commands=[],controls=new Map();
  pad.append=button=>controls.set(button.dataset.code,button);
  const input=bindControls({host,pad,stage:practiceElement(),enabled:()=>true,wake(){},turn(){},
    command(code){commands.push(code);if(code==='KeyF')level.interact(focus().target);}});
  input.refresh(t);
  assert.deepEqual([...controls.keys()].sort(),expectedKeys);
  const pointer=(key,type)=>controls.get(key).dispatchEvent(Object.assign(new Event(type),{pointerId:1,button:0}));
  for(const key of expectedKeys.filter(code=>code!=='KeyF')){
    pointer(key,'pointerdown');
    if(instant.has(key))assert.equal(commands.pop(),key);
    else assert.ok(input.sample(performance.now()).has(key));
    window.dispatchEvent(new Event('blur'));assert.equal(input.sample(performance.now()).size,0);
    if(instant.has(key))continue;
    for(const stop of ['pointercancel','lostpointercapture']){
      pointer(key,'pointerdown');pointer(key,stop);
      assert.equal(input.sample(performance.now()).size,0);
    }
    pointer(key,'pointerdown');pointer(key,'pointerup');pointer(key,'lostpointercapture');
    const delayed=performance.now()+180;
    assert.ok(input.sample(delayed).has(key));
    assert.equal(input.sample(delayed+250).size,0);
  }
  function press(key,frames){
    const code='Key'+key;
    host.dispatchEvent(Object.assign(new Event('keydown'),{code}));
    for(let i=0;i<frames;i++)movePlayer(player,level,input.sample(performance.now()),1/60);
    window.dispatchEvent(Object.assign(new Event('keyup'),{code}));
    input.clear();
  }
  function act(target,frames=25){
    assert.ok(!level.done()&&focus()?.ready,`${id}: cannot reach ${target}`);
    assert.equal(focus().target.id,target);
    if(zh){
      pointer('KeyF','pointerdown');pointer('KeyF','pointerup');
      for(let i=0;i<frames;i++)movePlayer(player,level,input.sample(performance.now()),1/60);
    }else press('F',frames);
    assert.equal(commands.pop(),'KeyF');
  }
  if(id==='rf01-L1'){
    assert.ok(!level.canMove(1.68,-1.3));
    act('generator',60);press('Q',75);press('W',160);act('door',180);
    assert.ok(level.canMove(1.68,-1.3));
  }else if(id==='rf02-L1'){
    act('chair-0');press('W',30);act('place');
    press('S',30);press('A',29);act('chair-1');press('W',30);act('place');
    press('D',84);act('cart');press('E',114);press('A',32);press('W',181);act('place');
  }else{
    press('A',60);act('A2-54');assert.deepEqual(level.targets().map(item=>item.id),initial);
    press('D',60);act('A4-72');press('E',114);act('counter');
    press('Q',114);press('A',91);act('A1-36');press('D',48);press('Q',114);act('counter');
  }
  assert.ok(level.done()&&level.targets().length===0,id);
  releaseModel(group);
}

globalThis.self=globalThis;
globalThis.document=Object.assign(practiceElement(),{createElement:practiceElement});
globalThis.window=practiceElement();
try{
  for(const id of demoIds){
    const scene=id.slice(0,4),{createLevel}=await demoScenes[id].load();
    localResource('assets/paper/'+scene+'-cutaway.png',path.join(root,'index.html'));
    for(const zh of [false,true])checkPractice(id,await demoModel(scene),createLevel,zh);
  }
}finally{
  delete globalThis.window;delete globalThis.document;delete globalThis.self;
}
console.log('Inline practice passed in English and Chinese for all three L1 scenes.');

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
function verifyMotionAsset(metadata,expected,kind,directory=motionRoot,allowed=permittedMotionFiles){
  exactKeys(metadata,['file','sha256','bytes'],expected);
  assert.equal(metadata.file,expected);
  assert.match(metadata.sha256,/^[0-9a-f]{64}$/);
  assert.ok(Number.isSafeInteger(metadata.bytes)&&metadata.bytes>0);
  const file=path.join(directory,expected);
  assert.ok(fs.existsSync(file),`Missing motion asset: ${expected}`);
  assert.ok(fs.lstatSync(file).isFile(),`Motion assets must be regular files: ${expected}`);
  const bytes=fs.readFileSync(file);
  assert.equal(bytes.length,metadata.bytes,`${expected}: byte count differs from manifest`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),metadata.sha256,`${expected}: SHA-256 differs from manifest`);
  if(kind==='movie')assert.equal(bytes.subarray(4,8).toString('ascii'),'ftyp',`${expected}: missing MP4 header`);
  else assert.ok(bytes.length>3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff,`${expected}: missing JPEG header`);
  allowed.add(expected);
  return bytes;
}
// Rollouts have a separate publication boundary from the 12 short motion clips.
const rolloutDir=path.join(root,'assets/rollouts');
const expectedRollouts=new Set(['manifest.json']);
const rolloutManifest=path.join(rolloutDir,'manifest.json');
assert.ok(fs.lstatSync(rolloutDir).isDirectory() && fs.lstatSync(rolloutManifest).isFile());
const rollouts=JSON.parse(fs.readFileSync(rolloutManifest,'utf8'));
exactKeys(rollouts,['schema','fps','simSpeed','preview','scenes'],'Native rollouts');
assert.equal(rollouts.schema,'arc-rollouts-v1');
assert.equal(rollouts.fps,25);
assert.equal(rollouts.simSpeed,5);
const scenesWithRuns=catalog.filter(scene=>scene.id!=='RF03');
exactKeys(rollouts.scenes,scenesWithRuns.map(s=>s.id),'Scenes with Native rollouts');
const distinctMovies=new Set();
function checkRollout(id,clip) {
  assert.ok(Number.isSafeInteger(clip.frames)&&clip.frames>0);
  assert.ok(!distinctMovies.has(clip.movie.sha256),'Reused rollout '+id);
  distinctMovies.add(clip.movie.sha256);
  for(const [type,extension] of [['movie','.mp4'],['poster','.jpg']]){
    const {bytes,sha256}=clip[type];
    exactKeys(clip[type],['bytes','sha256'],id+extension);
    assert.ok(bytes<=3*1024*1024);
    const asset=verifyMotionAsset({file:id+extension,bytes,sha256},id+extension,type,rolloutDir,expectedRollouts);
    if(type==='poster'){
      // A contact sheet is also a valid JPEG but does not fit the player.
      let offset=2;
      while(offset+9<asset.length&&asset[offset]===0xff&&![0xc0,0xc2].includes(asset[offset+1])){
        offset+=2+asset.readUInt16BE(offset+2);
      }
      assert.ok([0xc0,0xc2].includes(asset[offset+1]),id+' missing JPEG frame');
      assert.deepEqual([asset.readUInt16BE(offset+7),asset.readUInt16BE(offset+5)],[1280,720],id+' poster size');
    }
  }
}
exactKeys(rollouts.preview,['movie','poster','frames'],'Rollout preview');
assert.equal(rollouts.preview.frames,55*rollouts.fps);
assert.equal(durationLabel(rollouts.preview.frames,rollouts.fps),'00:55');
assert.equal(durationLabel(1499,25),'01:00');
checkRollout('preview',rollouts.preview);
for(const {id,en,zh} of scenesWithRuns){
  const scene=rollouts.scenes[id];
  exactKeys(scene,['en','zh','tasks'],id);
  assert.equal(scene.en,en);assert.equal(scene.zh,zh);
  exactKeys(scene.tasks,['L1','L2','L3','L4'],id+' levels');
  for(const [level,clip] of Object.entries(scene.tasks)){
    const key=id+'-'+level;
    exactKeys(clip,['en','zh','movie','poster','frames'],key);
    assert.match(clip.zh,/\p{Script=Han}/u);assert.match(clip.en,/[a-zA-Z]/);
    assert.deepEqual(resolveRollout(rollouts.scenes,key),{scene:id,level});
    checkRollout(key,clip);
  }
}
for(const invalid of [null,'RF03-L1','RF02-L5','RF02','RF99-L1','../RF02-L1','constructor']){
  assert.deepEqual(resolveRollout(rollouts.scenes,invalid),{scene:'RF02',level:null});
}
assert.deepEqual(fs.readdirSync(rolloutDir).sort(),[...expectedRollouts].sort());
const film=homepage.match(/<video\b[^>]*\bid="rollout-video"[^>]*>/)?.[0];
assert.ok(film && !attributes(film).src && attributes(film).preload==='none','Rollouts must load only on request');
assert.equal(attributes(film).poster,'assets/rollouts/preview.jpg');
for(const id of ['action-spaces','rollouts','rollout-play','rollout-scene','rollout-levels','rollout-preview','book-rollout'])assert.ok(homeIds.has(id),id);
const appSource=fs.readFileSync(path.join(root,'app.js'),'utf8');
// Instruction abstraction and robot control are independent dimensions.
const overview=homepage.match(/<section id="benchmark"[^>]*>([\s\S]*?)<\/section>/)?.[1];
assert.ok(overview);
const counts=[...overview.matchAll(/<strong>(\d+)<\/strong>\s*<span data-i18n="stats\.(\w+)"/g)];
assert.deepEqual(Object.fromEntries(counts.map(([,n,key])=>[key,Number(n)])),
  {scenes:12,tasks:48,instructions:2,controls:2});
for(const term of ['Standard','Abstract','Semantic','Native']){
  assert.ok(overview.includes(term),'Missing benchmark dimension: '+term);
}
for(const key of ['instructions.standard','instructions.abstract','instructions.standard.example',
  'instructions.abstract.example','actions.high.title','actions.native.title','stats.instructions','stats.controls']){
  assert.ok(overview.includes('data-i18n="'+key+'"')&&appSource.includes("'"+key+"':"),'Missing bilingual comparison: '+key);
}
for(const name of ['ARC-AGI-3D Semantic','ARC-AGI-3D Native']){
  assert.ok(homepage.replace(/<[^>]+>/g,'').includes(name));
  assert.ok(pages.get('guide.html').includes(name));
}
for(const label of ['语义控制版','原生控制版','场景理解、规则推理、任务规划与高层交互','自主决策、运动控制、物理接触与精细操作']){
  assert.ok(appSource.includes(label)&&pages.get('guide.html').includes(label));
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
assert.deepEqual(grid.layout,{rows:3,columns:4,order:'row-major',cell_width:640,cell_height:360,labels:'none'});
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
// The hero is a separate finished render, with explicit source clips and no
// private pose traces, robot models or simulation data in its public directory.
const heroRoot=path.join(root,'assets/hero-motion');
const hero=JSON.parse(fs.readFileSync(path.join(heroRoot,'manifest.json'),'utf8'));
exactKeys(hero,['schema','width','height','duration_seconds','fps','encoded_frames','speed','audio','codec','pixel_format','scope','robots','segments','movie','poster','labels'],'hero motion manifest');
assert.equal(hero.schema,'arc-hero-motion-v1');
for(const [key,value] of Object.entries({width:1280,height:720,duration_seconds:62,fps:25,encoded_frames:1550,speed:1,audio:false,codec:'H.264',pixel_format:'yuv420p',labels:false}))assert.equal(hero[key],value,`hero motion: unexpected ${key}`);
assert.ok(typeof hero.scope==='string'&&hero.scope.length>0);
assert.deepEqual(hero.robots,['g1','quanta_x1','quanta_x2_lite','quanta_x2_pro','alohamini2']);
assert.ok(Array.isArray(hero.segments));assert.equal(hero.segments.length,9);
let heroDuration=0;const miniScenes=[];
for(const [index,segment] of hero.segments.entries()){
  const isGrid=index>=6,isTask=index<2,motionIndex=index-2,gridIndex=index-6;
  exactKeys(segment,['start_seconds','duration_seconds','robot',...(isGrid?['scenes','sources']:['scene']),'label','source_start_seconds','source_sha256',...(isTask?['kind','protocol','operation','full_task_completion']:[])],`hero segment ${index}`);
  assert.equal(segment.start_seconds,heroDuration);assert.equal(segment.duration_seconds,isTask?(index===0?16:4):6);heroDuration+=segment.duration_seconds;
  assert.equal(segment.robot,isTask?(index===0?'g1':'alohamini2'):(isGrid?'alohamini2':hero.robots[motionIndex]));
  assert.ok(typeof segment.label==='string'&&segment.label.length>0);
  assert.equal(segment.source_start_seconds,isTask?(index===0?9.24:4.4):1);assert.match(segment.source_sha256,/^[0-9a-f]{64}$/);
  if(isGrid){
    assert.deepEqual(segment.scenes,catalog.slice(gridIndex*4,(gridIndex+1)*4).map(row=>row.id));
    assert.equal(segment.sources.length,4);miniScenes.push(...segment.scenes);
    for(const [position,source] of segment.sources.entries()){
      exactKeys(source,['scene','sha256'],'Mini2 source');assert.equal(source.scene,segment.scenes[position]);
      assert.equal(source.sha256,motion.clips.find(clip=>clip.scene===source.scene).movie.sha256);
    }
  }else if(isTask){
    assert.equal(segment.kind,'task_operation');assert.equal(segment.full_task_completion,false);
    assert.equal(segment.scene,index===0?'RF02':'RF11');assert.equal(segment.protocol,index===0?'G1/F':'Mini2 SDK');
    assert.equal(segment.operation,index===0?'chair_grip_move_release':'contact_push_cart');
  }else assert.equal(segment.scene,['RF01','RF02','RF07','RF12'][motionIndex]);
}
assert.equal(heroDuration,hero.duration_seconds);assert.deepEqual(miniScenes,catalog.map(scene=>scene.id));
for(const [kind,name] of [['movie','arc-robots-hero.mp4'],['poster','arc-robots-hero.jpg']]){
  exactKeys(hero[kind],['file','sha256','bytes'],`hero ${kind}`);assert.equal(hero[kind].file,name);
  const file=path.join(heroRoot,name);assert.ok(fs.lstatSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink());
  const bytes=fs.readFileSync(file);assert.ok(bytes.length>0&&bytes.length<=3*1024*1024);
  assert.equal(bytes.length,hero[kind].bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),hero[kind].sha256);
  if(kind==='movie')assert.equal(bytes.subarray(4,8).toString(),'ftyp');else assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff');
}
assert.deepEqual(fs.readdirSync(heroRoot).sort(),['arc-robots-hero.jpg','arc-robots-hero.mp4','manifest.json']);
const heroTag=homepage.match(/<video\b[^>]*\bid="hero-video"[^>]*>/)?.[0];assert.ok(heroTag);
const heroAttributes=attributes(heroTag);
assert.equal(heroAttributes.src,`assets/hero-motion/${hero.movie.file}`);assert.equal(heroAttributes.poster,`assets/hero-motion/${hero.poster.file}`);
assert.deepEqual([Number(heroAttributes.width),Number(heroAttributes.height)],[hero.width,hero.height]);
for(const flag of ['muted','loop','playsinline'])assert.match(heroTag,new RegExp(`\\s${flag}(?=\\s|>)`));
assert.doesNotMatch(heroTag,/\scontrols(?=\s|>)/);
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
console.log(`Site checks passed: ${catalog.length*4} task configurations, 440 RF03 replay samples, two control levels, ${distinctMovies.size-1} Native rollouts and a 55-second preview, two tracks, 12 visual scene previews, ${motion.clips.length} motion clips and a 3×4 composite with verified media hashes, valid local resources${process.argv.includes('--release')?', published metadata':''}.`);
