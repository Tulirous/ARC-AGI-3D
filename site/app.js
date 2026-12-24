import {initStudy} from './study.js?v=paper-17a';
import {instructions,interactions} from './instructions.js?v=hri1';
import {initRollouts} from './rollouts.js?v=2';
import {initReplay} from './engine.js';
import {createPaperCharts, validPaperResults} from './paper-charts.js?v=paper-17a';
import {createAppendixCharts} from './appendix-charts.js?v=paper-17a';
const zh = {
  'engine.intro':'看 AlohaMini2 如何夹住 T 恤，把它从架上拉下来，再松开夹爪。刚性夹指通过接触和摩擦带动布料，衣物网格的每个顶点都能自由移动。',
  'engine.contact':'布料如何变形',
  'engine.ipc':'IPC 处理布料自身的接触以及与静态支撑面的接触。运动夹爪与衣物之间采用 MuJoCo 的常规接触约束。',
  'engine.step':'一条指令如何执行',
  'engine.rate':'这段演示的控制频率为 50 Hz，每条指令持续 20 毫秒。RF03 在此期间计算 8 个 2.5 毫秒的物理子步，刚体场景则计算 10 个 2 毫秒的子步。',
  'engine.grasp':'夹住','engine.lift':'抬起','engine.hold':'悬持','engine.release':'松开',
  'engine.controls':'控制步','engine.substeps':'物理子步','engine.height':'最低点离地',
  'engine.replay':'RF03 仿真回放','engine.caption':'机器人从架子旁开始操作。蓝色标出 T 恤，离地高度取每帧衣物网格最低的顶点。',
  "demo.label": "展示版 · 试玩不计分",
  "results.overall": "总计 · 120",

  'nav.scenes':'场景','nav.demo':'试玩',
  'versions.language':'语言','versions.type':'指令类型','versions.standard':'普通指令','versions.abstract':'抽象指令',
  'demo.title':'亲手试一试。','demo.intro':'用高层控制操纵 Unitree G1，体验 48 项基准任务和 24 关新增的人机交互任务。L5 需要与人协作，L6 还要应对干扰。所有试玩均不计分。',
  'demo.social':'人机交互','demo.L5':'L5 · 协作','demo.L6':'L6 · 协作与干扰','demo.reply':'点击选项或按对应的数字键回复。',
  'demo.choose':'选择场景','demo.level':'关卡难度','demo.launch':'开始试玩',
  'demo.keys':'WASD 移动 · Q/E 转向 · C 切换视角 · F 交互 · R 重开',
  'demo.help':'点击后将在新标签页打开仿真站。可使用键盘或画面下方的按钮操作。',
  'demo.hriHelp':'L5 和 L6 会在新标签页打开 HTTP 试玩站，连接未加密。可使用键盘或屏幕按键操作。',
  'explore.title':'走进三维场景','explore.choose':'选择场景','explore.top':'俯视','explore.reset':'重置','explore.fullscreen':'全屏','explore.start':'探索三维场景','explore.preview':'静态模型 · 无仿真',
  'explore.auto':'自动','explore.eco':'节能','explore.detail':'精细','explore.closeup':'近景','explore.release':'关闭 3D',
  skip:'跳转到正文','nav.benchmark':'基准','nav.evaluate':'评测','nav.results':'结果','nav.docs':'文档',
  'hero.title':'从抽象目标，<br>到实际行动。','hero.lead':'在三维环境中，智能体能否从抽象目标出发完成任务？在高层控制和原生控制两条赛道上，对比普通指令与抽象指令下的任务执行。',
  'hero.paper':'论文（PDF）',
  'world.library':'RF02 · 公共图书馆','world.hotel':'RF04 · 酒店客房','world.kitchen':'RF08 · 家庭厨房','world.parcel':'RF12 · 快递服务站',
  'stats.scenes':'日常场景','stats.tasks':'任务','stats.instructions':'指令抽象程度','stats.controls':'机器人控制层级',
  'flow.title':'论文评测流程 · 高层控制',
  'flow.goal.title':'接收目标','flow.goal.text':'读取普通指令或抽象指令，从两个视角观察初始场景。',
  'flow.plan.title':'分解目标','flow.plan.text':'根据指令和场景线索，判断还需查明哪些信息、采取哪些步骤。',
  'flow.loop.title':'观察与行动','flow.loop.text':'每次决策最多提交五个动作，根据画面和交互反馈调整下一步。','flow.loop.repeat':'在回合中持续循环',
  'flow.score.title':'判定任务完成','flow.score.text':'回合结束前满足任务完成条件即为成功。主要指标是任务完成率。',
  'flow.metrics':'回合诊断指标 · 论文图 2、图 3',
  'flow.goalfin.title':'终局里程碑进度','flow.goalfin.text':'回合结束时仍然满足的里程碑占全部里程碑的比例。',
  'flow.u.title':'流程覆盖率','flow.u.text':'在首轮、第 20 轮和终局，统计智能体公开输出累计提及的参考步骤比例。',
  'flow.energy.title':'能量预算','flow.energy.text':'初始能量为 100。移动、受阻和无效交互消耗能量，首次达成里程碑可补充能量。能量耗尽即失败。',
  'actions.title':'<span>两种指令，</span><span>两套控制层级。</span>','actions.intro':'基准涵盖 5 个领域、12 个场景。每个场景设有 L1–L4 四项任务。同一任务的普通指令和抽象指令共用相同的初始状态与成功条件。',
  'instructions.title':'指令的抽象程度','instructions.context':'图书馆还书示例 · 论文图 1',
  'instructions.standard':'普通指令','instructions.standard.example':'“把还书车上的书放回书架。”','instructions.standard.note':'指令直接点明要操作的物品和放置地点。',
  'instructions.abstract':'抽象指令','instructions.abstract.example':'“还书。”','instructions.abstract.note':'指令只给出目标，智能体需要观察场景，推断书该放在哪里。',
  'controls.title':'机器人控制层级','controls.context':'两条赛道均支持 48 项任务的普通和抽象指令，共 96 个变体。',
  'actions.high.title':'高层控制赛道','actions.high.focus':'双视角观察、离散导航与交互',
  'actions.high.description':'通过头部相机和可切换的第三人称视角引导 Unitree G1。发出交互指令时，环境根据机器人的位置和朝向决定能否取书或放书。',
  'actions.high.try':'试玩高层控制',
  'actions.native.title':'原生控制赛道','actions.native.focus':'底盘运动、关节目标与夹爪控制',
  'actions.native.description':'这条赛道支持五款仿真机器人。智能体根据多路相机画面和本体感知抓取并搬运书本，竖直对齐后松开夹爪。夹爪撤离后，书本仍须稳定放在架上。',
  'actions.native.try':'观看原生控制还书回放',
  'rollouts.title':'任务回放。','rollouts.intro':'观看 60 秒合辑，或浏览 12 个场景的 48 条回放。这些原生控制演示使用了仿真真值，不计入智能体自主评测成绩。',
  'rollouts.preview':'12 个场景合辑','rollouts.choose':'按场景选择完整回放','rollouts.speed':'仿真速度','rollouts.play':'播放视频',
  'rollouts.error':'播放失败，可尝试直接打开 MP4 或选择其他回放。',

  'eval.title':'评测你的模型。',
  'eval.intro':'当前 SDK 的高层控制赛道使用 Unitree G1，原生控制赛道可选 AlohaMini2 或 Quanta X1 Pro/G。两条赛道分别排名。',
  'eval.public.title':'本地自测 · 48 局',
  'eval.public.scope':'在本地测试全部三款机器人与 24 关：RF02、RF04、RF06、RF08、RF10、RF12 各含 L1–L4，每关用普通和抽象两种英文指令各测一次。',
  'eval.public.get':'前往 Hugging Face 或 GitHub 下载 v0.1.0a5 完整自测包（ZIP · 358 MiB）、SDK 与运行包。',
  'eval.public.hf':'Hugging Face',
  'eval.public.github':'GitHub 发布页',
  'eval.public.extract':'解压后进入文件夹，运行下方命令即可离线试用 Unitree G1 的高层控制。',
  'eval.public.tracks':'原生控制请将 g1-f 换为 mini2-sdk 或 quanta-x1。',
  'eval.public.status':'需要 Ubuntu 24.04 x86_64、Python 3.12、Chrome 或 Chromium 及系统图形库。',
  'eval.public.link':'安装与模型接入',
  'eval.public.repo':'GitHub 仓库',
  'eval.official.title':'官方代测 · 96 局',
  'eval.official.scope':'无需先自测。我们会从头运行全部 12 个场景，包括 6 个公开场景和 6 个保留的奇数场景。',
  'eval.official.register':'选择高层控制或原生控制赛道和对应的机器人，填写模型版本、策略及复现步骤。',
  'eval.official.review':'项目方核对复现材料，运行环境通过验收后安排测评。',
  'eval.official.score':'全部 48 关分别用普通和抽象指令运行。榜单只采用经审核的官方成绩。',
  'eval.official.status':'GitHub 申请内容公开，请勿填写密钥或上传保密文件。',
  'eval.official.link':'申请全量代测',
  'eval.official.guide':'申请流程与计分',
  'resources.docs':'测评指南',
  'results.title':'论文实验结果。','results.intro':'在高层控制赛道上，10 种智能体配置各自独立测试了 96 个任务变体。使用普通指令时，480 局中完成了 95 局。使用抽象指令时，480 局中完成了 81 局。','results.standard':'普通指令 · 48','results.abstract':'抽象指令 · 48','results.completion':'任务完成率','results.independent':'独立测试 · 96','results.difficulty':'按难度','results.execution':'终止原因、资源用量与耗时','results.official':'官方复跑榜单',
  'paper.title':'论文与引用','paper.note':'引用信息待作者确认。','paper.citation':'引用','paper.copy':'复制','paper.pending':'等待作者确认发表信息后提供正式引用。',
  'footer.status':'发布状态'
};
let lang='en', track='g1', release={}, paperResults=null, paperAnalysis=null;
const paperCharts=createPaperCharts();
const appendixCharts=createAppendixCharts();
const params=new URLSearchParams(location.search);
const requestedLanguage=params.get('lang');
const demoLanguage=document.getElementById('demo-lang');
const demoScene=document.getElementById('demo-scene');
const demoLevel=document.getElementById('demo-level');
const socialLevels=['L5','L6'];
const collections=params.getAll('collection');
const abstractMode=collections.length===1 && collections[0]==='abstract';
document.getElementById(abstractMode?'demo-abstract':'demo-ordinary').checked=true;
function previewTasks(social){
  const poster=document.getElementById('demo-poster');
  const otherScenes=social?['rf08','rf12','rf02','rf09','rf10']:['rf10','rf01','rf03','rf04','rf02'];
  const scenes=[...new Set([demoScene.value,...otherScenes])].slice(0,5);
  poster.querySelectorAll('img').forEach((img,i)=>{
    const src=social?'assets/hri/'+scenes[i]+'.webp?v=hri1':'assets/action-stills/'+scenes[i]+'.webp?v=live4';
    if(img.getAttribute('src')!==src)img.src=src;
  });
  const name=demoScene.selectedOptions[0].dataset[lang];
  poster.setAttribute('aria-label',social?t('Human–robot interaction · '+name+' and four other scenes','人机交互画面 · '+name+'等五个场景')
    :t('Robot simulation · '+name+' and four other scenes','机器人仿真画面 · '+name+'等五个场景'));
}
function previewInstruction(){
  const social=interactions[demoScene.value][demoLevel.value];
  previewTasks(social);
  const task=demoScene.value+'-'+demoLevel.value;
  const abstract=document.getElementById('demo-abstract').checked;
  const style=abstract?t('Abstract','抽象指令'):t('Standard','普通指令');
  document.getElementById('demo-tag').textContent=task.toUpperCase()+' · '+style;
  document.getElementById('demo-instruction').textContent=instructions[task][lang][abstract?'abstract':'ordinary'];
  for(const level of socialLevels){
    document.getElementById('demo-'+level).setAttribute('aria-pressed',String(demoLevel.value===level));
  }
  const context=document.getElementById('demo-social-context');
  context.hidden=document.getElementById('demo-social-help').hidden=!social;
  context.textContent=social?social.people+t(' people · ',' 人 · ')+social[lang]:'';
}
for(const level of socialLevels){
  document.getElementById('demo-'+level).addEventListener('click',()=>{
    if(demoLevel.value===level)return;
    demoLevel.value=level;
    demoLevel.dispatchEvent(new Event('change',{bubbles:true}));
  });
}
for(const field of [demoScene,demoLevel])field.addEventListener('change',previewInstruction);
document.getElementById('demo-game').addEventListener('taskchange',previewInstruction);
for(const choice of document.querySelectorAll('input[name="demo-instruction"]')){
  choice.addEventListener('change',()=>{
    if(!choice.checked)return;
    previewInstruction();
    const url=new URL(location.href);
    url.searchParams.set('collection',choice.value);
    history.replaceState(history.state,'',url);
  });
}
if(['en','zh'].includes(requestedLanguage))lang=requestedLanguage;
else try { if(localStorage.getItem('arc-language')==='zh')lang='zh'; } catch {}
const originals=new Map([...document.querySelectorAll('[data-i18n],[data-i18n-html]')].map(el=>[el,el.innerHTML]));
const languageLinks=[...document.querySelectorAll('a[data-zh-href]')].map(a=>[a,a.href]);
const t=(en,cn)=>lang==='zh'?cn:en;
function safeLink(value){if(typeof value!=='string'||!value.trim())return null;try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function link(label,url,cls='button secondary'){const a=el('a',cls,label);a.href=url;return a;}
function setLanguage(){
  demoLanguage.value=lang;
  previewInstruction();
  for(const [a,en] of languageLinks)a.href=t(en,a.dataset.zhHref);
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title=t('ARC-AGI-3D — Task Execution from Abstract Goals','ARC-AGI-3D — 从抽象目标到实际行动');
  const description=t('ARC-AGI-3D benchmarks task execution across 12 simulated 3D scenes and 48 tasks with Standard and Abstract instructions on the High-Level and Native tracks.','ARC-AGI-3D 在 12 个三维仿真场景中设置 48 项任务，提供普通与抽象两种指令，以及高层控制和原生控制两条赛道。');
  document.querySelector('meta[name="description"]').content=description;
  document.querySelector('meta[property="og:title"]').content=document.title;
  document.querySelector('meta[property="og:description"]').content=description;
  for(const [selector,en,cn] of [
    ['.site-header nav','Main navigation','主导航'],
    ['.board-tabs','Leaderboard track','排行榜赛道'],
    ['.result-metrics','Completion metric','完成率统计口径']
  ])document.querySelector(selector).setAttribute('aria-label',t(en,cn));
  const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);
for(const [node,original] of originals){const key=node.dataset.i18n||node.dataset.i18nHtml;if(lang==='en')node.innerHTML=original;else if(zh[key]){if(node.dataset.i18nHtml)node.innerHTML=zh[key];else node.textContent=zh[key];}}document.getElementById('language').textContent=lang==='en'?'中文':'EN';document.getElementById('language').setAttribute('aria-label',t('Switch to Chinese','切换至英文'));renderRelease();renderBoard();try{localStorage.setItem('arc-language',lang);}catch{}}
function renderRelease(){
  // Keep all three links available before the release metadata arrives.
  const paper=safeLink(release.paper) || document.getElementById('hero-paper').href;
  document.querySelector('[data-i18n="paper.note"]').hidden=Boolean(release.citation);
  const links=document.getElementById('resource-links');links.replaceChildren(link(t('Evaluation guide','测评指南'),`guide.html?lang=${lang}`));for(const [field,label,cn] of [['repository','GitHub repository','GitHub 仓库'],['runtime','Runtime download','运行包下载'],['submission','Submit for evaluation','申请正式测评']]){const url=safeLink(release[field]);if(url)links.append(link(t(label,cn),url));}
  const readPaper=link(t('Read the paper','阅读论文'),paper,'button primary');
  readPaper.target='_blank';
  readPaper.rel='noopener noreferrer';
  const paperPdf=safeLink(release.paper_pdf);
  const paperLinks=[readPaper];
  if(paperPdf && paperPdf!==paper){
    const pdfLink=link('PDF',paperPdf,'button secondary');
    pdfLink.target='_blank';
    pdfLink.rel='noopener noreferrer';
    paperLinks.push(pdfLink);
  }
  document.getElementById('paper-link').replaceChildren(...paperLinks);
  const citation=typeof release.citation==='string'?release.citation:null;const copy=document.getElementById('copy-citation');copy.disabled=!citation;document.querySelector('.citation-panel').hidden=!citation;document.getElementById('citation-text').textContent=citation||t('Citation pending author-confirmed publication metadata.','等待作者确认发表信息后提供正式引用。');for(const a of document.querySelectorAll('a[href^="guide.html"]')){const [path,hash]=a.getAttribute('href').split('#');a.href=`guide.html?lang=${lang}${hash?'#'+hash:''}`;}}
