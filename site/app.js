import {initStudy} from './study.js';
import {instructions} from './instructions.js';
import {initRollouts} from './rollouts.js';
import {initReplay} from './engine.js';
import {createPaperCharts, validPaperResults} from './paper-charts.js';
import {createAppendixCharts} from './appendix-charts.js';
const zh = {
  'engine.intro':'看 AlohaMini2 如何夹住 T 恤，把它从架上拉下来，再松开夹爪。刚性夹指通过接触和摩擦带动布料，衣物网格的每个顶点都能自由移动。',
  'engine.contact':'布料如何变形',
  'engine.ipc':'IPC 处理布料自身的接触以及与静态支撑面的接触。运动夹爪与衣物之间采用 MuJoCo 的常规接触约束。',
  'engine.step':'一条指令如何执行',
  'engine.rate':'控制频率为 50 Hz，每步持续 20 毫秒。RF03 在这段时间内计算 8 个 2.5 毫秒的物理子步，刚体场景则计算 10 个 2 毫秒的子步。',
  'engine.grasp':'夹住','engine.lift':'抬起','engine.hold':'悬持','engine.release':'松开',
  'engine.controls':'控制步','engine.substeps':'物理子步','engine.height':'最低点离地',
  'engine.replay':'RF03 仿真回放','engine.caption':'机器人从架子旁开始操作。蓝色标出 T 恤，离地高度取每帧衣物网格最低的顶点。',
  "demo.label": "网页试玩",
  "results.overall": "总计 · 120",

  'nav.scenes':'场景','nav.demo':'试玩',
  'versions.language':'语言','versions.type':'指令类型','versions.standard':'普通指令','versions.abstract':'抽象指令',
  'demo.title':'亲手试一试。','demo.intro':'在 MuJoCo 中试玩 G1/F 语义控制版。普通指令写明具体要求，抽象指令留出更多细节让你推断。中英文均可试玩，不计入评测成绩。',
  'demo.choose':'选择场景','demo.level':'关卡难度','demo.launch':'开始试玩',
  'demo.keys':'WASD 移动 · Q/E 转向 · C 切换视角 · F 交互 · R 重开',
  'demo.help':'点击后将在当前标签页打开 HTTP 仿真站。可使用键盘或画面下方的按钮操作。',
  'explore.title':'走进三维场景','explore.choose':'选择场景','explore.top':'俯视','explore.reset':'重置','explore.fullscreen':'全屏','explore.start':'探索三维场景','explore.preview':'静态模型 · 无仿真',
  skip:'跳转到正文','nav.benchmark':'基准','nav.evaluate':'SDK','nav.results':'结果','nav.docs':'文档',
  'hero.title':'从抽象目标，<br>到实际行动。','hero.lead':'从普通指令到抽象指令，智能体能推断出多少信息？在语义控制版和原生控制版中，分别观察它如何理解任务、执行动作。',
  'hero.watch':'观看回放','hero.compare':'对比指令与控制',
  'world.library':'RF02 · 公共图书馆','world.hotel':'RF04 · 酒店客房','world.kitchen':'RF08 · 家庭厨房','world.parcel':'RF12 · 快递服务站',
  'stats.scenes':'日常场景','stats.tasks':'任务配置','stats.instructions':'指令抽象程度','stats.controls':'控制层级',
  'flow.title':'论文评测流程。',
  'flow.goal.title':'接收目标','flow.goal.text':'从具体或抽象的任务指令与初始场景出发。',
  'flow.plan.title':'首轮规划','flow.plan.text':'在首轮输出中说明所需步骤，自主决定如何推进任务。',
  'flow.loop.title':'观察与行动','flow.loop.text':'获取信息、执行动作，再次观察，根据场景变化持续调整。','flow.loop.repeat':'在回合中持续循环',
  'flow.score.title':'记录与评分','flow.score.text':'记录任务完成状态、终止原因和过程轨迹，再计算过程诊断指标。',
  'flow.metrics':'过程诊断指标',
  'flow.t.title':'任务进度','flow.t.text':'完成时为 100 分，未完成时按进度计分。',
  'flow.u.title':'首轮步骤覆盖','flow.u.text':'首轮输出提及的参考必要步骤比例。',
  'flow.c.title':'视角时间一致性','flow.c.text':'有效游戏时间中，使用任务相关相机的比例。',
  'actions.title':'<span>两种指令，</span><span>两套控制层级。</span>','actions.intro':'指令的抽象程度决定智能体需要推断什么，控制层级决定它如何执行。两个维度可以独立选择，每个任务共有四种组合。',
  'instructions.title':'指令的抽象程度','instructions.context':'RF02-L2 · 图书馆还书示例',
  'instructions.standard':'普通指令','instructions.standard.example':'“将还书车上的书放回到书架”','instructions.standard.note':'指令直接点明要操作的物品和放置地点。',
  'instructions.abstract':'抽象指令','instructions.abstract.example':'“还书”','instructions.abstract.note':'指令只给出目标，智能体需要观察场景，推断书该放在哪里。',
  'controls.title':'控制层级','controls.context':'两版均支持普通指令和抽象指令。',
  'actions.high.title':'语义控制版','actions.high.focus':'场景理解、规则推理、任务规划与高层交互',
  'actions.high.description':'智能体走到书旁，拿起书，再送到对应的书架。在 G1/F 中，智能体按 F 发起交互，环境根据当前位置和物体状态执行拿取或放置。',
  'actions.high.try':'试玩 G1/F 语义控制版',
  'actions.native.title':'原生控制版','actions.native.focus':'自主决策、运动控制、物理接触与精细操作',
  'actions.native.description':'智能体移动底盘，伸出机械臂，闭合夹爪，再把书送上书架并松开。接触位置和摩擦力会影响抓取是否稳固。',
  'actions.native.try':'观看原生控制版还书回放',
  'rollouts.title':'任务回放。','rollouts.intro':'先看 55 秒合辑，或从 11 个场景中选择一条完整回放。44 条影片都记录了机器人从初始位置到完成任务的过程。',
  'rollouts.preview':'11 个场景合辑','rollouts.choose':'按场景选择完整回放','rollouts.speed':'仿真速度','rollouts.play':'播放视频',
  'rollouts.error':'播放失败，可尝试直接打开 MP4 或选择其他回放。',

  'eval.title':'试用 SDK 预览版。','eval.intro':'现在可以在本地查看两条赛道的协议、生成运行计划。公开运行包与正式提交入口尚未开放。',
  'eval.step1title':'安装客户端','eval.step1':'用 Python 3.10 或更高版本创建虚拟环境。','eval.step2title':'检查本机环境','eval.step2':'运行 arc-eval doctor，查看本机环境信息。','eval.step3title':'生成评测计划','eval.step3':'用 arc-eval matrix 查看计划，无需启动仿真。','eval.step4title':'准备策略','eval.step4':'查阅 G1/F 或 Mini2 接口，记录模型与策略版本。',
  'resources.title':'测评指南','resources.docs':'阅读文档',
  'results.title':'论文实验结果。','results.intro':'智能体如何把抽象目标变成实际行动？论文用 10 种配置，在 G1/F 语义控制下分别用普通和抽象指令测试同一组 48 个任务。原生控制另用动作回放验证。','results.standard':'普通指令 · 48','results.abstract':'抽象指令 · 48','results.completion':'任务完成率','results.independent':'独立条件 · 96','results.table':'查看完整结果表','results.protocol':'论文表 2、5、6 · 冻结 G1/F · 种子 42 · 各条件运行一次。总计含 96 个独立条件和 24 个迁移目标 L3。','results.official':'官方复跑榜单',
  'paper.title':'论文与引用','paper.note':'论文链接与引用信息待作者确认。','paper.citation':'引用','paper.copy':'复制','paper.pending':'等待作者确认发表信息后提供正式引用。',
  'footer.status':'发布状态'
};
let lang='en', track='g1', release={}, releaseFailed=false, paperResults=null, paperAnalysis=null;
const paperCharts=createPaperCharts();
const appendixCharts=createAppendixCharts();
const params=new URLSearchParams(location.search);
const requestedLanguage=params.get('lang');
const demoLanguage=document.getElementById('demo-lang');
const demoScene=document.getElementById('demo-scene');
const demoLevel=document.getElementById('demo-level');
const collections=params.getAll('collection');
const abstractMode=collections.length===1 && collections[0]==='abstract';
document.getElementById(abstractMode?'demo-abstract':'demo-ordinary').checked=true;
function previewTasks(){
  const poster=document.getElementById('demo-poster');
  const scenes=[...new Set([demoScene.value,'rf10','rf01','rf03','rf04','rf02'])].slice(0,5);
  poster.querySelectorAll('img').forEach((img,i)=>{
    const src='assets/action-stills/'+scenes[i]+'.webp';
    if(img.getAttribute('src')!==src)img.src=src;
  });
  const name=demoScene.selectedOptions[0].dataset[lang];
  poster.setAttribute('aria-label',t('Robot task replays · '+name+' and four other scenes','机器人任务回放 · '+name+'等五个场景'));
}
function previewInstruction(){
  previewTasks();
  const task=demoScene.value+'-'+demoLevel.value;
  const abstract=document.getElementById('demo-abstract').checked;
  const style=abstract?t('Abstract','抽象指令'):t('Standard','普通指令');
  document.getElementById('demo-tag').textContent=task.toUpperCase()+' · '+style;
  document.getElementById('demo-instruction').textContent=instructions[task][lang][abstract?'abstract':'ordinary'];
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
const t=(en,cn)=>lang==='zh'?cn:en;
function safeLink(value){if(typeof value!=='string'||!value.trim())return null;try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function link(label,url,cls='button secondary'){const a=el('a',cls,label);a.href=url;return a;}
function setLanguage(){
  demoLanguage.value=lang;
  previewInstruction();
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title=t('ARC-AGI-3D — Task Execution from Abstract Goals','ARC-AGI-3D — 从抽象目标到实际行动');
  const description=t('Explore 48 tasks in 12 scenes. Pair Standard or Abstract instructions with Semantic or Native control in ARC-AGI-3D and watch simulated rollouts.','3DARC 的 12 个场景包含 48 个任务配置。普通指令（Standard）和抽象指令（Abstract）均可搭配语义控制版（Semantic）或原生控制版（Native）。');
  document.querySelector('meta[name="description"]').content=description;
  document.querySelector('meta[property="og:title"]').content=document.title;
  document.querySelector('meta[property="og:description"]').content=description;
  for(const [selector,en,cn] of [
    ['.site-header nav','Main navigation','主导航'],
    ['.board-tabs','Leaderboard track','排行榜赛道'],
    ['.result-metrics','Completion metric','完成率统计口径']
  ])document.querySelector(selector).setAttribute('aria-label',t(en,cn));
  const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);
for(const [node,original] of originals){const key=node.dataset.i18n||node.dataset.i18nHtml;if(lang==='en')node.innerHTML=original;else if(zh[key]){if(node.dataset.i18nHtml)node.innerHTML=zh[key];else node.textContent=zh[key];}}document.getElementById('language').textContent=lang==='en'?'中文':'EN';document.getElementById('language').setAttribute('aria-label',t('Switch to Chinese','切换至英文'));renderRelease();renderBoard();renderPaperResults();try{localStorage.setItem('arc-language',lang);}catch{}}
function renderRelease(){
  const heroLinks=document.getElementById('hero-resource-links');
  heroLinks.replaceChildren(link(t('Watch rollouts','观看回放'),'#rollouts','button primary'),link(t('Instructions & control','对比指令与控制'),'#benchmark'),link(t('Paper results','论文结果'),'#leaderboard'),link('MuJoCo 4.1.0','#v2'),link(t('SDK guide','SDK 指南'),'guide.html'));
  const repository=safeLink(release.repository);
  if(repository)heroLinks.append(link('GitHub',repository));
  const paper=safeLink(release.paper);
  if(paper)heroLinks.append(link(t('Paper','论文'),paper));
  const note=document.querySelector('[data-i18n="paper.note"]');
  note.hidden=Boolean(paper && release.citation);
  if(paper)note.textContent=t('Citation pending author confirmation.','引用信息待作者确认。');
  else if(release.citation)note.textContent=t('Paper link pending author confirmation.','论文链接待作者确认。');
  const pending=[
    [paper,'paper','论文链接'],
    [safeLink(release.runtime),'runtime','运行包'],
    [safeLink(release.submission),'submissions','正式提交']
  ].filter(([available])=>!available).map(([,en,cn])=>t(en,cn));
  const status=document.getElementById('release-status');
  status.textContent=releaseFailed ? t('Release information could not be loaded.','暂时无法加载发布信息。')
    : release.status==='published'
    ? t('Benchmark release available','测评版本已发布')
    : t('SDK preview available','SDK 预览版已开放')+(pending.length?t(' · Pending — '+pending.join(', '),' · '+pending.join('、')+'待开放'):'');
  const links=document.getElementById('resource-links');links.replaceChildren(link(t('Read documentation','阅读文档'),`guide.html?lang=${lang}`,'button primary'));for(const [field,label,cn] of [['repository','GitHub repository','GitHub 仓库'],['runtime','Runtime download','运行包下载'],['submission','Submit for evaluation','申请正式测评']]){const url=safeLink(release[field]);if(url)links.append(link(t(label,cn),url));}const pl=document.getElementById('paper-link');pl.replaceChildren();const p=safeLink(release.paper);if(p)pl.append(link(t('Read the paper','阅读论文'),p,'button primary'));const citation=typeof release.citation==='string'?release.citation:null;const copy=document.getElementById('copy-citation');copy.disabled=!citation;document.querySelector('.citation-panel').hidden=!citation;document.getElementById('citation-text').textContent=citation||t('Citation pending author-confirmed publication metadata.','等待作者确认发表信息后提供正式引用。');for(const a of document.querySelectorAll('a[href^="guide.html"]')){const [path,hash]=a.getAttribute('href').split('#');a.href=`guide.html?lang=${lang}${hash?'#'+hash:''}`;}}
function renderPaperResults(){
  const host=document.getElementById('paper-results');host.replaceChildren();
  if(!paperResults){
    host.append(el('p','paper-results-unavailable',t('Paper result data is temporarily unavailable. Please reload.','论文结果数据暂不可用，请刷新页面。')));return;
  }
  const wrap=el('div','paper-results-table-wrap');wrap.tabIndex=0;
  wrap.setAttribute('role','region');wrap.setAttribute('aria-label',t('Paper result table; scroll horizontally on smaller screens','论文结果表；窄屏可横向滚动'));
  const table=el('table','paper-results-table');
  const head=el('tr');
  for(const label of [t('Configuration / backbone','配置 / 基座模型'),t('Standard · 48','具体 · 48'),t('Abstract · 48','抽象 · 48'),t('Independent · 96','独立条件 · 96'),t('Overall · 120','总计 · 120')]){
    const th=el('th','',label);th.scope='col';head.append(th);
  }
  const thead=el('thead');thead.append(head);table.append(thead);
  const body=el('tbody');const best=Math.max(...paperResults.rows.map(r=>r.independent.completed));
  for(const r of paperResults.rows){
    const row=el('tr',r.independent.completed===best?'best':'');
    const name=el('th','',r.configuration);name.scope='row';
    name.append(el('span','backbone',`${r.backbone}${r.harness_or_category_as_printed==='H0'?' · H0':''}`));row.append(name);
    for(const key of ['standard','abstract','independent','overall']){
      const score=r[key],cell=el('td','',`${score.percent_reported}%`);
      cell.append(el('span','count',`${score.completed}/${score.evaluated}`));row.append(cell);
    }
    body.append(row);
  }
  table.append(body);wrap.append(table);host.append(wrap);
  const human=paperResults.human_reference;
  host.append(el('p','human-reference',t(
    `Human: ${human.percent_reported}% (${human.completed}/${human.evaluated}) · ${human.participants} participants · independent tasks only.`,
    `人类：${human.percent_reported}%（${human.completed}/${human.evaluated}）· ${human.participants} 人 · 仅独立任务。`
  )));
}
function renderBoard(){document.querySelector('.official-results').hidden=!Object.values(release.leaderboards||{}).some(rows=>Array.isArray(rows)&&rows.some(r=>r?.verified===true));const board=document.getElementById('board');board.setAttribute('aria-labelledby',`tab-${track}`);board.replaceChildren();const entries=release.leaderboards?.[track];const rows=(Array.isArray(entries)?entries:[]).filter(r=>r&&r.verified===true&&typeof r.model==='string'&&typeof r.protocol==='string'&&typeof r.score==='number'&&Number.isFinite(r.score)&&safeLink(r.report));if(!rows.length){const box=el('div','empty-board');box.append(el('p','',t('No official entries published yet.','官方成绩待发布。')));board.append(box);return;}const wrap=el('div','board-table-wrap'),table=el('table','board-table'),thead=el('thead'),head=el('tr');for(const label of [t('Model','模型'),t('Score','分数'),t('Protocol','协议'),t('Evidence','证据')])head.append(el('th','',label));thead.append(head);const body=el('tbody');for(const r of rows){const row=el('tr');row.append(el('td','',r.model),el('td','',String(r.score)),el('td','',r.protocol));const report=el('td');report.append(link(t('Verified report','验证报告'),safeLink(r.report),''));row.append(report);body.append(row);}table.append(thead,body);wrap.append(table);board.append(wrap);}
demoLanguage.addEventListener('change',()=>{
  if(demoLanguage.value!==lang)document.getElementById('language').click();
});
document.getElementById('language').addEventListener('click',()=>{lang=lang==='en'?'zh':'en';setLanguage();});
for(const button of document.querySelectorAll('[data-track]'))button.addEventListener('click',()=>{track=button.dataset.track;for(const b of document.querySelectorAll('[data-track]'))b.setAttribute('aria-selected',b===button?'true':'false');renderBoard();});
document.getElementById('copy-citation').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(release.citation);document.getElementById('copy-status').textContent=t('Citation copied.','引用已复制。');}catch{document.getElementById('copy-status').textContent=t('Select and copy the citation above.','请选中并复制上方引用。');}});
// Settle the initial anchor after charts and fonts load unless the visitor has moved on.
const initialSection=document.URL.split('#')[1];
let alignSection=['demo','study','leaderboard'].includes(initialSection);
if(alignSection){
  for(const event of ['wheel','pointerdown','touchstart','keydown']){
    window.addEventListener(event,()=>{alignSection=false;},{once:true,passive:true});
  }
}
setLanguage();
initReplay();
initRollouts();
try{
  const response=await fetch('release.json');if(!response.ok)throw Error('Unavailable release metadata');
  const data=await response.json();if(data?.schema!=='arc-public-site-v1')throw Error('Invalid release metadata');
  release=data;setLanguage();
}catch{
  release={};releaseFailed=true;setLanguage();
}
try{
  const response=await fetch('paper-results.json');if(!response.ok)throw Error();
  const data=await response.json();if(!validPaperResults(data))throw Error();
  paperResults=data;renderPaperResults();paperCharts.update(paperResults,paperAnalysis);
}catch{paperResults=null;renderPaperResults();}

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
  const player=document.getElementById('demo-game');
  const target=initialSection==='demo' && player.dataset.mode!=='idle'
    ?player:document.getElementById(initialSection);
  target.scrollIntoView({behavior:'instant'});
});
