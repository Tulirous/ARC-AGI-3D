const zh = {
  'motion.label':'走进仿真环境','motion.title':'看看机器人如何移动。','motion.intro':'十二个场景，每个场景都有一段机器人运动短片。',
  'motion.choose':'选择场景','motion.description':'实际仿真运动轨迹，使用完整场景模型与材质回放。每段约 10 秒，按 1× 仿真速度播放。',
  'motion.download':'下载短片','motion.fallback':'浏览器无法播放此视频，可使用上方链接下载。','motion.note':'片段展示机器人运动，不代表完整任务通关。进入画面后静音播放，可随时暂停；遵循系统的减少动态效果设置。',
  skip:'跳转到正文','nav.benchmark':'基准','nav.evaluate':'测评','nav.results':'结果','nav.docs':'文档',
  'hero.eyebrow':'面向具身智能的交互任务基准','hero.title':'从抽象目标<br>到实际行动。',
  'hero.subtitle':'智能体如何把目标转化为行动？在日常三维环境中，通过观察、理解与交互完成任务。','hero.explore':'探索基准任务','hero.guide':'阅读测评指南','hero.capture':'论文场景剖视图 · 图 10','hero.capturelabel':'RF12 · 快递服务站','scene.industrial':'工业园区',
  'world.library':'RF02 · 公共图书馆','world.hotel':'RF04 · 酒店客房','world.kitchen':'RF08 · 家庭厨房','world.parcel':'RF12 · 快递服务站','overview.figure':'从抽象指令到观察、动作与评估。摘自论文图 2，点击查看原图。','overview.label':'项目概览','overview.title':'观察、理解、行动。','overview.text':'ARC-AGI-3D 研究智能体在交互式三维环境中的任务执行能力。智能体探索周围环境、理解目标，并通过机器人完成操作。成对的具体与抽象指令，用于研究任务描述如何影响执行过程。',
  'stats.scenes':'日常场景','stats.tasks':'任务配置','stats.conditions':'指令条件','stats.note':'观察、规划、操作，检验实际发生的变化。',
  'catalog.eyebrow':'基准任务','catalog.title':'探索任务。','catalog.intro':'十二个环境涵盖工作、家庭和公共空间。四个难度与成对的 Standard / Abstract 指令，用于研究不同任务要求下的执行能力。',
  'standard.title':'Standard · 具体描述','standard.text':'提供更具体的任务描述。','abstract.title':'Abstract · 抽象描述','abstract.text':'目标需要智能体进一步理解。','protocol.note':'两种条件遵循对应版本的任务协议。抽象条件的智能体不能获得具体条件的指令。',
  'catalog.searchlabel':'查找场景','catalog.all':'全部难度','catalog.note':'48 个任务配置，每个配置包含具体与抽象两种描述。剖视图与人类参考路径摘自 G1/F 论文图 10；两种机器人的运行包分别验收。',
  'tracks.eyebrow':'两条执行赛道','tracks.title':'两种机器人，两套动作空间。','tracks.intro':'G1/F 与 Mini2 共享基准任务范围，各自采用独立的控制接口、固定版本协议与结果记录。','tracks.paper':'论文赛道','tracks.robot':'机器人 SDK 赛道',
  'tracks.g1':'通过离散移动与 F 交互控制人形机器人。论文结果绑定冻结的 EVAL 版本，新的无浏览器运行包仍为独立候选。','tracks.mini2':'移动双臂交互，提供原生关节控制、夹爪、升降及机器人相机。XPolicyLab 连接策略与 ARC 环境。','tracks.interface':'接口','tracks.release':'公开运行包',
  'tracks.caption':'2026 年 11 月归档仿真画面，展示五路机器人相机与场景观察镜头。合法 Agent 观测以各赛道协议为准；此截图不代表完整任务通过。',
  'eval.eyebrow':'可复现测评','eval.title':'测评你的策略。','eval.intro':'策略与仿真环境分开运行。公开 SDK 连接模型，固定版本的 ARC 运行包负责环境执行与任务判定。',
  'eval.step1title':'安装运行环境','eval.step1':'下载正式 Linux 运行包与配套 SDK，检查版本、资产和观测接口。','eval.step2title':'连接你的策略','eval.step2':'使用 Mini2 的 XPolicyLab 适配器或 G1/F 的 EVAL 接口，先跑单任务，再运行完整协议。','eval.step3title':'记录并提交','eval.step3':'提供准确的代码版本、模型访问方式、配置、复现命令及本地报告。','eval.step4title':'官方复跑','eval.step4':'维护者在固定环境中重新运行策略，审核证据后发布已验证成绩。',
  'resources.title':'从发布指南开始','resources.text':'运行包下载与正式提交入口会在对应发布检查完成后开放。','resources.docs':'阅读文档',
  'results.eyebrow':'结果与可复现性','results.title':'论文实验结果','results.intro':'论文冻结 G1/F 版本的任务成功率。表格同时列出完成数量与百分比，分别展示各评测集合。','results.protocol':'表 2 与表 5 · G1/F · seed 42 · 每条件一次计分运行。具体和抽象条件各有 48 个独立任务；Overall 在 96 个独立任务之外计入 24 个迁移目标 L3，不重复计入迁移源 L2。','results.official':'官方复跑榜单','results.reruns':'公开运行包通过验收并完成维护者复跑后，将分别发布 G1/F 与 Mini2 排行榜。','results.note':'论文结果将关联对应的冻结评测版本。历史分数不会自动转入新的公开运行包或 Mini2 赛道。',
  'paper.title':'论文与引用','paper.eyebrow':'研究论文','paper.note':'最终论文与 arXiv 提交由作者准备。确认后将在此提供论文链接及引用。','paper.citation':'引用','paper.copy':'复制','paper.pending':'等待作者确认发表信息后提供正式引用。',
  'footer.text':'公开接口、固定环境、可复现测评。','footer.status':'发布状态'
};
let lang='en', level='all', track='g1', motionScene='RF02', scenes=[], release={}, paperResults=null;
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
    ['.level-filters','Filter by difficulty','按难度筛选'],
    ['.board-tabs','Leaderboard track','排行榜赛道'],
    ['.dialog-close','Close task details','关闭任务详情']
  ])document.querySelector(selector).setAttribute('aria-label',t(en,cn));
  document.querySelector('.paper-figure img').alt=t('Task execution and evaluation pipeline: interpreting an abstract goal, observing and acting, and measuring capability scores','任务执行与评估流程：理解抽象目标、观察与行动，以及能力指标示例');
  document.querySelector('.camera-figure img').alt=t('Archived Mini2 interface showing five robot camera views and a scene observer','Mini2 归档界面：五路机器人相机与场景观察镜头');
  const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);
