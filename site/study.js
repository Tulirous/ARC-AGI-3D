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
    ['Instructions','指令抽象',instructions,true],
    ['Observation','主动观察',observation,false],
    ['Transfer','经验迁移',transfer,true],
    ['Emergencies','突发事件',emergencies,false],
    ['Native replay','原生回放',native,false]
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
    button.addEventListener('click',()=>{active=i;render();});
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
          <h4>${t('Workflow steps mentioned so far','累计提到的流程步骤占比')}<output for="study-round"></output></h4>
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
          <tbody>${row(t('Goals met','达成目标'),m.goals,176)}${row(t('Tasks completed','完成整关'),[task.standard.completed,task.abstract.completed],48)}</tbody></table>
          <h4>${t('48 matched tasks','同一组 48 关的完成情况')}</h4>
          ${paired(m.matched,[t('Both','两种都过'),t('Standard only','仅普通指令'),t('Abstract only','仅抽象指令'),t('Neither','两种都未过')])}
        </div></div>
        <p class="st-insight">${model==='vista-astra'
          ?t('By the end, VISTA had mentioned about 88% of the steps in both conditions. With abstract instructions it met 14 fewer goals and completed six fewer tasks.','到终局时，VISTA 在两种指令下都提到了约 88% 的流程步骤。使用抽象指令时，它少达成了 14 个目标，少完成了 6 关。')
          :t(`At episode end, the agent had mentioned ${pct(m.standard[150])} of the steps with standard instructions and ${pct(m.abstract[150])} with abstract instructions. The coverage curves include ${m.pairs} of 48 pairs. All 48 count towards completion.`,`到终局时，普通指令下累计提到 ${pct(m.standard[150])} 的流程步骤，抽象指令下为 ${pct(m.abstract[150])}。曲线纳入了 ${m.pairs} 对有效文本，完成情况统计全部 48 对任务。`)}</p>`,
      source:t(`Fig. 3 · ${m.pairs}/48 text pairs · G1/F`,`图 3 · ${m.pairs}/48 对有效文本 · G1/F`),
      note:t('Move the slider to compare rounds. Coverage counts reference steps mentioned in public plans and action reports, averaged across task pairs with usable text in both conditions (452/480 pairs across 193 reference stages). Each curve holds its last value after a run ends. End includes R151 if recorded. The 176 goals exclude initially satisfied goals. One run per variant at seed 42.','拖动滑块可以比较各轮。论文共标注 193 个流程步骤。曲线统计公开计划和执行报告中提及的步骤比例，对两种指令下都有有效文本的任务取平均，合计 452/480 对。提前结束后沿用最后一个值，终局包含有记录的第 151 轮。176 个目标只计算开局未满足的目标。每种条件在种子 42 下运行一次。'),
      connect(){
        const slider=$('#study-round'),marker=$('.st-marker'),plot=$('.st-plot');
        function update(n){
          round=Math.min(150,Math.max(0,n));
          const label=round===150?t('End','终局'):'R'+(round+1);
          slider.value=round;
          $('output').textContent=label;
          marker.style.left=(100*round/150)+'%';
          const values=[m.standard[round],m.abstract[round]];
          values.forEach((v,i)=>{
            marker.children[i].style.bottom=v+'%';
            $('.st-readout').children[i].querySelector('b').textContent=pct(v);
          });
          slider.setAttribute('aria-valuetext',label+', '+values.map((v,i)=>labels[i]+' '+pct(v)).join(', '));
        }
        slider.addEventListener('input',()=>update(slider.valueAsNumber));
        for(const b of body.querySelectorAll('[data-round]'))b.onclick=()=>update(+b.dataset.round);
        function point(e){
          const rect=plot.getBoundingClientRect();
          update(Math.round(150*(e.clientX-rect.left)/rect.width));
        }
        plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);point(e);};
        plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))point(e);};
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
        <figure><img width="1500" height="1125" src="assets/paper/rf03-trajectories.jpg" alt="${t('Codex and VISTA cross the hallway to the bedroom. H0 and Continual Harness stay close to their starting positions.','Codex 和 VISTA 穿过走廊进入卧室，H0 和 Continual Harness 仍在起点附近。')}">
        <figcaption>${t('RF03-L3 · Standard · 20 decisions after camera browsing. Circles mark starts and triangles mark endpoints.','RF03-L3 · 普通指令 · 浏览相机后的 20 次决策。圆圈为起点，三角为终点。')}</figcaption></figure>
        <div><h4>${t('Same model, four harnesses · GPT-6 Astra','同一模型，四种框架 · GPT-6 Astra')}</h4>
        ${comparison([t('Harness','框架'),t('Switch share','切换占比'),t('Tasks done','完成整关')],items)}
        <p class="st-copy">${t('Codex and VISTA reached the bedroom. H0 and Continual Harness stayed close to the start. VISTA still failed to finish this laundry task.','Codex 和 VISTA 走到了卧室，H0 和 Continual Harness 仍在起点附近。虽然到达了卧室，VISTA 最终仍未完成这次洗衣任务。')}</p></div></div>`,
      source:t('Figs. 4–5 · G1/F · 96 trials per harness','图 4、5 · G1/F · 每种框架 96 局'),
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
        <h4>${t('Same 24 L3 targets','相同的 24 个 L3 任务')}</h4>
        <div class="st-stats"><div>${t('Start at L3','直接挑战 L3')}<strong>${ratio(both+lost,24)}</strong></div><div>${t('After L2','先做 L2 再做 L3')}<strong>${ratio(both+gained,24)}</strong></div></div>
        ${paired(m.transfer,[t('Both runs','两次都过'),t('Gained','新增通过'),t('Lost','不再通过'),t('Neither','两次都未过')])}</div>
        <div><h4>${t('Cost to reach the same goals','完成相同目标的成本')}</h4>
        <div class="st-stats">${stats.map((label,i)=>`<div>${label}<strong>${pct(m.savings[i])}</strong></div>`).join('')}</div>
        <p class="st-copy">${goals?t(`Both runs reached ${goals} of the same goals across ${pairs} pairs. Negative savings mean higher costs. L2 costs are excluded.`,`${pairs} 对任务中，两次都达成的目标共 ${goals} 个。节省率为负代表消耗增加。成本只计 L3 阶段。`):t('No goals were reached in both runs, so savings cannot be estimated.','两次都达成的目标为零，无法计算节省率。')}</p></div></div>
        <p class="st-insight">${t('With prior experience, VISTA completed four additional tasks and lost none. Continual Harness dropped from four completions to one.','有过同场景经验后，VISTA 多完成了 4 关，原本能过的关卡也都保住了。Continual Harness 则从 4 关降到了 1 关。')}</p>`,
      source:t('Table 3 · G1/F · 12 scenes × 2 instructions','表 3 · G1/F · 12 个场景 × 2 种指令'),
      note:t('L3 starts with a reset scene and energy budget. Each harness carries its own notes, files, visual memory or skills from L2 even if L2 failed. Cost is measured until first reaching a shared goal, averaged over goals per task, then across tasks. Actions include moves, turns and interactions.','两次 L3 的场景和能量预算都重置。各框架按自己的机制保留 L2 笔记、文件、视觉记忆或技能，无需先通过 L2。统计从 L3 开始到首次达成共同目标的成本，先对任务内目标取平均，再对任务取平均。动作包括移动、转向和交互。')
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
      source:t('Table 4 & Appendix A · G1/F','表 4、附录 A · G1/F'),
      note:t('Each level pools ten agent configurations × 24 trials and 20 people × 12 first attempts. Two agent runs prevented onset and seven ended early. Report and action counts overlap. An agent can respond without reporting the event.','每级汇总 10 种配置各 24 局，以及 20 名参与者各 12 局首次有效尝试。L4 有 2 局提前预防事件，7 局提前结束。报告与行动可重叠，智能体也可能未报告就直接行动。')
    };
  }
  function native(){
    const actions=[t('Grasp','抓取'),t('Lift','抬起'),t('Lower','放下'),t('Release','松爪')];
    const times=['89.62','92.44','123.80','130.04'];
    return {
      title:t('Can a passing grasp still distort the cloth?', '任务通过了，布料的形变就合理吗？'),
      content:`<div class="st-frames">${actions.map((a,i)=>`<figure><img width="539" height="361" src="assets/paper/rf03-native-${i+1}.jpg" alt="${a}"><figcaption>${a} <span>${times[i]} s</span></figcaption></figure>`).join('')}</div>
        <div class="st-split st-native"><div><h4>${t('RF03 · Four laundry levels','RF03 · 四个洗衣关卡')}</h4>
        ${comparison([t('Motion','抓取轨迹'),t('Levels passed','关卡通过'),t('Items with inversion','网格翻转衣物')],[[t('Full closure','完全闭合'),ratio(4,4),ratio(14,16)],[t('Revised','调整后'),ratio(4,4),ratio(0,16)]])}</div>
        <div><h4>${t('Quanta X1 Pro/G · Fixed-start replay','Quanta X1 Pro/G · 固定起点回放')}</h4>
        <p class="st-copy">${t('Both motions passed every laundry level. With a smaller finger closure and revised approach and withdrawal, no garment showed local mesh inversion in the sampled replay. The frames show the revised RF03-L1 towel transfer.','两组动作都通过了全部洗衣关卡。减小夹爪闭合量，并调整接近与撤离路径后，采样中没有再发现衣物网格局部翻转。上图是调整后 RF03-L1 的毛巾收纳过程。')}</p></div></div>
        <p class="st-insight">${t('Across the 44 other tasks, physical checks rejected premature success at least once on 31 routes. These reference motions were planned with simulator state and retries. Autonomous Native agents were not scored.','其余 44 关中，有 31 关的任务逻辑过早判定成功，物理检查至少驳回了一次。规划参考动作时使用了仿真真值并允许重试。这里未评测原生控制智能体的自主通关率。')}</p>`,
      source:t('Appendix G · Fig. 11 & Table 12 · Native · 50 Hz','附录 G · 图 11、表 12 · 原生控制 · 50 Hz'),
      note:t('Each count includes all 16 pre-rolled garments, two untouched. Inversion means a tetrahedron had non-positive signed volume ratio. All revised ratios were positive even at 400 Hz. This test cannot exclude self-intersection. All 48 reference routes replayed successfully at fixed starts (seed 42 except RF02-L1 at 44).','16 件预卷衣物中有 2 件未被操作。翻转指至少一个四面体的有向体积比非正。调整后按 400 Hz 复查也全部为正，此检查无法排除自相交。48 条参考轨迹均从固定起点回放通过，其中 RF02-L1 使用种子 44，其余使用 42。')
    };
  }
  render();
  root.hidden=false;
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
