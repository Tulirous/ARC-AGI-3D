// Appendix tables retain their own denominators and missing-data semantics.
const outcomes = ['success','energy_depleted','rule_hazard','step_cap','model_stop','invalid_output','time_cap','fall'];
const efficiencyMetrics = ['calls_per_task','tokens_per_call_k','tokens_per_success_m'];
const runtimeMetrics = ['wall_seconds_per_trial','model_calls_per_trial','wall_seconds_per_call','simulation_ms_per_env_step'];
const metricFormat = {calls_per_task:['calls',2],tokens_per_call_k:['K tokens',2],tokens_per_success_m:['M tokens',3],wall_seconds_per_trial:['s',1],model_calls_per_trial:['calls',1],wall_seconds_per_call:['s',1],simulation_ms_per_env_step:['ms',0]};
const bilingual = value => value && ['en','zh'].every(lang => typeof value[lang] === 'string' && value[lang].length > 0);
const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
function matchingRows(rows, ids) {
  return Array.isArray(rows) && rows.length === ids.length && new Set(rows.map(row => row?.id)).size === ids.length && rows.every(row => row && ids.includes(row.id));
}
export function validPaperAppendix(data, paper) {
  if (!paper || data?.schema !== 'arc-paper-appendix-v1' || data.result_kind !== 'historical_paper_reported' || data.official_rerun !== false || data.source?.sha256 !== paper.source?.sha256) return false;
  if (!Object.entries(paper.protocol).every(([key, value]) => data.protocol?.[key] === value)) return false;
  const ids = paper.rows.map(row => row.id), end = data.termination, efficiency = data.efficiency, runtime = data.runtime;
  if (!matchingRows(end?.rows, ids) || !matchingRows(efficiency?.rows, ids) || !matchingRows(runtime?.rows, ['astra-h0','codex-astra','continual-astra','vista-astra'])) return false;
  if (end.evaluated_per_configuration !== 120 || efficiency.evaluated_per_configuration !== 96 || runtime.evaluated_per_configuration !== 96) return false;
  if (!Array.isArray(end.categories) || end.categories.length !== outcomes.length || end.categories.some((category, i) => category?.id !== outcomes[i] || !bilingual(category.label))) return false;
  if (![end, efficiency, runtime].every(block => bilingual(block.title) && bilingual(block.note))) return false;
  for (const row of end.rows) {
    if (row.evaluated !== 120 || !row.outcomes || Object.keys(row.outcomes).length !== outcomes.length) return false;
    if (!outcomes.every(key => Number.isInteger(row.outcomes[key]) && row.outcomes[key] >= 0)) return false;
    if (outcomes.reduce((sum, key) => sum + row.outcomes[key], 0) !== 120 || row.outcomes.success !== paper.rows.find(item => item.id === row.id).overall.completed) return false;
    if (![row.goal_peak_reported, row.goal_final_reported].every(value => finite(value) && value <= 1) || row.goal_final_reported > row.goal_peak_reported) return false;
  }
  if (end.aggregate?.evaluated !== 1200 || !outcomes.every(key => end.aggregate.outcomes?.[key] === end.rows.reduce((sum, row) => sum + row.outcomes[key], 0))) return false;
  for (const [block, metrics] of [[efficiency, efficiencyMetrics], [runtime, runtimeMetrics]]) {
    if (!Array.isArray(block.metrics) || block.metrics.length !== metrics.length || block.metrics.some((metric, i) => metric?.id !== metrics[i] || !bilingual(metric.label) || metric.unit !== metricFormat[metric.id][0] || metric.decimals !== metricFormat[metric.id][1])) return false;
  }
  for (const row of efficiency.rows) {
    if (row.evaluated !== 96 || row.completed !== paper.rows.find(item => item.id === row.id).independent.completed) return false;
    for (const key of efficiencyMetrics) {
      const cli = ['codex-astra','claude-code-opus'].includes(row.id);
      const undefinedRate = key === 'tokens_per_success_m' && row.completed === 0;
      if (cli || undefinedRate) {
        const reason = cli ? 'native_mcp_not_reported_in_table_8' : 'zero_completed_tasks';
        if (row[key] !== null || row.missing?.[key] !== reason || !bilingual(efficiency.missing_notes?.[reason])) return false;
      } else if (!finite(row[key]) || row.missing?.[key] !== undefined) return false;
    }
  }
  return runtime.rows.every(row => typeof row.label_as_printed === 'string' && runtimeMetrics.every(key => finite(row[key]) && row[key] > 0));
}