for(const [node,original] of originals){const key=node.dataset.i18n||node.dataset.i18nHtml;if(lang==='en')node.innerHTML=original;else if(zh[key]){if(node.dataset.i18nHtml)node.innerHTML=zh[key];else node.textContent=zh[key];}}document.getElementById('language').textContent=lang==='en'?'中文':'EN';document.getElementById('language').setAttribute('aria-label',t('Switch to Chinese','切换至英文'));document.getElementById('task-search').placeholder=t('Library, parcels, RF03…','图书馆、快递、RF03…');renderTasks();renderRelease();renderBoard();renderPaperResults();renderMotion();try{localStorage.setItem('arc-language',lang);}catch{}}
function renderMotion(){
  const select=document.getElementById('motion-scene');
  const options=scenes.length?scenes:[{id:'RF02',en:'Public library',zh:'图书馆'}];
  select.replaceChildren(...options.map(scene=>{
    const option=el('option','',`${scene.id} · ${scene[lang]}`);option.value=scene.id;return option;
  }));
  if(!options.some(scene=>scene.id===motionScene))motionScene=options[0].id;
  select.value=motionScene;
  const scene=options.find(scene=>scene.id===motionScene);
  const base=`assets/motion/${scene.id.toLowerCase()}-mini2-motion`;
  document.getElementById('motion-scene-title').textContent=`Mini2 · ${scene[lang]}`;
  document.getElementById('motion-download').href=`${base}.mp4`;
  const video=document.getElementById('motion-video');
  if(video.dataset.scene!==scene.id){
    const resume=!video.paused;
    video.dataset.scene=scene.id;video.poster=`${base}.jpg`;video.src=`${base}.mp4`;video.load();
    if(resume&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)video.play().catch(()=>{});
  }
}
function renderTasks(){
  const q=document.getElementById('task-search').value.trim().toLowerCase();
  const grid=document.getElementById('task-grid');
  grid.replaceChildren();
  let count=0;
  for(const scene of scenes){
    const levels=['L1','L2','L3','L4'].filter(l=>(level==='all'||level===l)&&(!q||`${scene.id} ${scene.en} ${scene.zh} ${l}`.toLowerCase().includes(q)));
    if(!levels.length)continue;
    const row=el('article','scene-row');
    const preview=el('img','scene-preview');preview.src=`assets/paper/${scene.id.toLowerCase()}-cutaway.png`;preview.alt='';preview.loading='lazy';preview.width=100;preview.height=74;
    const name=el('div','scene-name');name.append(el('span','scene-id',scene.id),el('h3','',scene[lang]));
    row.append(preview,name);
    const buttons=el('div','task-levels');
    for(const l of levels){
      count++;
      const button=el('button',`task-level${l==='L4'?' event':''}`,l);
      button.type='button';
      button.setAttribute('aria-label',`${scene.id} ${l}: ${scene[lang]}${l==='L4'?t(' — Event',' — 突发事件'):''}`);
      button.addEventListener('click',()=>openTask(scene,l));
      buttons.append(button);
    }
    row.append(buttons);
    grid.append(row);
  }
  document.getElementById('task-count').textContent=t(`${count} of 48 task configurations`,`${count} / 48 个任务配置`);
  if(!count)grid.append(el('p','',t('No tasks match your search.','没有匹配的任务，请更换关键词。')));
}
function openTask(scene,l){const container=document.getElementById('task-details');container.replaceChildren();const title=el('h2','',scene[lang]);title.id='dialog-title';container.append(el('p','eyebrow',`${scene.id} / ${l}`),title,el('p','',scene[`summary_${lang}`]));const dl=el('dl');const values=[[t('Instruction conditions','指令条件'),'Standard / Abstract'],[t('Execution tracks','执行赛道'),'G1/F · AlohaMini2'],[t('Public release','公开发布'),t('Task acceptance is pending for the public distribution.','公开发行版本的任务验收尚待完成。')]];if(l==='L4')values.splice(2,0,[t('Event theme','事件主题'),scene[`event_${lang}`]]);for(const [k,v]of values){const d=el('div');d.append(el('dt','',k),el('dd','',v));dl.append(d);}container.append(dl,el('p','',t('Exact goals, budgets and event rules are defined by the selected version. Scene availability does not establish successful task execution.','具体目标、预算和事件规则由选定版本定义。场景可加载不等于任务已完整执行通过。')),link(t('Read the evaluation protocol','阅读测评协议'),`guide.html?lang=${lang}#protocol`,'button primary'));const dialog=document.getElementById('task-dialog');dialog.setAttribute('aria-labelledby','dialog-title');dialog.showModal();}
function renderRelease(){
  const heroLinks=document.getElementById('hero-resource-links');
  heroLinks.replaceChildren(link(t('Evaluation guide','测评指南'),`guide.html?lang=${lang}`,'button primary'));
  const repository=safeLink(release.repository);
  if(repository)heroLinks.append(link(t('Code on GitHub','GitHub 代码'),repository));
  const paper=safeLink(release.paper);
  if(paper)heroLinks.append(link(t('Paper','论文'),paper));
  else heroLinks.append(el('span','button resource-pending',t('Paper · soon','论文 · 待发布')));
  document.getElementById('release-status').textContent=release.status==='published'?t('Public release available','公开版本已发布'):t('Public release in preparation','公开版本准备中');for(const id of ['g1','mini2'])document.getElementById(`${id}-status`).textContent=statusText(release.tracks?.[id]?.status);const links=document.getElementById('resource-links');links.replaceChildren(link(t('Read documentation','阅读文档'),`guide.html?lang=${lang}`,'button primary'));for(const [field,label,cn] of [['repository','SDK repository','SDK 仓库'],['runtime','Runtime download','运行包下载'],['submission','Submit for evaluation','申请正式测评']]){const url=safeLink(release[field]);if(url)links.append(link(t(label,cn),url));}const pl=document.getElementById('paper-link');pl.replaceChildren();const p=safeLink(release.paper);if(p)pl.append(link(t('Read the paper','阅读论文'),p,'button primary'));const citation=typeof release.citation==='string'?release.citation:null;const copy=document.getElementById('copy-citation');copy.disabled=!citation;document.getElementById('citation-text').textContent=citation||t('Citation pending author-confirmed publication metadata.','等待作者确认发表信息后提供正式引用。');for(const a of document.querySelectorAll('a[href^="guide.html"]')){const [path,hash]=a.getAttribute('href').split('#');a.href=`guide.html?lang=${lang}${hash?'#'+hash:''}`;}}
