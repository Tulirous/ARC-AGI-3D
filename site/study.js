// The study uses only aggregate counts. The two instruction conditions share tasks,
// while the coverage series is limited to pairs with task-specific public text.
export function initStudy(study,results,analysis){
  if(study.schema!=='arc-study-v1')throw Error('Unexpected study format');
  const root=document.getElementById('study');
  const rows=new Map(results.rows.map(r=>[r.id,r]));
  const models=new Map(study.models.map(m=>[m.id,m]));
  const names=new Map(results.rows.map(r=>[r.id,r.harness_or_category_as_printed==='H0'
    ?r.backbone+' · H0':r.configuration]));
  const t=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
  const pct=n=>n===null?'—':n.toFixed(2)+'%';
  const ratio=(n,d)=>`<b>${n}</b><small> / ${d}</small>`;
  const meter=(n,d,alt=false)=>`<span class="st-track" aria-hidden="true"><i class="${alt?'alt':''}" style="width:${100*n/d}%"></i></span>`;
  let active=0,model='vista-astra',round=150;
  const topics=[
    ['Instruction abstraction','指令抽象',instructions,true],
    ['Active perception','主动观察',observation,false],
    ['Transfer','经验迁移',transfer,true],
    ['Emergencies','突发事件',emergencies,false]
  ];
  root.innerHTML=`<div class="st-topics" role="group"></div>
    <div class="st-header"><h3 id="study-heading"></h3><select id="study-model"></select></div>
    <div class="st-body"></div><div class="st-footer"><span></span><details><summary></summary><p></p></details></div>`;
  const $=sel=>root.querySelector(sel);
  const nav=$('.st-topics'),picker=$('#study-model'),body=$('.st-body');
  for(const [id,name] of names)picker.add(new Option(name,id));
  picker.value=model;
  picker.addEventListener('change',()=>{model=picker.value;render();});
  topics.forEach((_,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.addEventListener('click',()=>{if(active!==i){active=i;render();}});
    nav.append(button);
  });
  function render(){
    nav.setAttribute('aria-label',t('Paper experiments','论文实验'));
    topics.forEach(([en,zh],i)=>{
      nav.children[i].textContent=t(en,zh);
      nav.children[i].setAttribute('aria-pressed',String(i===active));
    });
    picker.setAttribute('aria-label',t('Model and harness','模型与智能体框架'));
    picker.hidden=!topics[active][3];
    const view=topics[active][2](models.get(model));
    $('#study-heading').textContent=view.title;
    body.innerHTML=view.content;
    $('.st-footer span').textContent=view.source;
    $('.st-footer summary').textContent=t('How to read this','查看统计口径');
    $('.st-footer p').textContent=view.note;
    if(view.connect)view.connect();
  }

  // One square per paired outcome. Group by outcome, never imply a task order.
  function paired(counts,labels){
    return `<div class="st-blocks" style="--columns:${counts.reduce((a,b)=>a+b)/2}" aria-hidden="true">${counts.map((n,i)=>('<i class="pair-'+i+'"></i>').repeat(n)).join('')}</div>
      <div class="st-legend">${labels.map((label,i)=>`<span><i class="pair-${i}"></i>${label} <b>${counts[i]}</b></span>`).join('')}</div>`;
  }
  function instructions(m){
    const labels=[t('Standard','普通指令'),t('Abstract','抽象指令')];
    const line=values=>values.map((v,i)=>(i*4)+','+(200-v*2)).join(' ');
    const task=rows.get(model);
    const row=(label,counts,total)=>`<tr><th scope="row">${label}</th>${counts.map((n,i)=>`<td>${ratio(n,total)}${meter(n,total,i===1)}</td>`).join('')}</tr>`;
    return {
      title:t('Can agents do what they describe?', '说得出步骤，就能完成任务吗？'),
      content:`<div class="st-split">
        <div class="st-curve">
          <h4>${t('Share of workflow steps mentioned','累计提到的流程步骤占比')}<output for="study-round"></output></h4>
          <div class="st-readout">${labels.map(label=>`<span>${label} <b></b></span>`).join('')}</div>
          <div class="st-plot">
            ${[100,75,50,25,0].map(n=>`<span style="bottom:${n}%" data-axis="${n}%" aria-hidden="true"></span>`).join('')}
            <svg viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true">
              <polyline points="${line(m.standard)}"/><polyline points="${line(m.abstract)}"/>
            </svg>
            <div class="st-marker"><i></i><i></i></div>
          </div>
          <div class="st-slider">
            <input type="range" min="0" max="150" step="1" id="study-round" value="${round}" aria-label="${t('Observation round','观察轮次')}">
            <div>${[0,19,49,99,150].map(n=>`<button type="button" data-round="${n}" style="left:${n*100/150}%">${n===150?t('End','终局'):'R'+(n+1)}</button>`).join('')}</div>
          </div>
        </div>
        <div class="st-outcomes">
          <h4>${t('What the agent achieved by the end','终局实际完成情况')}</h4>
          <table><thead><tr><td></td>${labels.map(l=>`<th scope="col">${l}</th>`).join('')}</tr></thead>
          <tbody>${row(t('Goal nodes met','达成目标节点'),m.goals,176)}${row(t('Tasks completed','完成整关'),[task.standard.completed,task.abstract.completed],48)}</tbody></table>
          <h4>${t('48 matched tasks','同一组 48 关的完成情况')}</h4>
          ${paired(m.matched,[t('Both','两种都过'),t('Standard only','仅普通指令'),t('Abstract only','仅抽象指令'),t('Neither','两种都未过')])}
        </div></div>
        <p class="st-insight">${model==='vista-astra'
          ?t(`By the end, VISTA had mentioned ${pct(m.standard[150])} of the steps with Standard instructions and ${pct(m.abstract[150])} with Abstract instructions. With Abstract instructions it met 14 fewer goal nodes and completed six fewer tasks.`,`到终局时，VISTA 在普通指令和抽象指令下分别提到了 ${pct(m.standard[150])} 和 ${pct(m.abstract[150])} 的流程步骤。使用抽象指令时，它少达成了 14 个目标节点，少完成了 6 关。`)
          :t(`At episode end, the agent had mentioned ${pct(m.standard[150])} of the steps with Standard instructions and ${pct(m.abstract[150])} with Abstract instructions. The coverage curves include ${m.pairs} of 48 pairs. All 48 count towards completion.`,`到终局时，普通指令下累计提到 ${pct(m.standard[150])} 的流程步骤，抽象指令下为 ${pct(m.abstract[150])}。曲线纳入了 ${m.pairs} 对有效文本，完成情况统计全部 48 对任务。`)}</p>`,
      source:t(`Fig. 3 & Table 2 · ${m.pairs}/48 text pairs · High-Level`,`图 3、表 2 · ${m.pairs}/48 对有效文本 · 高层控制`),
      note:t('The curves average the share of reference steps the main agent mentioned in public text. Across all configurations, 452 of 480 pairs had usable text for both instruction types. The tasks have 193 reference steps in total. R1–R150 carry the last value forward if a run ends early. End shows the final observation. The 176 goal nodes were unmet at the start. Each configuration ran each variant once at seed 42.','论文共标注 193 个流程步骤。曲线统计主智能体在公开文本中提到的步骤比例，对两种指令下都有有效文本的任务取平均，合计 452/480 对。前 150 轮中，提前结束的任务沿用最后一个值。终局单独显示最终观测结果。176 个目标节点均为开局时未满足的目标。每种配置在种子 42 下对每个条件运行一次。'),
      connect(){
        const slider=$('#study-round'),marker=$('.st-marker'),plot=$('.st-plot');
        const output=$('output'),readouts=body.querySelectorAll('.st-readout b');
        let displayed=-1;
        function update(n){
          round=Math.min(150,Math.max(0,n));
          if(displayed===round)return;
          displayed=round;
          const label=round===150?t('End','终局'):'R'+(round+1);
          slider.value=round;
          output.textContent=label;
          marker.style.left=(100*round/150)+'%';
          const values=[m.standard[round],m.abstract[round]];
          values.forEach((v,i)=>{
            marker.children[i].style.bottom=v+'%';
            readouts[i].textContent=pct(v);
          });
          slider.setAttribute('aria-valuetext',label+', '+values.map((v,i)=>labels[i]+' '+pct(v)).join(', '));
        }
        slider.addEventListener('input',()=>update(slider.valueAsNumber));
        for(const b of body.querySelectorAll('[data-round]'))b.onclick=()=>update(+b.dataset.round);
        // The plot only responds inside its bounds. Read layout once at the
        // start of a drag and coalesce high-frequency samples into one paint.
        let drag,frame=0,next;
        function point(e){
          next=Math.round(150*(e.clientX-drag.left)/drag.width);
          if(!frame)frame=requestAnimationFrame(()=>{
            frame=0;
            if(plot.isConnected)update(next);
          });
        }
        plot.onpointerdown=e=>{
          if(!e.isPrimary || e.button!==0)return;
          const {left,width}=plot.getBoundingClientRect();
          if(!width)return;
          drag={id:e.pointerId,left,width};
          point(e);
        };
        plot.onpointermove=e=>{
          if(drag?.id!==e.pointerId)return;
          if(e.buttons&1)point(e);
          else drag=null;
        };
        plot.onpointerup=plot.onpointerleave=plot.onpointercancel=e=>{
          if(drag?.id===e.pointerId)drag=null;
        };
        update(round);
      }
    };
  }

  function comparison(headers,items){
    return `<table class="st-table"><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${items.map(([label,a,b])=>
      `<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`;
  }
  function observation(){
    const names={'astra-h0':'H0','continual-astra':'Continual Harness','vista-astra':'VISTA','codex-astra':'Codex CLI'};
    const items=Object.entries(names).map(([id,label])=>{
      const share=study.switching[id],completed=rows.get(id).independent.completed;
      return [label,pct(share)+meter(share,100),ratio(completed,96)+meter(completed,96,true)];
    });
    return {
      title:t('What happens after the agent looks around?', '看过相机画面后，智能体走到了哪里？'),
      content:`<div class="st-split st-observe">
        <figure><img width="1500" height="1125" loading="lazy" decoding="async" src="assets/paper/rf03-trajectories.jpg" alt="${t('Codex and VISTA cross the hallway to the bedroom. H0 and Continual Harness stay close to their starting positions.','Codex 和 VISTA 穿过走廊进入卧室，H0 和 Continual Harness 仍在起点附近。')}">
        <figcaption>${t('RF03-L3 · Standard · 20 decisions after camera browsing. Circles mark starts and triangles mark endpoints.','RF03-L3 · 普通指令 · 浏览相机后的 20 次决策。圆圈为起点，三角为终点。')}</figcaption></figure>
        <div><h4>${t('Same model, four harnesses · GPT-6 Astra','同一模型，四种框架 · GPT-6 Astra')}</h4>
        ${comparison([t('Harness','框架'),t('Switch share','相机切换占比'),t('Tasks done','完成整关')],items)}
        <p class="st-copy">${t('Codex and VISTA reached the bedroom. H0 and Continual Harness stayed close to the start. VISTA still failed to finish this laundry task.','Codex 和 VISTA 走到了卧室，H0 和 Continual Harness 仍在起点附近。虽然到达了卧室，VISTA 最终仍未完成这次洗衣任务。')}</p></div></div>`,
      source:t('Figs. 4b & 5 · High-Level · 96 trials per harness','图 4b、图 5 · 高层控制 · 每种框架 96 局'),
      note:t('The map shows one example. Across all 96 independent trials the table counts successful camera-only switches as a share of environment decisions, including rejected requests and excluding R1. The comparison cannot establish a causal effect of switching.','轨迹图展示一个案例。表格覆盖全部 96 个独立任务，切换占比为仅切换相机且成功的次数除以环境决策次数，分母包含被拒请求，排除首轮。不能由此推断减少切换会提高完成率。')
    };
  }
  function transfer(m){
    const [both,gained,lost]=m.transfer;
    const [pairs,goals]=m.shared;
    const stats=[t('Actions saved','动作节省率'),t('Energy saved','能耗节省率')];
    return {
      title:t('Does playing L2 first help on L3?', '先做过 L2，能帮智能体完成 L3 吗？'),
      content:`<div class="st-split"><div>
        <h4>${t('24 matched L3 variants','24 对 L3 任务条件')}</h4>
        <div class="st-stats"><div>${t('Start at L3','直接挑战 L3')}<strong>${ratio(both+lost,24)}</strong></div><div>${t('After L2','先做 L2 再做 L3')}<strong>${ratio(both+gained,24)}</strong></div></div>
        ${paired(m.transfer,[t('Both runs','两次都过'),t('Gained','新增通过'),t('Lost','不再通过'),t('Neither','两次都未过')])}</div>
        <div><h4>${t('Cost to reach the same goals','完成相同目标的成本')}</h4>
        <div class="st-stats">${stats.map((label,i)=>`<div>${label}<strong>${pct(m.savings[i])}</strong></div>`).join('')}</div>
        <p class="st-copy">${goals?t(`Both runs reached ${goals} of the same goals across ${pairs} pairs. Negative savings mean higher costs. L2 costs are excluded.`,`${pairs} 对任务中，两次都达成的目标共 ${goals} 个。节省率为负代表消耗增加。成本只计 L3 阶段。`):t('No goals were reached in both runs, so savings cannot be estimated.','两次都达成的目标为零，无法计算节省率。')}</p></div></div>
        <p class="st-insight">${t('With prior experience, VISTA completed four additional tasks and lost none. Continual Harness dropped from four completions to one.','有过同场景经验后，VISTA 多完成了 4 关，原本能过的关卡也都保住了。Continual Harness 则从 4 关降到了 1 关。')}</p>`,
      source:t('Tables 2–3 · High-Level · 12 scenes × 2 instruction types','表 2、3 · 高层控制 · 12 个场景 × 2 种指令'),
      note:t('L3 starts with a reset scene and energy budget. Each harness carries its own notes, files, visual memory or skills from L2 even if L2 failed. Costs run until the first attainment of each initially unmet goal node reached in both runs. We average over shared nodes within each task, then across tasks. Actions count moves, turns and interactions, including failed attempts. Energy counts movement, blocking and errors before rewards.','两次 L3 的场景和能量预算都重置。各框架按自己的机制保留 L2 笔记、文件、视觉记忆或技能，无需先通过 L2。只统计开局未满足、两次都达成的目标节点。从 L3 开始计到首次达成各节点，先对任务内节点取平均，再对任务取平均。动作计入移动、转向和交互，包括失败的尝试。能耗计入移动、受阻和错误的消耗，未扣除奖励。')
    };
  }
  function emergencies(){
    const total=i=>study.models.reduce((sum,m)=>sum+m.events[i],0);
    const columns=study.humans.map((human,i)=>{
      const count=analysis.difficulty.rows.reduce((sum,r)=>sum+r.completed[i],0);
      return ['L'+(i+1),ratio(count,240)+meter(count,240),ratio(human,240)+meter(human,240,true)];
    });
    return {
      title:t('Can agents handle an emergency and finish the job?', '处理突发事件后，还能完成原任务吗？'),
      content:`<div class="st-split"><div><h4>${t('Task completion by level','各难度整关完成情况')}</h4>
        ${comparison([t('Level','难度'),t('Agents','智能体'),t('Humans','人类')],columns)}</div>
        <div><h4>${t(`L4 · ${total(0)} emergencies triggered`,`L4 · ${total(0)} 局触发突发事件`)}</h4>
        <dl class="st-list">${[t('Reported the problem','明确报告异常'),t('Took a response action','采取应对动作'),t('Resolved the emergency','解决突发事件'),t('Resolved it and finished the task','解决事件并完成主任务')].map((label,i)=>`<div><dt>${label}</dt><dd>${ratio(total(i+1),total(0))}</dd></div>`).join('')}</dl></div></div>
        <p class="st-insight">${t('Agents completed four of 240 L4 trials. Three succeeded after resolving an emergency. One succeeded by preventing it. Humans finished 192 of 240.','智能体在 240 局 L4 中完成了 4 局，其中 3 局在解决突发事件后完成主任务，另 1 局提前预防了事件。人类完成了 192 局。')}</p>`,
      source:t('Tables 2, 4 & 6 · Appendix A.5 · High-Level','表 2、4、6 和附录 A.5 · 高层控制'),
      note:t('Each level pools ten agent configurations × 24 trials and 20 people × 12 first attempts. Two agent runs prevented onset and seven ended early. Report and action counts overlap. An agent can respond without reporting the event.','每级汇总 10 种配置各 24 局，以及 20 名参与者各 12 局首次有效尝试。L4 有 2 局提前预防事件，7 局提前结束。报告与行动可重叠，智能体也可能未报告就直接行动。')
    };
  }
  render();
  root.hidden=false;
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