// The v1 metadata uses the original robot names as its two board keys.
function publishedRows(key){
  const entries=release.leaderboards?.[key];
  return (Array.isArray(entries)?entries:[]).filter(row=>
    row?.verified===true && typeof row.model==='string' && typeof row.protocol==='string'
    && Number.isFinite(row.score) && safeLink(row.report)
    && (key==='g1' || ['AlohaMini2','Quanta X1 Pro/G'].includes(row.robot)));
}
function renderBoard(){
  document.querySelector('.official-results').hidden=!['g1','mini2'].some(key=>publishedRows(key).length);
  const board=document.getElementById('board');
  board.setAttribute('aria-labelledby',`tab-${track}`);
  board.replaceChildren();
  const rows=publishedRows(track);
  if(!rows.length){
    const box=el('div','empty-board');
    box.append(el('p','',t('No official entries published yet.','官方成绩待发布。')));
    board.append(box);
    return;
  }
  const wrap=el('div','board-table-wrap'),table=el('table','board-table');
  const thead=el('thead'),head=el('tr'),body=el('tbody');
  for(const label of [t('Model','模型'),t('Robot','机器人'),t('Score','分数'),t('Protocol','协议'),t('Evidence','证据')]){
    head.append(el('th','',label));
  }
  thead.append(head);
  for(const r of rows){
    const row=el('tr');
    row.append(el('td','',r.model),el('td','',track==='g1'?'Unitree G1':r.robot),el('td','',String(r.score)),el('td','',r.protocol));
    const report=el('td');
    report.append(link(t('Verified report','验证报告'),safeLink(r.report),''));
    row.append(report);
    body.append(row);
  }
  table.append(thead,body);
  wrap.append(table);
  board.append(wrap);
}
demoLanguage.addEventListener('change',()=>{
  if(demoLanguage.value!==lang)document.getElementById('language').click();
});
document.getElementById('language').addEventListener('click',()=>{lang=lang==='en'?'zh':'en';setLanguage();});
for(const button of document.querySelectorAll('[data-track]'))button.addEventListener('click',()=>{track=button.dataset.track;for(const b of document.querySelectorAll('[data-track]'))b.setAttribute('aria-selected',b===button?'true':'false');renderBoard();});
document.getElementById('copy-citation').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(release.citation);document.getElementById('copy-status').textContent=t('Citation copied.','引用已复制。');}catch{document.getElementById('copy-status').textContent=t('Select and copy the citation above.','请选中并复制上方引用。');}});
// Settle the initial anchor after charts and fonts load unless the visitor has moved on.
const initialSection=document.URL.split('#')[1];
let alignSection=['demo','study','leaderboard','rollouts','explore','evaluate'].includes(initialSection);
if(alignSection){
  for(const event of ['wheel','pointerdown','touchstart','keydown']){
    window.addEventListener(event,()=>{alignSection=false;},{once:true,passive:true});
  }
}
setLanguage();
initReplay();
initRollouts();
try{
  const response=await fetch('release.json?v=arxiv-2612-28817');if(!response.ok)throw Error('Unavailable release metadata');
  const data=await response.json();if(data?.schema!=='arc-public-site-v1')throw Error('Invalid release metadata');
  release=data;setLanguage();
}catch{
  release={};setLanguage();
}
try{
  const response=await fetch('paper-results.json');if(!response.ok)throw Error();
  const data=await response.json();if(!validPaperResults(data))throw Error();
  paperResults=data;paperCharts.update(paperResults,paperAnalysis);
}catch{paperResults=null;}

