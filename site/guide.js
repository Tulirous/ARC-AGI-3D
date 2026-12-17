let lang='en', release={};
const requestedLanguage=new URLSearchParams(location.search).get('lang');
if(['en','zh'].includes(requestedLanguage))lang=requestedLanguage;
else try { if(localStorage.getItem('arc-language')==='zh')lang='zh'; } catch {}
const t=(en,zh)=>lang==='zh'?zh:en;
const labels={
  benchmark:['Benchmark','基准'],
  results:['Results','结果'],
  footer:['Versioned environments · Reproducible evaluation','固定版本环境 · 可复现测评']
};
function renderResources(){
  for(const box of document.querySelectorAll('[data-release-links]')){
    box.replaceChildren();
    const language=box.closest('[data-lang]').dataset.lang;
    for(const [key,en,zh] of [
      ['repository','SDK repository','SDK 仓库'],
      ['runtime','Released runtime','正式运行包'],
      ['submission','Official submission','正式提交入口']
    ]){
      if(typeof release[key]!=='string')continue;
      let url;try { url=new URL(release[key]); } catch { continue; }
      if(!['https:','http:'].includes(url.protocol))continue;
      const a=document.createElement('a');
      a.className='button secondary';a.href=url.href;
      a.textContent=language==='zh'?zh:en;
      box.append(a);
    }
  }
}
function apply(){
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title=t('Evaluation guide — ARC-AGI-3D','测评指南 — ARC-AGI-3D');
  document.querySelector('meta[name="description"]').content=t(
    'Run 48 local episodes with the ARC-AGI-3D Linux preview or request a 96-episode evaluation for Unitree G1, AlohaMini2 or Quanta X1 Pro/G.',
    '下载 ARC-AGI-3D Linux 预览版，使用 Unitree G1、AlohaMini2 或 Quanta X1 Pro/G 运行 48 局自测，或申请 96 局官方代测。'
  );
  document.querySelectorAll('[data-lang]').forEach(n=>{n.hidden=n.dataset.lang!==lang;});
  for(const node of document.querySelectorAll('[data-guide-text]')){
    const pair=labels[node.dataset.guideText];node.textContent=t(...pair);
  }
  document.querySelector('.site-header nav').setAttribute('aria-label',t('Main navigation','主导航'));
  const b=document.getElementById('guide-language');b.textContent=t('中文','EN');
  b.setAttribute('aria-label',t('Switch to Chinese','切换至英文'));
  document.querySelectorAll('a[href^="index.html"]').forEach(a=>{
    a.href=`index.html?lang=${lang}${a.hash}`;
  });
  const url=new URL(location.href);url.searchParams.set('lang',lang);
  const hash=url.hash.replace(/-zh$/,'');
  if(hash)url.hash=`${hash}${lang==='zh'?'-zh':''}`;
  history.replaceState(null,'',url);
  try { localStorage.setItem('arc-language',lang); } catch {}
  if(url.hash)document.getElementById(url.hash.slice(1))?.scrollIntoView();
}
document.getElementById('guide-language').addEventListener('click',()=>{
  lang=lang==='en'?'zh':'en';apply();
});
window.addEventListener('popstate',()=>{
  const requested=new URL(location.href).searchParams.get('lang');
  if(['en','zh'].includes(requested)&&requested!==lang){lang=requested;apply();}
});
apply();
try {
  const response=await fetch('release.json');if(!response.ok)throw Error();
  const data=await response.json();
  if(data?.schema!=='arc-public-site-v1')throw Error();
  release=data;renderResources();
} catch {}
