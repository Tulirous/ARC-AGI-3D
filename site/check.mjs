import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {inflateSync} from 'node:zlib';
import {resolveRollout,durationLabel} from './rollouts.js';
import {instructions,interactions} from './instructions.js';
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
  for(const match of source.matchAll(/\s(href|src|poster|data-(?:poster|src)(?:-en|-zh)?)\s*=\s*['"]([^'"]+)['"]/g)){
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
for(const id of ['paper-highlights','completion-chart','completion-note','study','paper-appendix','benchmark','scene-explorer','v2','engine-video','engine-time','engine-play','engine-height'])assert.ok(homeIds.has(id),`Missing results/viewer interface: ${id}`);
assert.ok(homeIds.has('hero-play'),'Keep a play/pause control for the background video');
for(const id of ['task-search','task-grid','task-count','task-dialog','task-details'])assert.ok(!homeIds.has(id),`Removed task catalog node is still present: ${id}`);
assert.doesNotMatch(homepage,/\sdata-level\s*=/,'The old difficulty filter must not remain on the homepage');
const metrics=[...homepage.matchAll(/\sdata-result-metric\s*=\s*['"]([^'"]+)['"]/g)].map(match=>match[1]);
assert.deepEqual(metrics.sort(),['abstract','difficulty','independent','overall','standard']);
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
    const dependency=localResource(match[2],file);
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
// The motion worker is constructed via a module URL, not a direct import.
checkModule(path.join(root,'scene-lod-worker.js'));
assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'vendor/meshopt_simplifier.js'))).digest('hex'),
  'b8fb6180d6ec894aa2a1a2b3c4415274f47e43d3f1fd5dc1c38177939f382db2',
  'Expected the unmodified meshoptimizer 1.0.1 simplifier');
for(const id of ['scene-choice','scene-quality','scene-options','scene-start','scene-release','scene-closeup','scene-top','scene-reset','scene-fullscreen','hero-play']){
  assert.ok(homeIds.has(id),`Missing viewer control: ${id}`);
}
assert.doesNotMatch(homepage,/<(?:script|link)\b[^>]*(?:scene-renderer|scene-three|meshopt_simplifier|\.glb)/i,
  'Do not preload the 3D engine or a scene on the landing page');
assert.match(fs.readFileSync(path.join(root,'scene-viewer.js'),'utf8'),/import\(['"]\.\/scene-renderer\.js['"]\)/);
const lightRoot=path.join(root,'assets/light');
assert.deepEqual(fs.readdirSync(lightRoot).sort(),catalog.map(item=>item.id.toLowerCase()+'.png').sort());
for(const file of fs.readdirSync(lightRoot)){
  const image=fs.readFileSync(path.join(lightRoot,file));
  assert.ok(image.length<96*1024,`${file}: preview lighting exceeds 96 KiB`);
  assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(image.toString('ascii',12,16),'IHDR');
  assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20),image[24],image[25]],[384,768,8,0]);
  assert.equal(image.toString('ascii',37,41),'IDAT');
  const pixels=inflateSync(image.subarray(41,41+image.readUInt32BE(33)),{maxOutputLength:385*768});
  assert.equal(pixels.length,385*768);
}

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

