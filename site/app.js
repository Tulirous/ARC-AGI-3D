import {createPaperCharts, validPaperResults} from './paper-charts.js';
import {createAppendixCharts} from './appendix-charts.js';
const zh = {
  'nav.scenes':'场景','nav.demo':'试玩',
  'demo.title':'亲手试一试。','demo.intro':'用键盘控制 G1，体验真实关卡。','demo.choose':'选择场景','demo.launch':'开始试玩 · 新窗口','demo.help':'电脑键盘：WASD 移动 · Q/E 转向 · F 交互。',
  'explore.title':'走进三维场景','explore.choose':'选择场景','explore.top':'俯视','explore.reset':'重置','explore.fullscreen':'全屏','explore.start':'探索三维场景','explore.preview':'场景预览',
  'motion.caption':'Mini2 · 运动演示 · 1×',
  'motion.title':'十二场景动态展示',

  'motion.download':'下载视频','motion.fallback':'浏览器无法播放此视频，可通过下方链接下载。',
  skip:'跳转到正文','nav.benchmark':'基准','nav.evaluate':'测评','nav.results':'结果','nav.docs':'文档',
  'hero.title':'从抽象目标，<br>到实际行动。','hero.lead':'在可交互的三维环境中，测评智能体的理解与执行能力。',
  'hero.guide':'阅读测评指南',
  'world.library':'RF02 · 公共图书馆','world.hotel':'RF04 · 酒店客房','world.kitchen':'RF08 · 家庭厨房','world.parcel':'RF12 · 快递服务站','overview.title':'观察、理解、行动。','overview.text':'ARC-AGI-3D 测评智能体如何在三维环境中观察、理解抽象目标并执行任务。',
  'stats.scenes':'日常场景','stats.tasks':'任务配置','stats.conditions':'指令条件',
  'tracks.title':'两种机器人，两套动作空间。','tracks.paper':'论文赛道','tracks.robot':'机器人 SDK 赛道',
  'tracks.g1':'通过离散移动与 F 交互控制人形机器人。','tracks.mini2':'移动双臂控制，支持关节、夹爪、升降、机器人相机和 XPolicyLab 策略接入。','tracks.interface':'接口','tracks.release':'公开运行包',

  'eval.title':'测评你的策略。','eval.intro':'接入策略、本地测评，提交官方复跑。',
  'eval.step1title':'安装运行环境','eval.step1':'安装已发布的 Linux 运行包与配套 SDK。','eval.step2title':'连接你的策略','eval.step2':'通过 XPolicyLab 或 G1/F EVAL 接口连接策略。','eval.step3title':'记录并提交','eval.step3':'提交策略版本、模型访问方式、配置和报告。','eval.step4title':'官方复跑','eval.step4':'维护者复跑策略，发布已验证成绩。',
  'resources.title':'测评指南','resources.docs':'阅读文档',
  'results.title':'实验结果。','results.intro':'十种模型与执行框架配置，基于冻结版 G1/F 基准。','results.standard':'具体描述 · 48','results.abstract':'抽象描述 · 48','results.completion':'任务完成率','results.independent':'独立条件 · 96','results.table':'查看完整结果表','results.protocol':'论文表 2、5、6 · 冻结 G1/F · seed 42 · 每条件单次运行。Overall 包含 96 个独立任务和 24 个迁移目标 L3。','results.official':'官方复跑榜单',
  'paper.title':'论文与引用','paper.note':'论文与引用信息即将发布。','paper.citation':'引用','paper.copy':'复制','paper.pending':'等待作者确认发表信息后提供正式引用。',
  'footer.status':'发布状态'
};
let lang='en', track='g1', release={}, paperResults=null, paperAnalysis=null;
const paperCharts=createPaperCharts();
const appendixCharts=createAppendixCharts();
const requestedLanguage=new URLSearchParams(location.search).get('lang');
if(['en','zh'].includes(requestedLanguage))lang=requestedLanguage;
else try { if(localStorage.getItem('arc-language')==='zh')lang='zh'; } catch {}
const originals=new Map([...document.querySelectorAll('[data-i18n],[data-i18n-html]')].map(el=>[el,el.innerHTML]));
const t=(en,cn)=>lang==='zh'?cn:en;
const statuses={preparing:['Preparing','准备中'],published:['Released','已发布'],ready:['Released','已发布'],blocked:['Acceptance pending','待完成验收'],candidate:['Candidate','候选版']};
function statusText(status){const p=statuses[status]||['Not released','未发布'];return p[lang==='zh'?1:0];}
function safeLink(value){if(typeof value!=='string')return null;try{const u=new URL(value,location.href);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function link(label,url,cls='button secondary'){const a=el('a',cls,label);a.href=url;return a;}
function setLanguage(){
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title=t('ARC-AGI-3D — Task Execution from Abstract Goals','ARC-AGI-3D — 从抽象目标到实际行动');
  const description=t('ARC-AGI-3D studies task execution from abstract goals in interactive 3D environments. Explore 12 scenes, 48 tasks, and the evaluation release.','ARC-AGI-3D 研究交互式三维环境中的抽象目标执行，包含 12 个场景、48 个任务配置与两条机器人测评赛道。');
  document.querySelector('meta[name="description"]').content=description;
  document.querySelector('meta[property="og:title"]').content=document.title;
  document.querySelector('meta[property="og:description"]').content=description;
  for(const [selector,en,cn] of [
    ['.site-header nav','Main navigation','主导航'],
    ['.board-tabs','Leaderboard track','排行榜赛道'],
    ['.result-metrics','Completion metric','完成率统计口径']
  ])document.querySelector(selector).setAttribute('aria-label',t(en,cn));
  document.querySelector('#paper-teaser').alt=t('ARC benchmark teaser from Figure 1 of the paper','论文图 1：ARC 基准概览');
  document.querySelector('.paper-figure img').alt=t('Task execution and evaluation pipeline: interpreting an abstract goal, observing and acting, and measuring capability scores','任务执行与评估流程：理解抽象目标、观察与行动，以及能力指标示例');
  document.querySelector('.camera-figure img').alt=t('Archived Mini2 interface showing five robot camera views and a scene observer','Mini2 归档界面：五路机器人相机与场景观察镜头');
  const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);
for(const [node,original] of originals){const key=node.dataset.i18n||node.dataset.i18nHtml;if(lang==='en')node.innerHTML=original;else if(zh[key]){if(node.dataset.i18nHtml)node.innerHTML=zh[key];else node.textContent=zh[key];}}document.getElementById('language').textContent=lang==='en'?'中文':'EN';document.getElementById('language').setAttribute('aria-label',t('Switch to Chinese','切换至英文'));renderRelease();renderBoard();renderPaperResults();try{localStorage.setItem('arc-language',lang);}catch{}}
function renderRelease(){
  const heroLinks=document.getElementById('hero-resource-links');
  heroLinks.replaceChildren(link(t('Explore the results','查看实验结果'),'#leaderboard','button primary'),link(t('Try the demo','试玩 Demo'),'#demo'));
  const repository=safeLink(release.repository);
  if(repository)heroLinks.append(link(t('Code on GitHub','GitHub 代码'),repository));
  const paper=safeLink(release.paper);
  if(paper)heroLinks.append(link(t('Paper','论文'),paper));
  else heroLinks.append(el('span','button resource-pending',t('Paper · soon','论文 · 待发布')));
  document.getElementById('release-status').textContent=release.status==='published'?t('Public release available','公开版本已发布'):t('Public release in preparation','公开版本准备中');for(const id of ['g1','mini2'])document.getElementById(`${id}-status`).textContent=statusText(release.tracks?.[id]?.status);const links=document.getElementById('resource-links');links.replaceChildren(link(t('Read documentation','阅读文档'),`guide.html?lang=${lang}`,'button primary'));for(const [field,label,cn] of [['repository','SDK repository','SDK 仓库'],['runtime','Runtime download','运行包下载'],['submission','Submit for evaluation','申请正式测评']]){const url=safeLink(release[field]);if(url)links.append(link(t(label,cn),url));}const pl=document.getElementById('paper-link');pl.replaceChildren();const p=safeLink(release.paper);if(p)pl.append(link(t('Read the paper','阅读论文'),p,'button primary'));const citation=typeof release.citation==='string'?release.citation:null;const copy=document.getElementById('copy-citation');copy.disabled=!citation;document.querySelector('.citation-panel').hidden=!citation;document.getElementById('citation-text').textContent=citation||t('Citation pending author-confirmed publication metadata.','等待作者确认发表信息后提供正式引用。');for(const a of document.querySelectorAll('a[href^="guide.html"]')){const [path,hash]=a.getAttribute('href').split('#');a.href=`guide.html?lang=${lang}${hash?'#'+hash:''}`;}}
function renderPaperResults(){
  const host=document.getElementById('paper-results');host.replaceChildren();
  if(!paperResults){
    host.append(el('p','paper-results-unavailable',t('Paper result data is temporarily unavailable. Please reload.','论文结果数据暂不可用，请刷新页面。')));return;
  }
  const wrap=el('div','paper-results-table-wrap');wrap.tabIndex=0;
  wrap.setAttribute('role','region');wrap.setAttribute('aria-label',t('Paper result table; scroll horizontally on smaller screens','论文结果表；窄屏可横向滚动'));
  const table=el('table','paper-results-table');
  const head=el('tr');
  for(const label of [t('Configuration / backbone','配置 / 基座模型'),t('Standard · 48','具体 · 48'),t('Abstract · 48','抽象 · 48'),t('Independent · 96','独立条件 · 96'),t('Overall · 120','Overall · 120')]){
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
document.getElementById('language').addEventListener('click',()=>{lang=lang==='en'?'zh':'en';setLanguage();});
for(const button of document.querySelectorAll('[data-track]'))button.addEventListener('click',()=>{track=button.dataset.track;for(const b of document.querySelectorAll('[data-track]'))b.setAttribute('aria-selected',b===button?'true':'false');renderBoard();});
document.getElementById('copy-citation').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(release.citation);document.getElementById('copy-status').textContent=t('Citation copied.','引用已复制。');}catch{document.getElementById('copy-status').textContent=t('Select and copy the citation above.','请选中并复制上方引用。');}});
setLanguage();
try{
  const response=await fetch('release.json');if(!response.ok)throw Error('Unavailable release metadata');
  const data=await response.json();if(data?.schema!=='arc-public-site-v1')throw Error('Invalid release metadata');
  release=data;setLanguage();
}catch{
  release={};setLanguage();
  document.getElementById('release-status').textContent=t('Release information could not be loaded.','暂时无法加载发布信息。');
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
