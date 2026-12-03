// All plotted values come from the paper data; these are not official reruns.
export function validPaperResults(data) {
  const ids = ['astra-h0','deepseek-h0','fable-h0','opus-h0','qwen35-h0','qwen36-h0','codex-astra','claude-code-opus','vista-astra','continual-astra'];
  if (data?.schema !== 'arc-paper-results-v1' || data.result_kind !== 'historical_paper_reported' || data.official_rerun !== false || !Array.isArray(data.rows) || data.rows.length !== 10) return false;
  if (!Object.entries({track:'G1/F', seed:42, scored_runs_per_condition:1, independent_conditions:96, transfer_target_l3_trials:24, overall_scoring_units:120}).every(([key, value]) => data.protocol?.[key] === value)) return false;
  if (new Set(data.rows.map(row => row?.id)).size !== 10 || !data.rows.every(row => ids.includes(row?.id))) return false;
  for (const row of data.rows) {
    if (typeof row.configuration !== 'string' || typeof row.backbone !== 'string') return false;
    for (const [key, total] of Object.entries({standard:48, abstract:48, independent:96, transfer_target_l3:24, overall:120})) {
      const score = row[key];
      if (!score || score.evaluated !== total || !Number.isInteger(score.completed) || score.completed < 0 || score.completed > total) return false;
      if (key !== 'transfer_target_l3' && (typeof score.percent_reported !== 'string' || !/^\d+(\.\d+)?$/.test(score.percent_reported) || Math.abs(Number(score.percent_reported) - 100 * score.completed / total) > .051)) return false;
    }
    if (row.standard.completed + row.abstract.completed !== row.independent.completed || row.independent.completed + row.transfer_target_l3.completed !== row.overall.completed) return false;
  }
  const human = data.human_reference;
  return human?.participants === 20 && human.evaluated === 960 && Number.isInteger(human.completed) && human.completed >= 0 && human.completed <= 960
    && typeof human.percent_reported === 'string' && /^\d+(\.\d+)?$/.test(human.percent_reported) && Math.abs(Number(human.percent_reported) - 100 * human.completed / 960) <= .0051;
}

export function validPaperAnalysis(data, paper) {
  if (!data || !paper || data.schema !== 'arc-paper-analysis-v1' || data.result_kind !== 'historical_paper_reported' || data.official_rerun !== false) return false;
  if (!paper.source?.sha256 || data.source?.sha256 !== paper.source.sha256 || !Object.entries(paper.protocol).every(([key, value]) => data.protocol?.[key] === value)) return false;
  if (!Array.isArray(data.difficulty?.levels) || data.difficulty.levels.join(',') !== 'L1,L2,L3,L4') return false;
  if (!Array.isArray(data.difficulty?.rows) || !Array.isArray(data.transfer?.rows)) return false;
  if (data.difficulty.rows.length !== paper.rows.length || data.transfer.rows.length !== paper.rows.length) return false;
  if ([...data.difficulty.rows, ...data.transfer.rows].some(row => !row || typeof row.id !== 'string')) return false;
  if (new Set(data.difficulty.rows.map(row => row.id)).size !== paper.rows.length || new Set(data.transfer.rows.map(row => row.id)).size !== paper.rows.length) return false;
  return paper.rows.every(row => {
    const difficulty = data.difficulty.rows.find(item => item.id === row.id);
    const transfer = data.transfer.rows.find(item => item.id === row.id);
    return difficulty?.evaluated_per_level === 24 && Array.isArray(difficulty.completed) && difficulty.completed.length === 4
      && difficulty.completed.every(value => Number.isInteger(value) && value >= 0 && value <= 24)
      && difficulty.completed.reduce((a, b) => a + b, 0) === row.independent.completed
      && transfer?.evaluated_per_condition === 24
      && transfer.independent_l3 === difficulty.completed[2]
      && transfer.after_l2_l3 === row.transfer_target_l3.completed;
  });
}