// Pages serves the bilingual selector. Test its navigation without starting a
// simulator or loading any remote content from the secure page.
const appSource=fs.readFileSync(path.join(root,'app.js'),'utf8');
// Public plans and requests must be usable without implying runtime certification.
{
  const repo='https://github.com/Tulirous/ARC-AGI-3D';
  const hf='https://huggingface.co/datasets/Tulirous/ARC-AGI-3D';
  const section=homepage.match(/<section id="evaluate"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section && homepage.includes('href="#evaluate"'));
  const preview=JSON.parse(fs.readFileSync(path.join(root,'../runtime/preview.json'),'utf8'));
  const tag='v'+preview.sdk_version;
  const base=repo+'/releases/download/'+tag+'/';
  const releaseTag=repo+'/releases/tag/'+tag;
  assert.equal(preview.download_base,base);
  assert.equal(preview.official,false);
  const heroRenderer=JSON.parse(fs.readFileSync(path.join(root,'assets/hero-motion/manifest.json'),'utf8')).renderer;
  assert.equal(preview.renderer.three_revision,heroRenderer.revision);
  assert.equal(preview.renderer.files['live/look.js'],heroRenderer.shader_bundle_sha256);
  const homeLinks=[...section.matchAll(/<a\b[^>]*>/g)].map(([a])=>attributes(a));
  const links=homeLinks.map(a=>a.href);
  const bilingual=homeLinks.filter(a=>a['data-zh-href']);
  assert.equal(bilingual.length,4,'Translate public guides, repository and evaluation form');
  assert.ok(appSource.includes("document.querySelectorAll('a[data-zh-href]')")&&appSource.includes('a.href=t(en,a.dataset.zhHref)'));
  for(const [field,name] of Object.entries({bundle:'ARC-AGI-3D-local.zip',installer:'start.py',template:'my_policy.py'})){
    const asset=preview[field];
    assert.equal(asset?.file,name,'Release manifest entry for '+field);
    assert.ok(Number.isSafeInteger(asset.bytes)&&asset.bytes>0,name+' file size');
    assert.match(asset.sha256,/^[a-f0-9]{64}$/);
  }
  const bundleSize=Math.round(preview.bundle.bytes/1048576)+' MiB';
  const script='python3.12 start.py --track ';
  // Homepage and evaluation guide must not host direct file downloads; visitors download via Hugging Face or GitHub.
  assert.equal(homepage.includes('/releases/download/'),false,'Homepage must not offer direct release downloads');
  assert.equal(pages.get('guide.html').includes('/releases/download/'),false,'Evaluation guide must not offer direct release downloads');
  assert.ok(links.includes(hf),'Evaluate section must link to Hugging Face');
  assert.ok(links.includes(releaseTag),'Evaluate section must link to GitHub Releases');
  assert.ok(section.includes(bundleSize),'Evaluate section must note bundle size');
  assert.ok(section.includes(script+'g1-f')&&section.includes('mini2-sdk')&&section.includes('quanta-x1'));
  for(const token of ['RF02','RF04','RF06','RF08','RF10','RF12','L1–L4','Ubuntu 24.04 x86_64','Python 3.12','Chrome','Chromium']){
    assert.ok(section.includes(token) && appSource.includes(token),'Bilingual preview scope '+token);
  }
  const guide=[...pages.get('guide.html').matchAll(/<article data-lang="(en|zh)"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.deepEqual(guide.map(([,lang])=>lang),['en','zh']);
  for(const [,lang,html] of guide){
    const suffix=lang==='zh'?'.zh-CN':'';
    const quickstart=repo+'/blob/main/docs/quickstart'+suffix+'.md';
    const submissions=repo+'/blob/main/docs/submissions'+suffix+'.md';
    const repoHome=lang==='zh'?repo+'/blob/main/README.zh-CN.md':repo;
    const request=repo+'/issues/new?template='+(lang==='zh'?'evaluation-zh.yml':'evaluation.yml');
    const policySource=repo+'/blob/main/examples/'+preview.template.file;
    const homeHref=lang==='zh'?'data-zh-href':'href';
    for(const [key,url] of [['public.link',quickstart],['public.repo',repoHome],['official.guide',submissions],['official.link',request]]){
      assert.equal(bilingual.find(a=>a['data-i18n']==='eval.'+key)?.[homeHref],url,lang+' home link '+key);
    }
    const ids=['release','setup','runtime','submit'].map(name=>name+(lang==='zh'?'-zh':''));
    assert.deepEqual([...html.matchAll(/<section id="([^"]+)"/g)].map(m=>m[1]),ids);
    const nav=html.match(/<nav class="guide-nav"[^>]*>([\s\S]+?)<\/nav>/)?.[1]||'';
    assert.deepEqual([...nav.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]),ids);
    for(const href of [hf,releaseTag,policySource,quickstart,submissions,request]){
      assert.ok(html.includes('href="'+href+'"'),lang+' guide link '+href);
    }
    for(const token of [preview.renderer.id,'Ubuntu 24.04 x86_64','Chromium','Python 3.12',bundleSize,'.arc-agi3d/','RF02-L1']){
      assert.ok(html.includes(token),lang+' guide setup '+token);
    }
    for(const track of ['g1-f','mini2-sdk','quanta-x1']){
      assert.ok(html.includes(script+track+'\n') || html.includes(script+track+'</code>'),lang+' motion probe '+track);
    }
    assert.ok(html.includes(script+'g1-f --policy my_policy:create --model NAME --model-revision REV'));
    assert.ok(html.includes('--task RF04-L2 --condition abstract'));
    assert.doesNotMatch(html,/--paper-transfer|--policy arc_agi3d\.idle_policy|id="architecture/);
    assert.ok(html.includes('24 × 2 = 48') && html.includes('48 × 2 = 96'));
    assert.doesNotMatch(html,/--task RF(?:0[13579]|11)-/);
    for(const content of [html,section]){
      for(const token of [quickstart,request,preview.sdk_version,'High-Level','Native','AlohaMini2','Quanta X1 Pro/G']){
        assert.ok(content.includes(token),'Missing evaluation information '+token);
      }
      const link=[...content.matchAll(/<a\b[^>]*>/g)].map(([tag])=>attributes(tag)).find(a=>a[content===section?homeHref:'href']===request);
      const warning=link?.['aria-describedby'];
      assert.ok(warning && content.includes('id="'+warning+'"'),'Request needs a public issue warning');
    }
    assert.match(html,lang==='en'?/GitHub issues are public/:/GitHub 申请内容公开/);
  }
  for(const key of ['title','intro','public.title','public.scope','public.get','public.hf','public.github',
    'public.extract','public.tracks','public.status','public.link','public.repo',
    'official.title','official.scope','official.register','official.review','official.score','official.status',
    'official.link','official.guide']){
    assert.ok(section.includes('data-i18n="eval.'+key+'"') && appSource.includes("'eval."+key+"':"));
  }
  assert.ok(section.includes('48 episodes') && section.includes('96 episodes'));
  assert.ok(appSource.includes('48 局') && appSource.includes('96 局'));
  assert.ok(section.includes('Never post credentials') && appSource.includes('请勿填写密钥'));
  assert.ok(homepage.includes('data-track="g1">High-Level') && homepage.includes('data-track="mini2">Native'));
  // Both robots share the existing v1 Native board key. No test rows reach the page.
  const row={model:'example',verified:true,score:0,protocol:'test',report:'https://example.invalid/report'};
  const fixture={leaderboards:{g1:[row],mini2:[
    {...row,robot:'AlohaMini2'},{...row,robot:'Quanta X1 Pro/G'},
    {...row,robot:'Quanta X1 Pro/G',verified:false},row
  ]}};
  const helpers=appSource.slice(appSource.indexOf('function safeLink('),appSource.indexOf('function el('))
    +appSource.slice(appSource.indexOf('function publishedRows('),appSource.indexOf('function renderBoard('));
  const board=runInNewContext(helpers+';publishedRows',{release:fixture,URL});
  assert.equal(board('g1').length,1);
  assert.deepEqual(board('mini2').map(r=>r.robot),['AlohaMini2','Quanta X1 Pro/G']);
}
// The completion chart is the sole comparison across configurations.
const chartSource=fs.readFileSync(path.join(root,'paper-charts.js'),'utf8');
assert.doesNotMatch(homepage+appSource+chartSource,/View the full result table|查看完整结果表|renderPaperResults|results\.table|paper-findings|transfer-bars|id="paper-results"/);
assert.match(homepage,/<details class="execution-details">\s*<summary[^>]*>[^<]+<\/summary>\s*<div id="paper-appendix"/);
for (const [field,value] of [['standard',95],['abstract',81]]) {
  const total=key=>paper.rows.reduce((sum,r)=>sum+r[field][key],0);
  assert.equal(total('completed'),value);
  assert.equal(total('evaluated'),480);
  assert.ok(homepage.includes(value+' of 480')&&appSource.includes('完成了 '+value+' 局'));
}
{
  const order=['benchmark','demo','flow-title','leaderboard','rollouts','explore','v2'];
  const preview = attributes(homepage.match(/<img\b[^>]*class="scene-placeholder"[^>]*>/)[0]);
  assert.equal(preview.src,'assets/scene-stills/rf02.webp');
  assert.deepEqual([preview.width,preview.height],['1600','900']);
  function checkStill(bytes,width,height,maxBytes) {
    assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ');
    assert.deepEqual([bytes.readUInt16LE(26),bytes.readUInt16LE(28)],[width,height]);
    assert.ok(bytes.length>5000 && bytes.length<maxBytes);
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
  }
  const uniqueStills=new Set();
  for(const {id} of catalog){
    const image=fs.readFileSync(path.join(root,'assets/scene-stills',id.toLowerCase()+'.webp'));
    checkStill(image,1600,900,400000);
    uniqueStills.add(createHash('sha256').update(image).digest('hex'));
  }
  assert.deepEqual([...homeIds].filter(id=>order.includes(id)),order);
  const section=homepage.match(/<section\b[^>]*\bid="demo"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section);
  assert.doesNotMatch(homepage,/<(?:iframe|object|embed)\b/i);
  for(const id of ['demo-game','demo-scene','demo-level','demo-lang','demo-ordinary','demo-abstract','demo-stage','demo-launch','demo-poster','demo-tag','demo-instruction',
    'demo-social','demo-L5','demo-L6','demo-social-context','demo-social-help','demo-hri-help']){
    assert.ok(section.includes('id="'+id+'"'),'Missing demo interface: '+id);
  }
  const launchTag=section.match(/<a\b[^>]*\bid="demo-launch"[^>]*>/)?.[0];
  const posterBlock=section.match(/<div id="demo-poster" role="img"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(launchTag&&posterBlock);
  const stills=[...posterBlock[1].matchAll(/<img\b[^>]*>/g)].map(([tag])=>({
    ...attributes(tag),getAttribute(k){return this[k];}
  }));
  assert.equal(stills.length,5);
  const launch=Object.assign(new EventTarget(),attributes(launchTag),{setAttribute(k,v){this[k]=v;}}),poster={
    querySelectorAll(sel){assert.equal(sel,'img');return stills;},
    setAttribute(k,v){this[k]=v;}
  };
  const base='https://play.arc-agi-3d.com/';
  const hriBase='http://82.157.251.121:4219/';
  assert.match(section,/24 new human–robot interaction levels/);
  assert.match(appSource,/24 关新增的人机交互任务/);
  assert.match(section,/unencrypted HTTP/);
  assert.match(appSource,/连接未加密/);
  assert.equal(Object.keys(instructions).length,catalog.length*6);
  assert.deepEqual(Object.keys(interactions),catalog.map(c=>c.id.toLowerCase()));
  assert.equal(launch.target,'_blank');
  assert.ok((launch.rel||'').split(/\s+/).includes('noopener'));
  assert.match(launchTag,/&amp;collection=ordinary&amp;play=/);
  assert.equal(launch.href,base+'?lang=en&collection=ordinary&play=rf02-L1#demo');
  assert.equal(stills[0].src,'assets/action-stills/rf02.webp?v=live4');
  for(const row of catalog){
    const bytes=fs.readFileSync(path.join(root,'assets/action-stills',row.id.toLowerCase()+'.webp'));
    checkStill(bytes,1280,720,250000);
    uniqueStills.add(createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(uniqueStills.size,2*catalog.length);
  for(const row of catalog){
    const bytes=fs.readFileSync(path.join(root,'assets/hri',row.id.toLowerCase()+'.webp'));
    checkStill(bytes,1280,720,250000);
    uniqueStills.add(createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(uniqueStills.size,3*catalog.length);

  function selector(id){
    const body=[...section.matchAll(/(<select\b[^>]*>)([\s\S]*?)<\/select>/g)]
      .find(([,tag])=>attributes(tag).id===id)?.[2];
    assert.ok(body,id);
    const options=[...body.matchAll(/(<option\b[^>]*>)([^<]*)<\/option>/g)].map(([,tag,text])=>{
      const a=attributes(tag);
      return {value:a.value??text.trim(),textContent:text.trim(),selected:/\sselected\b/.test(tag),
        dataset:{en:a['data-en'],zh:a['data-zh']}};
    });
    const select=Object.assign(new EventTarget(),{options,value:(options.find(o=>o.selected)??options[0]).value});
    return Object.defineProperty(select,'selectedOptions',{get:()=>options.filter(o=>o.value===select.value)});
  }
  const scene=selector('demo-scene'),level=selector('demo-level'),language=selector('demo-lang');
  assert.deepEqual(scene.options.map(o=>[o.value,o.dataset.en,o.dataset.zh]),
    catalog.map(row=>[row.id.toLowerCase(),row.en,row.zh]));
  assert.deepEqual(level.options.map(o=>o.value),['L1','L2','L3','L4','L5','L6']);
  assert.deepEqual(language.options.map(o=>o.value).sort(),['en','zh']);
  assert.deepEqual([scene.value,level.value],['rf02','L1']);
  const nodes={'demo-scene':scene,'demo-level':level,'demo-lang':language,'demo-poster':poster,'demo-launch':launch};
  const radios=[...section.matchAll(/<input\b[^>]*>/g)].map(([tag])=>
    Object.assign(new EventTarget(),attributes(tag),{checked:/\schecked\b/.test(tag)}))
    .filter(input=>input.name==='demo-instruction');
  assert.equal(radios.length,2);
  for(const input of radios){
    assert.equal(input.type,'radio');
    assert.ok(['ordinary','abstract'].includes(input.value));
    assert.equal(input.id,'demo-'+input.value);
    assert.equal(input.checked,input.value==='ordinary');
    nodes[input.id]=input;
  }
  // Run the actual page language handlers, stubbing unrelated charts and
  // network requests. The page language button and the selector must agree.
  const element=()=>Object.assign(new EventTarget(),{
    click(){this.dispatchEvent(new Event('click'));},setAttribute(k,v){this[k]=v;},replaceChildren(){},append(){}
  });
  const location=new URL('https://arc.invalid/?lang=en');
  const history={replaceState(_state,_title,url){location.href=url;}};
  const document={
    URL:location.href,documentElement:{lang:'en'},getElementById:id=>nodes[id]??=element(),
    createElement:element,querySelector:element,
    querySelectorAll:q=>q==='input[name="demo-instruction"]'?radios:[]
  };
  const app=appSource.replace(/^import .*$/gm,'');
  const chart=()=>({update(){}});
  await runInNewContext('(async()=>{\n'+app+'\n})()',{
    document,location,history,URL,URLSearchParams,Event,instructions,interactions,fetch:async()=>({ok:false}),
    createPaperCharts:chart,createAppendixCharts:chart,initReplay(){},initRollouts(){}
  },{filename:'app.js'});
  let languageChanged;
  class MutationObserver {
    constructor(callback){this.callback=callback;}
    observe(target,opts){
      assert.equal(target,document.documentElement);
      assert.ok(opts.attributes&&(!opts.attributeFilter||opts.attributeFilter.includes('lang')));
      languageChanged=this.callback;
    }
  }
  const script=fs.readFileSync(path.join(root,'demo.js'),'utf8');
  assert.doesNotMatch(script,/createElement\s*\(\s*['"`]iframe|<iframe\b|\b(?:window\.open|fetch|WebSocket|XMLHttpRequest)\s*\(/i);
  const runSelector=()=>runInNewContext(script,{document,MutationObserver,URL,URLSearchParams,Event,location,history},{filename:'demo.js'});
  runSelector();
  const verified=new Set();
  function checkLink(lang,collection,row,difficulty){
    const id=row.id.toLowerCase(),label=row.id+' · '+row[lang];
    assert.equal(document.documentElement.lang,lang==='zh'?'zh-CN':'en');
    assert.equal(language.value,lang);
    assert.equal(location.searchParams.get('lang'),lang);
    assert.equal(location.searchParams.get('collection')??'ordinary',collection);
    assert.deepEqual(radios.filter(input=>input.checked).map(input=>input.value),[collection]);
    assert.equal(scene.selectedOptions[0].textContent,label);
    const text=instructions[id+'-'+difficulty][lang];
    const social=interactions[id][difficulty];
    const extra=difficulty==='L5'||difficulty==='L6';
    assert.equal(Boolean(social),extra);
    assert.equal(nodes['demo-social-context'].hidden,!extra);
    assert.equal(nodes['demo-social-help'].hidden,!extra);
    assert.equal(nodes['demo-help'].hidden,extra);
    assert.equal(nodes['demo-hri-help'].hidden,!extra);
    assert.equal(launch['aria-describedby'],extra?'demo-hri-help':'demo-help');
    for(const l of ['L5','L6'])assert.equal(nodes['demo-'+l]['aria-pressed'],String(l===difficulty));
    if(extra){
      assert.ok((difficulty==='L5'?[2,3]:[6,7]).includes(social.people));
      assert.match(social[lang],lang==='zh'?/[\u4e00-\u9fa5]/:/[A-Za-z]/);
      assert.notEqual(interactions[id].L5[lang],interactions[id].L6[lang]);
      assert.equal(nodes['demo-social-context'].textContent,social.people+(lang==='zh'?' 人 · ':' people · ')+social[lang]);
      assert.equal(text[collection],instructions[id+'-L3'][lang][collection]+' · '+interactions[id][lang]);
    }else assert.equal(nodes['demo-social-context'].textContent,'');
    assert.notEqual(text.ordinary,text.abstract);
    assert.ok(text[collection].trim());
    assert.equal(nodes['demo-instruction'].textContent,text[collection]);
    assert.ok(nodes['demo-tag'].textContent.startsWith(row.id+'-'+difficulty+' · '));
    assert.ok(poster['aria-label'].includes(row[lang]));
    assert.equal(stills[0].src,extra?'assets/hri/'+id+'.webp?v=hri1':'assets/action-stills/'+id+'.webp?v=live4');
    assert.equal(new Set(stills.map(img=>img.src)).size,5);
    assert.equal(String(launch.href),(extra?hriBase:base)+'?lang='+lang+'&collection='+collection+'&play='+id+'-'+difficulty+'#demo');
    verified.add(String(launch.href));
  }
  checkLink('en','ordinary',catalog[1],'L1');
  for(const collection of ['abstract','ordinary']){
    const previous=catalog.find(row=>row.id.toLowerCase()===scene.value),previousLevel=level.value;
    // Browsers dispatch change only on the newly selected radio button.
    for(const input of radios)input.checked=input.value===collection;
    nodes['demo-'+collection].dispatchEvent(new Event('change'));
    checkLink('en',collection,previous,previousLevel);
    for(const lang of ['zh','en']){
      const selected=catalog.find(row=>row.id.toLowerCase()===scene.value),difficulty=level.value;
      if(lang==='zh'){
        language.value=lang;
        language.dispatchEvent(new Event('change'));
      }else nodes.language.click();
      languageChanged([{type:'attributes',target:document.documentElement,attributeName:'lang'}]);
      checkLink(lang,collection,selected,difficulty);
      for(const row of catalog){
        scene.value=row.id.toLowerCase();
        scene.dispatchEvent(new Event('change'));
        checkLink(lang,collection,row,level.value);
        for(const option of level.options){
          level.value=option.value;
          level.dispatchEvent(new Event('change'));
          checkLink(lang,collection,row,option.value);
        }
      }
    }
  }
  for(const l of ['L5','L6']){
    nodes['demo-'+l].click();
    assert.equal(location.searchParams.get('play'),'rf12-'+l);
    checkLink('en','ordinary',catalog[11],l);
  }
  // Cached form state may have changed without a change event on back/forward.
  scene.value='rf03';
  level.value='L3';
  launch.dispatchEvent(new Event('click'));
  assert.equal(launch.href,base+'?lang=en&collection=ordinary&play=rf03-L3#demo');
  assert.equal(verified.size,288);
  for(const query of ['play=rf01-L7','play=rf12-L6&play=rf11-L5','play=rf10-L5&collection=invalid','play=rf13-L1']){
    location.href='https://arc.invalid/?lang=en&'+query+'#demo';
    runSelector();
    assert.deepEqual([scene.value,level.value],['rf03','L3']);
  }
  location.href='https://arc.invalid/?lang=en&play=rf09-L6#demo';
  runSelector();
  checkLink('en','ordinary',catalog[8],'L6');
  console.log('288 simulation links verified for 12 scenes, six levels, two instruction sets and two languages.');
}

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
exactKeys(rollouts.scenes,catalog.map(s=>s.id),'Scenes with Native rollouts');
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
assert.equal(rollouts.preview.frames,5*catalog.length*rollouts.fps);
assert.equal(durationLabel(rollouts.preview.frames,rollouts.fps),'01:00');
assert.equal(durationLabel(1499,25),'01:00');
checkRollout('preview',rollouts.preview);
for(const {id,en,zh} of catalog){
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
for(const invalid of [null,'RF03-L0','RF02-L5','RF02','RF99-L1','../RF02-L1','constructor']){
  assert.deepEqual(resolveRollout(rollouts.scenes,invalid),{scene:'RF02',level:null});
}
assert.deepEqual(fs.readdirSync(rolloutDir).sort(),[...expectedRollouts].sort());
const film=homepage.match(/<video\b[^>]*\bid="rollout-video"[^>]*>/)?.[0];
assert.ok(film && !attributes(film).src && attributes(film).preload==='none','Rollouts must load only on request');
assert.equal(attributes(film).poster,undefined);
assert.equal(attributes(film)['data-poster'],'assets/rollouts/preview.jpg');
const replayTag=attributes(homepage.match(/<video\b[^>]*\bid="engine-video"[^>]*>/)[0]);
assert.equal(replayTag['data-poster'],'assets/engine/rf03.webp');
assert.equal(replayTag.preload,'none');
assert.equal(replayTag.src,undefined);
for(const id of ['action-spaces','rollouts','rollout-play','rollout-scene','rollout-levels','rollout-preview','book-rollout'])assert.ok(homeIds.has(id),id);
// Instruction abstraction and robot control are independent dimensions.
const overview=homepage.match(/<section id="benchmark"[^>]*>([\s\S]*?)<\/section>/)?.[1];
assert.ok(overview);
// Keep the live L2 instruction (return table) distinct from Figure 1 (book cart).
const library=instructions['rf02-L2'];
assert.deepEqual(library,{
  zh:{ordinary:'将还书台上的书放回书架',abstract:'还书'},
  en:{ordinary:'Put the books from the return table back on the shelves.',abstract:'Return the books'}
});
const figure1={
  en:{ordinary:'Return the books on the book cart to the shelves.',abstract:'Return the books.'},
  zh:{ordinary:'把还书车上的书放回书架。',abstract:'还书。'}
};
assert.ok(overview.includes('Figure 1') && appSource.includes('论文图 1'));
for(const [example,collection] of [['standard','ordinary'],['abstract','abstract']]){
  const key='instructions.'+example+'.example';
  assert.ok(overview.includes('data-i18n="'+key+'">“'+figure1.en[collection]+'”</strong>'));
  assert.ok(appSource.includes("'"+key+"':'“"+figure1.zh[collection]+"”'"));
}

const counts=[...overview.matchAll(/<strong>(\d+)<\/strong>\s*<span data-i18n="stats\.(\w+)"/g)];
assert.deepEqual(Object.fromEntries(counts.map(([,n,key])=>[key,Number(n)])),
  {scenes:12,tasks:48,instructions:2,controls:2});
for(const term of ['Standard','Abstract','High-Level','Native']){
  assert.ok(overview.includes(term),'Missing benchmark dimension: '+term);
}
for(const key of ['instructions.standard','instructions.abstract','instructions.standard.example',
  'instructions.abstract.example','actions.high.title','actions.native.title','stats.instructions','stats.controls']){
  assert.ok(overview.includes('data-i18n="'+key+'"')&&appSource.includes("'"+key+"':"),'Missing bilingual comparison: '+key);
}
for(const name of ['ARC-AGI-3D High-Level','ARC-AGI-3D Native']){
  assert.ok(homepage.replace(/<[^>]+>/g,'').includes(name));
  assert.ok(pages.get('guide.html').includes(name));
}
assert.doesNotMatch(homepage+appSource,/eval-evidence|eval\.checks\.|预览版验证范围|Preview checks|SHA256SUMS|release-status|release-note|语义控制|Semantic|G1\s*\/\s*F/);
{
  const heroLinks=homepage.match(/<div id="hero-resource-links"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(heroLinks,'Missing homepage resource links');
  assert.doesNotMatch(heroLinks,/#v2|MuJoCo/);
  const buttons=[...heroLinks.matchAll(/<a\b[^>]*>/g)].map(([tag])=>attributes(tag));
  const manuscript=fs.readFileSync(path.join(root,'ARC-AGI-3D.pdf'));
  assert.deepEqual(buttons.map(a=>a.href),[
    'https://huggingface.co/datasets/Tulirous/ARC-AGI-3D',
    'https://github.com/Tulirous/ARC-AGI-3D',
    'https://arxiv.org/abs/2612.28817'
  ]);
  assert.equal(buttons[1].href,release.repository);
  assert.equal(buttons[2].href,release.paper);
  assert.equal(buttons[2].type,undefined);
  assert.ok(buttons.every(a=>a.target==='_blank' && a.rel.includes('noopener')));
  assert.deepEqual([...heroLinks.matchAll(/<img\b[^>]*>/g)].map(([tag])=>attributes(tag).src),
    ['assets/links/hugging-face.svg','assets/links/github.svg']);
  assert.match(heroLinks,/data-i18n="hero.paper">Paper \(PDF\)/);
  assert.ok(appSource.includes("'hero.paper':'论文（PDF）'"));
  assert.equal(manuscript.subarray(0,5).toString(),'%PDF-');
}
assert.doesNotMatch(appSource.slice(appSource.indexOf('function renderRelease('),appSource.indexOf('function publishedRows(')),/#v2|MuJoCo/);
for(const label of ['高层控制赛道','原生控制赛道','双视角观察、离散导航与交互','底盘运动、关节目标与夹爪控制']){
  assert.ok(appSource.includes(label),label);
}
for(const [metric,symbol] of [['goalfin','Goal<sub>fin</sub>'],['u','U'],['energy','E']]){
  const key='flow.'+metric+'.title';
  assert.ok(homepage.includes('>'+symbol+'</span><span data-i18n="'+key+'"') && appSource.includes("'"+key+"':"),key);
}
for(const label of ['高层控制赛道','原生控制赛道'])assert.ok(pages.get('guide.html').includes(label));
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
const heroTag=homepage.match(/<video\b[^>]*\bid="hero-video"[^>]*>/)?.[0];assert.ok(heroTag);
const heroAttributes=attributes(heroTag);
assert.equal(heroAttributes.src,undefined);
assert.equal(heroAttributes.preload,'none');
assert.equal(heroAttributes.poster,undefined);
assert.equal(heroAttributes['data-src'],undefined);
function checkHero(lang,dir){
  const heroRoot=path.join(root,dir);
  const hero=JSON.parse(fs.readFileSync(path.join(heroRoot,'manifest.json'),'utf8'));
  exactKeys(hero,['schema','language','renderer','capture','width','height','duration_seconds','fps','encoded_frames','speed','audio','codec','pixel_format','scope','robots','segments','movie','poster','labels'],'hero motion manifest');
  assert.equal(hero.schema,'arc-hero-motion-v4');
  assert.deepEqual(hero.capture,{width:3072,height:1728,samples:2,intermediate:'PNG',
    offline_bundle_sha256:'625be2cd682084aaa6b9de854f201ce7d4aafac06f108f813f4ec48497c20212'});
  assert.equal(hero.language,lang);
  exactKeys(hero.renderer,['revision','shader_bundle_sha256','light_atlas_sha256'],'hero renderer');
  assert.equal(hero.renderer.revision,180);
  assert.equal(hero.renderer.shader_bundle_sha256,'3185a05ecae384e68b9645c75089df4ecf87156bf3ea5ea4b627b932ba126656');
  assert.deepEqual(Object.keys(hero.renderer.light_atlas_sha256),catalog.map(row=>row.id));
  for(const {id} of catalog){
    const light=fs.readFileSync(path.join(root,'assets/light',id.toLowerCase()+'.png'));
    assert.equal(createHash('sha256').update(light).digest('hex'),hero.renderer.light_atlas_sha256[id]);
  }
  // Match the reviewed shot list and source records for both languages.
  assert.equal(createHash('sha256').update(JSON.stringify(hero.segments)).digest('hex'),'a0710aad427134c5398af962648dd0ce74e3f74fbdc87afb3148380a66aa3ee0');
  const format={width:2560,height:1440,duration_seconds:38,fps:25,encoded_frames:950,
    speed:'variable',audio:false,codec:'H.264',pixel_format:'yuv420p',labels:false};
  for(const [key,value] of Object.entries(format))assert.equal(hero[key],value,`hero motion: unexpected ${key}`);
  assert.ok(typeof hero.scope==='string'&&hero.scope.length>0);
  assert.deepEqual(hero.robots,['quanta_x1','g1','alohamini2']);
  assert.deepEqual(hero.segments.map(s=>s.scene),['RF02','RF02','RF02','RF02','RF02','RF01','RF01','RF11','RF11','RF03','RF03','RF02','RF02','RF10','RF10']);
  const g1Actions=['approach_shutter','press_outside_button','reach_for_chair','move_and_release_chair'];
  assert.deepEqual(hero.segments.filter(s=>s.robot==='g1').map(s=>s.operation),g1Actions);
  assert.equal(hero.segments[4].operation,'extinguish_fire');
  assert.equal(hero.segments.at(-1).operation,'release_ball_into_basket');
  let next=0;
  for(const segment of hero.segments){
    exactKeys(segment,['scene','robot','operation','first_frame','frames','source_sha256'],'hero segment');
    assert.equal(segment.robot,g1Actions.includes(segment.operation)?'g1':segment.operation==='push_produce_cart'?'alohamini2':'quanta_x1');
    assert.match(segment.source_sha256,/^[0-9a-f]{64}$/);
    assert.equal(segment.first_frame,next);
    assert.ok(Number.isInteger(segment.frames)&&segment.frames>0);
    next+=segment.frames;
  }
  assert.equal(next,hero.encoded_frames);
  assert.equal(next/hero.fps,hero.duration_seconds);
  for(const [kind,name] of [['movie','arc-robots-hero.mp4'],['poster','arc-robots-hero.jpg']]){
    exactKeys(hero[kind],['file','sha256','bytes'],`hero ${kind}`);assert.equal(hero[kind].file,name);
    const file=path.join(heroRoot,name);assert.ok(fs.lstatSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink());
    const bytes=fs.readFileSync(file);assert.ok(bytes.length>0&&bytes.length<=(kind==='movie'?26*1024*1024:600*1024));
    assert.equal(bytes.length,hero[kind].bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),hero[kind].sha256);
    if(kind==='movie')assert.equal(bytes.subarray(4,8).toString(),'ftyp');else assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff');
  }
  const expected=['arc-robots-hero.jpg','arc-robots-hero.mp4','manifest.json'];
  if(lang==='zh')expected.push('en');
  assert.deepEqual(fs.readdirSync(heroRoot).sort(),expected.sort());
  assert.deepEqual([Number(heroAttributes.width),Number(heroAttributes.height)],[hero.width,hero.height]);
  for(const [attr,key] of [['src','movie'],['poster','poster']]){
    assert.equal(heroAttributes[`data-${attr}-${lang}`],`${dir}/${hero[key].file}?v=${hero[key].sha256.slice(0,10)}`);
  }
  return hero;
}
const zhHero=checkHero('zh','assets/hero-motion');
const enHero=checkHero('en','assets/hero-motion/en');
assert.deepEqual(enHero.segments,zhHero.segments);
for(const asset of ['movie','poster'])assert.notEqual(enHero[asset].sha256,zhHero[asset].sha256);
for(const flag of ['muted','loop','playsinline'])assert.match(heroTag,new RegExp(`\\s${flag}(?=\\s|>)`));
assert.doesNotMatch(heroTag,/\scontrols(?=\s|>)/);
// Share the publication boundary parser with the tracked-tree check. It checks
// the GLB JSON/BIN contents, not just the extension or manifest claims.
const python=process.env.PYTHON || (process.platform==='win32'?'py':'python3');
const previews=spawnSync(python,[...(python==='py'?['-3']:[]),path.join(root,'../scripts/check_public_tree.py'),'--scene-previews-only'],{encoding:'utf8'});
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
for(const [track,entries] of Object.entries(release.leaderboards)){
  assert.ok(['g1','mini2'].includes(track));
  for(const item of entries){
    assert.equal(item.verified,true);
    assert.ok(item.model&&item.protocol&&item.report);
    assert.ok(Number.isFinite(item.score));
    if(track==='mini2')assert.ok(['AlohaMini2','Quanta X1 Pro/G'].includes(item.robot),'Native entries must specify the robot');
  }
}
if(process.argv.includes('--release')){assert.equal(release.status,'published','Full release acceptance must precede public deployment');for(const field of ['repository','runtime','paper','submission','citation'])assert.ok(release[field],`Missing confirmed ${field}`);for(const track of ['g1','mini2']){assert.equal(release.tracks[track].status,'published');assert.ok(release.tracks[track].version);}}
console.log(`Site checks passed: ${catalog.length*4} task configurations, 440 RF03 replay samples, two control levels, ${distinctMovies.size-1} Native rollouts and a ${rollouts.preview.frames/rollouts.fps}-second preview, two tracks, 12 visual scene previews, ${motion.clips.length} motion clips and a 3×4 composite with verified media hashes, valid local resources${process.argv.includes('--release')?', published metadata':''}.`);

// Cross-check the revised study with the public G1/F tables. Coverage uses
// eligible text pairs only. Terminal goals and completion use every pair.
{
  const study=JSON.parse(fs.readFileSync(path.join(root,'study-data.json'),'utf8'));
  exactKeys(study,['schema','source','models','humans','switching'],'study');
  assert.equal(study.schema,'arc-study-v1');
  exactKeys(study.source,['sha256'],'study source');
  assert.match(study.source.sha256,/^[0-9a-f]{64}$/);
  const {models}=study;
  assert.equal(models.length,10);
  assert.deepEqual(models.map(m=>m.id),paper.rows.map(r=>r.id),'Study order must match the public results');
  assert.deepEqual(study.humans,[231,220,203,192]);
  const sum=values=>values.reduce((a,b)=>a+b,0);
  assert.equal(sum(study.humans),paper.human_reference.completed);
  assert.deepEqual(study.switching,{'astra-h0':26.26,'codex-astra':6.72,'vista-astra':10.87,'continual-astra':14.23});
  assert.deepEqual(Object.keys(study.switching).sort(),[...analysis.transfer.display_ids].sort());
  assert.deepEqual(models.map(m=>m.pairs),[48,48,48,47,47,48,48,47,48,23]);
  assert.equal(sum(models.map(m=>m.pairs)),452);
  const twoDecimals=x=>Number.isFinite(x)&&x===Math.round(100*x)/100;
  let points=0;
  for(const [i,m] of models.entries()){
    const ref=paper.rows[i],label=m.id;
    exactKeys(m,['id','pairs','standard','abstract','goals','matched','transfer','shared','savings','events'],label);
    for(const condition of ['standard','abstract']){
      const curve=m[condition];
      assert.ok(Array.isArray(curve)&&curve.length===151,label+' '+condition+' needs R1–R150 and the endpoint');
      for(const [j,value] of curve.entries()){
        assert.ok(twoDecimals(value)&&value>=0&&value<=100&&(!j||value>=curve[j-1]),
          label+' '+condition+' invalid cumulative coverage at index '+j);
        points++;
      }
    }
    for(const [field,length,limit] of [['goals',2,176],['matched',4,48],['transfer',4,24],['shared',2,Infinity],['events',7,24]]){
      const counts=m[field];
      assert.ok(Array.isArray(counts)&&counts.length===length&&counts.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=limit),
        label+' invalid counts in '+field);
    }
    const [both,onlyStandard,onlyAbstract]=m.matched;
    assert.equal(sum(m.matched),ref.standard.evaluated,label+' instruction pairs');
    assert.equal(both+onlyStandard,ref.standard.completed,label+' standard completions');
    assert.equal(both+onlyAbstract,ref.abstract.completed,label+' abstract completions');
    const [same,gained,lost]=m.transfer;
    const levels=analysis.difficulty.rows.find(r=>r.id===label).completed;
    const comparison=analysis.transfer.rows.find(r=>r.id===label);
    assert.equal(sum(m.transfer),ref.transfer_target_l3.evaluated,label+' L3 pairs');
    assert.equal(same+lost,levels[2],label+' independent L3');
    assert.equal(same+lost,comparison.independent_l3);
    assert.equal(same+gained,comparison.after_l2_l3);
    assert.equal(same+gained,ref.transfer_target_l3.completed,label+' L3 after L2');
    const [pairs,nodes]=m.shared;
    assert.ok(pairs<=24&&nodes>=pairs&&(pairs===0)===(nodes===0),label+' shared L3 sample');
    assert.ok(Array.isArray(m.savings)&&m.savings.length===2&&m.savings.every(x=>nodes?twoDecimals(x)&&x<=100:x===null),
      label+' action/energy savings require shared nodes and can be negative');
    // Reporting and responding are separate outcomes. A response need not follow a report.
    const [triggered,reported,responded,resolved,finished,prevented,preventedAndFinished]=m.events;
    assert.ok(triggered+prevented<=24&&reported<=triggered&&responded<=triggered&&resolved<=triggered,
      label+' L4 event counts exceed eligible trials');
    assert.ok(finished<=resolved&&preventedAndFinished<=prevented,label+' invalid L4 completion counts');
    assert.equal(finished+preventedAndFinished,levels[3],label+' L4 completions');
  }
  assert.equal(points,3020);
  const totals=field=>models[0][field].map((_,i)=>sum(models.map(m=>m[field][i])));
  assert.deepEqual(totals('matched'),[67,28,14,371]);
  assert.deepEqual(totals('transfer'),[19,11,7,203]);
  assert.deepEqual(totals('shared'),[77,216]);
  assert.deepEqual(totals('goals'),[482,449]);
  assert.deepEqual(totals('events'),[231,60,54,19,3,2,1]);
  const byId=Object.fromEntries(models.map(m=>[m.id,m]));
  const vista=byId['vista-astra'];
  assert.deepEqual([vista.standard[0],vista.standard[19],vista.standard[150]],[2.17,63.59,88.67]);
  assert.deepEqual([vista.abstract[0],vista.abstract[19],vista.abstract[150]],[0.26,67.29,88.21]);
  assert.deepEqual(byId['claude-code-opus'].abstract.slice(-2),[51.57,52.63],'R150 and endpoint differ');
  assert.deepEqual(byId['codex-astra'].goals,[95,93]);
  assert.deepEqual(byId['fable-h0'].goals,[41,47]);
  assert.deepEqual(vista.goals,[113,99]);
  assert.deepEqual(vista.matched,[19,6,0,23]);
  assert.deepEqual(vista.transfer,[8,4,0,12]);
  assert.deepEqual(vista.shared,[20,71]);
  assert.deepEqual(vista.savings,[17.21,17.75]);
  assert.deepEqual(byId['deepseek-h0'].savings,[-54.39,-38.9]);
  assert.deepEqual(byId['continual-astra'].events,[23,5,3,0,0,1,1]);
  console.log('Study checks passed: 10 configurations, 3,020 coverage points and paired G1/F results.');
}