try{
  const response=await fetch('paper-analysis.json');if(!response.ok)throw Error();
  paperAnalysis=await response.json();
}catch{paperAnalysis=null;}
paperCharts.update(paperResults,paperAnalysis);
try{
  const response=await fetch('paper-appendix.json');if(!response.ok)throw Error();
  appendixCharts.update(paperResults,await response.json());
}catch{appendixCharts.update(paperResults,null);}
if(paperResults && paperAnalysis){
  try{
    const response=await fetch('study-data.json');
    if(!response.ok)throw Error('Missing study data');
    initStudy(await response.json(),paperResults,paperAnalysis);
  }catch(error){console.warn('Study charts unavailable',error);}
}
if(alignSection)document.fonts.ready.then(()=>{
  if(!alignSection || !document.URL.endsWith('#'+initialSection))return;
  if(initialSection==='explore'){
    // Tall charts and the translated rollout picker can still change the
    // anchor's position after fonts are ready. Stop as soon as the visitor
    // interacts, including a normal scroll or a keyboard shortcut.
    const title=document.getElementById('explore-title');
    const align=()=>{
      if(alignSection && location.hash==='#explore')title.scrollIntoView({block:'start',behavior:'instant'});
    };
    requestAnimationFrame(align);
    if('ResizeObserver' in window){
      const observer=new ResizeObserver(align);
      observer.observe(document.querySelector('main'));
      setTimeout(()=>{
        observer.disconnect();
        if(title.getBoundingClientRect().top<document.querySelector('.site-header').getBoundingClientRect().bottom)align();
      },1200);
    }
    return;
  }
  const player=document.getElementById('demo-game');
  const target=initialSection==='demo' && player.dataset.mode!=='idle'
    ?player:document.getElementById(initialSection);
  target.scrollIntoView({behavior:'instant'});
});