function renderPaperResults(){
  const host=document.getElementById('paper-results');host.replaceChildren();
  if(!paperResults){
    host.append(el('p','paper-results-unavailable',t('Paper result data is temporarily unavailable. Please reload.','论文结果数据暂不可用，请刷新页面。')));return;
  }
  const wrap=el('div','paper-results-table-wrap');wrap.tabIndex=0;
  wrap.setAttribute('role','region');wrap.setAttribute('aria-label',t('Paper result table; scroll horizontally on smaller screens','论文结果表；窄屏可横向滚动'));
  const table=el('table','paper-results-table');
  table.append(el('caption','',t('Paper-reported task success · original table order','论文报告的任务成功率 · 保留原表顺序')));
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
    `Human reference (Table 6): ${human.percent_reported}% (${human.completed}/${human.evaluated}) across independent task attempts by ${human.participants} participants. This reference excludes transfer trials.`,
    `人类参考（表 6）：${human.percent_reported}%（${human.completed}/${human.evaluated}），来自 ${human.participants} 位参与者的独立任务尝试，不包含迁移实验。`
  )));
}
function renderBoard(){const board=document.getElementById('board');board.setAttribute('aria-labelledby',`tab-${track}`);board.replaceChildren();const entries=release.leaderboards?.[track];const rows=(Array.isArray(entries)?entries:[]).filter(r=>r&&r.verified===true&&typeof r.model==='string'&&typeof r.protocol==='string'&&typeof r.score==='number'&&Number.isFinite(r.score)&&safeLink(r.report));if(!rows.length){const box=el('div','empty-board');box.append(el('h3','',t('No official entries published yet','尚未发布官方成绩')),el('p','',t('Results will appear after runtime acceptance and an official policy rerun. Each entry will link to its protocol and evidence.','运行包通过验收，策略经过官方复跑与审核后，成绩将在此展示，并附上协议和证据。')));board.append(box);return;}const wrap=el('div','board-table-wrap'),table=el('table','board-table'),thead=el('thead'),head=el('tr');for(const label of [t('Model','模型'),t('Score','分数'),t('Protocol','协议'),t('Evidence','证据')])head.append(el('th','',label));thead.append(head);const body=el('tbody');for(const r of rows){const row=el('tr');row.append(el('td','',r.model),el('td','',String(r.score)),el('td','',r.protocol));const report=el('td');report.append(link(t('Verified report','验证报告'),safeLink(r.report),''));row.append(report);body.append(row);}table.append(thead,body);wrap.append(table);board.append(wrap);}
document.getElementById('language').addEventListener('click',()=>{lang=lang==='en'?'zh':'en';setLanguage();});
document.getElementById('task-search').addEventListener('input',renderTasks);
document.getElementById('motion-scene').addEventListener('change',event=>{motionScene=event.target.value;renderMotion();});
for(const button of document.querySelectorAll('[data-level]'))button.addEventListener('click',()=>{level=button.dataset.level;for(const b of document.querySelectorAll('[data-level]')){b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',b===button?'true':'false');}renderTasks();});
for(const button of document.querySelectorAll('[data-track]'))button.addEventListener('click',()=>{track=button.dataset.track;for(const b of document.querySelectorAll('[data-track]'))b.setAttribute('aria-selected',b===button?'true':'false');renderBoard();});
document.querySelector('.dialog-close').addEventListener('click',()=>document.getElementById('task-dialog').close());
document.getElementById('task-dialog').addEventListener('click',e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.currentTarget.close();}});
document.getElementById('copy-citation').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(release.citation);document.getElementById('copy-status').textContent=t('Citation copied.','引用已复制。');}catch{document.getElementById('copy-status').textContent=t('Select and copy the citation above.','请选中并复制上方引用。');}});
function validPaperResults(data){
  if(data?.schema!=='arc-paper-results-v1'||data.result_kind!=='historical_paper_reported'||data.official_rerun!==false||!Array.isArray(data.rows)||data.rows.length!==10)return false;
  for(const row of data.rows){
    if(!row||typeof row.configuration!=='string'||typeof row.backbone!=='string')return false;
    for(const [key,total] of Object.entries({standard:48,abstract:48,independent:96,overall:120})){
      const score=row[key];
      if(!score||score.evaluated!==total||!Number.isInteger(score.completed)||score.completed<0||score.completed>total||typeof score.percent_reported!=='string'||!/^\d+(\.\d+)?$/.test(score.percent_reported))return false;
    }
    if(row.standard.completed+row.abstract.completed!==row.independent.completed)return false;
  }
  const human=data.human_reference;
  return human?.participants===20&&human.evaluated===960&&Number.isInteger(human.completed)&&human.completed>=0&&human.completed<=960&&typeof human.percent_reported==='string';
}
try{
  const responses=await Promise.all([fetch('catalog.json'),fetch('release.json')]);
  if(responses.some(r=>!r.ok))throw Error('Unavailable release metadata');
  const [nextScenes,nextRelease]=await Promise.all(responses.map(r=>r.json()));
  const fields=['en','zh','summary_en','summary_zh','event_en','event_zh'];
  if(!Array.isArray(nextScenes)||nextScenes.length!==12||!nextScenes.every((scene,i)=>scene?.id===`RF${String(i+1).padStart(2,'0')}`&&fields.every(k=>typeof scene[k]==='string'))||nextRelease?.schema!=='arc-public-site-v1')throw Error('Invalid release metadata');
  scenes=nextScenes;release=nextRelease;setLanguage();
}catch{
  scenes=[];release={};setLanguage();
  document.getElementById('release-status').textContent=t('Release information could not be loaded.','暂时无法加载发布信息。');
  document.getElementById('task-count').textContent=t('Task catalog unavailable. Please reload or read the guide.','任务目录暂不可用，请刷新或阅读文档。');
}
try{
  const response=await fetch('paper-results.json');if(!response.ok)throw Error();
  const data=await response.json();if(!validPaperResults(data))throw Error();
  paperResults=data;renderPaperResults();
}catch{paperResults=null;renderPaperResults();}