export function createPaperCharts() {
  let paper = null, analysis = null, metric = 'independent', selected = 'vista-astra';
  const text = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
  const make = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const percent = (value, total) => (100 * value / total).toFixed(1);
  const name = row => row.id === 'astra-h0' ? 'Astra · H0' : row.configuration;
  const axis = () => {
    const node = make('div', 'chart-axis');
    node.setAttribute('aria-hidden', 'true');
    for (const tick of ['0', '25', '50', '75', '100%']) node.append(make('span', '', tick));
    return node;
  };
  const track = (value, className = '') => {
    const node = make('span', 'bar-track'); node.setAttribute('aria-hidden', 'true');
    const fill = make('span', `bar-fill ${className}`); fill.style.width = `${value}%`;
    node.append(fill); return node;
  };
  function highlights() {
    const host = document.querySelector('#paper-highlights'); host.replaceChildren();
    const best = paper.rows.reduce((a, b) => a.independent.completed > b.independent.completed ? a : b);
    const vista = paper.rows.find(row => row.id === 'vista-astra'), astra = paper.rows.find(row => row.id === 'astra-h0');
    const gap = percent(vista.independent.completed - astra.independent.completed, 96);
    const human = paper.human_reference;
    const values = [
      [text('Best agent · independent tasks', '智能体最佳 · 独立条件'), `${best.independent.percent_reported}%`, `${best.configuration} · ${best.independent.completed}/96`],
      [text('Same backbone, different harness', '相同基座，不同执行框架'), `+${gap}`, 'VISTA vs. Astra H0 · GPT-6 Astra', text('pp', '个百分点')],
      [text('Human reference · independent tasks', '人类参考 · 独立条件'), `${human.percent_reported}%`, text(`${human.completed}/960 · ${human.participants} participants`, `${human.completed}/960 · ${human.participants} 位参与者`)]
    ];
    for (const [label, value, detail, unit] of values) {
      const card = make('article', 'paper-highlight');
      const statistic = make('strong', '', value);
      if (unit) statistic.append(make('span', 'highlight-unit', unit));
      card.append(make('h3', '', label), statistic, make('p', '', detail)); host.append(card);
    }
  }
  function completion() {
    const host = document.querySelector('#completion-chart'); host.replaceChildren();
    const notes = {
      independent: ['96 independent tasks: 48 Standard + 48 Abstract.', '96 个独立条件：48 个具体描述 + 48 个抽象描述。'],
      standard: ['48 tasks with concrete instructions.', '48 个具体描述任务。'],
      abstract: ['48 tasks with abstract instructions.', '48 个抽象描述任务。'],
      overall: ['120 scoring units: 96 independent tasks + 24 transfer-target L3 trials.', '120 个计分单元：96 个独立任务 + 24 个迁移目标 L3。']
    };
    document.querySelector('#completion-note').textContent = text(...notes[metric]);
    const list = make('ol', 'completion-bars');
    for (const row of [...paper.rows].sort((a, b) => b[metric].completed - a[metric].completed)) {
      const score = row[metric], item = make('li', 'completion-row');
      const label = make('span', 'bar-label', name(row));
      const result = make('span', 'bar-value', `${score.percent_reported}%`);
      result.append(make('span', 'bar-count', `${score.completed}/${score.evaluated}`));
      item.append(label, track(Number(score.percent_reported), row.id === 'vista-astra' ? 'leading' : ''), result);
      list.append(item);
    }
    host.append(axis(), list);
  }
  function findings() {
    const host = document.querySelector('#paper-findings'); host.replaceChildren();
    if (!analysis) {
      host.append(make('p', 'paper-results-unavailable', text('Detailed analysis is temporarily unavailable.', '详细分析数据暂不可用。'))); return;
    }
    const difficulty = make('article', 'finding-panel');
    const difficultyTitle = make('h3', '', text('Performance across difficulty levels', '不同难度下的表现'));
    difficultyTitle.id = 'difficulty-title';
    const select = make('select', 'result-select'); select.id = 'difficulty-choice';
    select.setAttribute('aria-label', text('Configuration for difficulty analysis', '选择难度分析配置'));
    for (const row of paper.rows) { const option = make('option', '', name(row)); option.value = row.id; select.append(option); }
    select.value = selected;
    const chart = make('div', 'difficulty-chart'); chart.id = 'difficulty-chart'; chart.setAttribute('aria-live', 'polite');
    function drawDifficulty() {
      selected = select.value;
      const row = analysis.difficulty.rows.find(item => item.id === selected);
      chart.replaceChildren(axis());
      const list = make('ol', 'difficulty-bars');
      row.completed.forEach((value, index) => {
        const item = make('li', 'difficulty-row');
        const result = make('span', 'bar-value', `${percent(value, 24)}%`);
        result.append(make('span', 'bar-count', `${value}/24`));
        item.append(make('span', 'bar-label', `L${index + 1}`), track(percent(value, 24)), result); list.append(item);
      });
      chart.append(list);
    }
    select.addEventListener('change', drawDifficulty); drawDifficulty();
    difficulty.append(difficultyTitle, make('p', 'chart-note', text('24 independent tasks per level; L4 adds unexpected events.', '每级 24 个独立条件；L4 加入突发事件。')), select, chart);

    const transfer = make('article', 'finding-panel');
    transfer.append(make('h3', '', text('Prior experience and L3 completion', '已有经验与 L3 完成率')),
      make('p', 'chart-note', text('L3 completion · four harnesses with the Astra backbone.', 'L3 完成情况 · 同一 Astra 基座的四种执行框架。')));
    const legend = make('div', 'chart-legend');
    legend.append(make('span', 'legend-independent', text('Independent L3', '独立 L3')), make('span', 'legend-transfer', text('L3 after L2', '经历 L2 后的 L3')));
    const list = make('ol', 'transfer-bars');
    for (const id of ['astra-h0', 'codex-astra', 'vista-astra', 'continual-astra']) {
      const row = analysis.transfer.rows.find(item => item.id === id), config = paper.rows.find(item => item.id === id);
      const item = make('li', 'transfer-row'); item.append(make('span', 'bar-label', name(config)));
      const pair = make('div', 'bar-pair');
      for (const [key, cls, label] of [['independent_l3', 'baseline', text('Independent L3', '独立 L3')], ['after_l2_l3', '', text('L3 after L2', '经历 L2 后的 L3')]]) {
        const line = make('div', 'paired-line');
        const value = make('span', 'paired-value', `${row[key]}/24`); value.setAttribute('aria-label', `${label}: ${row[key]}/24`);
        line.append(track(percent(row[key], 24), cls), value); pair.append(line);
      }
      item.append(pair); list.append(item);
    }
    transfer.append(legend, list, make('p', 'chart-note transfer-note', text('Each side has 24 L3 trials. Harnesses retain different forms of experience; L2 success is not required.', '每侧 24 个 L3 试验。各框架保留经验的方式不同，L2 不必成功。')));
    host.append(difficulty, transfer);
  }
  function render() {
    for (const button of document.querySelectorAll('[data-result-metric]')) button.disabled = !paper;
    if (!paper) {
      document.querySelector('#paper-highlights').replaceChildren();
      document.querySelector('#paper-findings').replaceChildren();
      document.querySelector('#completion-note').textContent = '';
      document.querySelector('#completion-chart').replaceChildren(make('p', 'paper-results-unavailable', text('Paper results are temporarily unavailable. Please reload.', '论文结果数据暂不可用，请刷新页面。')));
      return;
    }
    highlights(); completion(); findings();
  }
  for (const button of document.querySelectorAll('[data-result-metric]')) button.addEventListener('click', () => {
    metric = button.dataset.resultMetric;
    for (const item of document.querySelectorAll('[data-result-metric]')) item.setAttribute('aria-pressed', String(item === button));
    if (paper) completion();
  });
  new MutationObserver(render).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  return {update(nextPaper, nextAnalysis) { paper = nextPaper; analysis = validPaperAnalysis(nextAnalysis, paper) ? nextAnalysis : null; render(); }};
}