export function createAppendixCharts() {
  const host = document.querySelector('#paper-appendix');
  let paper = null, data = null, efficiencyMetric = efficiencyMetrics[0], runtimeMetric = runtimeMetrics[0];
  const text = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
  const local = value => text(value.en, value.zh);
  const make = (tag, className, content) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  };
  const config = id => id === 'astra-h0' ? 'Astra · H0' : paper.rows.find(row => row.id === id).configuration;
  const number = (value, decimals) => value.toLocaleString('en-US', {minimumFractionDigits:decimals, maximumFractionDigits:decimals});
  function axis(max, unit = '') {
    const line = make('div', 'appendix-axis'); line.setAttribute('aria-hidden','true');
    for (const ratio of [0, .25, .5, .75, 1]) line.append(make('span','', `${number(max * ratio, max < 10 ? 1 : 0)}${ratio === 1 ? unit : ''}`));
    return line;
  }
  // Keep the stored outcome IDs stable and use the paper's Table 7 labels.
  function outcomeLabel(category) {
    switch (category.id) {
      case 'rule_hazard': return text('Level failure','关卡失败');
      case 'step_cap': return text('Decision limit','决策次数上限');
      case 'model_stop': return text('Agent stop','智能体主动停止');
      case 'invalid_output': return text('Invalid output','输出无效');
      case 'time_cap': return text('Time limit','时间上限');
      case 'fall': return text('Robot fall','机器人跌倒');
      default: return local(category.label);
    }
  }
  function termination() {
    const block = data.termination, panel = make('article','appendix-panel termination-panel');
    panel.append(make('h3','', local(block.title)), make('p','chart-note', text('Each configuration ran 96 independent trials and 24 L3 transfer trials.','每种配置共 120 局，包括 96 局独立实验和 24 局 L3 迁移实验。')));
    const legend = make('div','outcome-legend');
    for (const category of block.categories) {
      const item = make('span','outcome-key',outcomeLabel(category)); item.dataset.outcome = category.id; legend.append(item);
    }
    panel.append(legend, axis(120));
    const list = make('ol','appendix-bars');
    const rows = [...block.rows].sort((a,b) => b.outcomes.success - a.outcomes.success);
    for (const row of rows) {
      const item = make('li','appendix-row outcome-row');
      const bar = make('div','outcome-stack'); bar.setAttribute('role','img');
      bar.setAttribute('aria-label', block.categories.map(category => `${outcomeLabel(category)}: ${row.outcomes[category.id]}/120`).join('; '));
      for (const category of block.categories) {
        const value = row.outcomes[category.id];
        if (!value) continue;
        const segment = make('span','outcome-segment', value >= 8 ? String(value) : '');
        segment.dataset.outcome = category.id; segment.style.width = `${value / 120 * 100}%`;
        segment.title = `${outcomeLabel(category)}: ${value}/120`; segment.setAttribute('aria-hidden','true');bar.append(segment);
      }
      item.append(make('span','appendix-label',config(row.id)),bar);list.append(item);
    }
    panel.append(list);
    const details = make('details','appendix-detail');details.append(make('summary','',text('View outcome counts','查看终止原因计数')));
    const wrap = make('div','paper-results-table-wrap');wrap.tabIndex = 0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',text('Scrollable table of outcome counts','可横向滚动的终止原因统计表'));
    const table = make('table','paper-results-table');const head = make('tr');
    for (const label of [text('Configuration','配置'), ...block.categories.map(category => outcomeLabel(category))]) {const cell=make('th','',label);cell.scope='col';head.append(cell);}
    const thead=make('thead');thead.append(head);table.append(thead);const body=make('tbody');
    for(const row of rows){const line=make('tr'),label=make('th','',config(row.id));label.scope='row';line.append(label);for(const key of outcomes)line.append(make('td','',String(row.outcomes[key])));body.append(line);}
    table.append(body);wrap.append(table);details.append(wrap);panel.append(details);
    return panel;
  }
  function resourcePanel(kind) {
    const block = data[kind], panel = make('article',`appendix-panel ${kind}-panel`);
    panel.append(make('h3','',local(block.title)));
    const select=make('select','result-select');select.id=`${kind}-metric`;select.setAttribute('aria-label',text(`${kind === 'efficiency' ? 'Resource' : 'Timing'} metric`,kind === 'efficiency' ? '选择资源用量指标' : '选择耗时指标'));
    for(const metric of block.metrics){const option=make('option','',local(metric.label));option.value=metric.id;select.append(option);}
    select.value=kind === 'efficiency' ? efficiencyMetric : runtimeMetric;
    const chart=make('div','resource-chart');chart.id=`${kind}-chart`;chart.setAttribute('aria-live','polite');
    const note=make('p','chart-note resource-note');
    function draw(){
      const key=select.value,metric=block.metrics.find(item=>item.id===key);
      if(kind==='efficiency')efficiencyMetric=key;else runtimeMetric=key;
      const max=Math.max(...block.rows.map(row=>row[key]??0));
      const ceiling=max > 0 ? Math.ceil(max / (10 ** Math.floor(Math.log10(max)))) * (10 ** Math.floor(Math.log10(max))) : 1;
      chart.replaceChildren(make('p','metric-unit', `${local(metric.label)} · ${metric.unit}`),axis(ceiling));
      const list=make('ol','appendix-bars');
      const rows=[...block.rows].sort((a,b)=>(a[key]??Infinity)-(b[key]??Infinity));
      for(const row of rows){
        const item=make('li','appendix-row resource-row');
        const label=kind==='runtime' ? (row.id==='astra-h0' ? 'Astra (H0)' : row.label_as_printed) : config(row.id);
        const bar=make('span',row[key] === null ? 'bar-track is-missing' : 'bar-track');bar.setAttribute('aria-hidden','true');
        if(row[key]!==null){const fill=make('span',`bar-fill ${row.id==='vista-astra'?'leading':''}`);fill.style.width=`${100*row[key]/ceiling}%`;bar.append(fill);}
        const unavailable=row[key]===null && row.missing[key]==='native_mcp_not_reported_in_table_8';
        const value=make('span','resource-value',row[key]===null?(unavailable?'—':'N/A'):number(row[key],metric.decimals));
        if(row[key]===null)value.title=unavailable
          ? text('Table 8 has no comparable CLI measurement.','表 8 未提供可比的 CLI 数据。')
          : local(block.missing_notes[row.missing[key]]);
        item.append(make('span','appendix-label',label),bar,value);list.append(item);
      }
      chart.append(list);
      if(kind==='efficiency'){
        note.textContent=key==='tokens_per_success_m'
          ? text('Total tokens across 96 independent trials, including failures, divided by completed tasks. A dash marks unavailable CLI data. N/A means no tasks were completed.','96 局独立实验的 token 总用量（含失败局）除以完成任务数。破折号表示缺少可比的 CLI 数据，N/A 表示没有任务完成。')
          : text('Table 8 covers 96 independent trials. A dash marks unavailable CLI data. Token counts use the final provider attempt per logical call.','表 8 统计 96 局独立实验。破折号表示缺少可比的 CLI 数据。每次逻辑调用仅统计最后一次请求消耗的 token。');
      }else{
        note.textContent=key==='simulation_ms_per_env_step'
          ? text('Physics and rendering time per environment step. Model calls and environment steps have different counts, so the two averages cannot be added.','每个环境步的物理仿真与渲染耗时。环境步数和模型调用次数不同，两类平均耗时不能直接相加。')
          : text('Table 9 compares four GPT-6 Astra harnesses over 96 independent trials. Wall time includes execution overhead.','表 9 比较了 GPT-6 Astra 在四种框架下各 96 局独立实验的表现。墙钟时间包含执行开销。');
      }
    }
    select.addEventListener('change',draw);draw();panel.append(select,chart,note);return panel;
  }
  function render(){
    host.replaceChildren();
    if(!data){host.append(make('p','paper-results-unavailable',text('Appendix results are temporarily unavailable.','附录实验数据暂不可用。')));return;}
    const heading=make('div','appendix-heading');heading.append(make('h3','',text('Episode outcomes and execution costs','终局结果与执行成本')),make('p','chart-note',text('Appendix tables 7–9 · High-Level · seed 42','附录表 7–9 · 高层控制 · 种子 42')));
    const pair=make('div','appendix-pair');pair.append(resourcePanel('efficiency'),resourcePanel('runtime'));
    host.append(heading,termination(),pair);
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  return {update(nextPaper,nextData){paper=nextPaper;data=validPaperAppendix(nextData,paper)?nextData:null;render();}};
}
