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
      [text('Best agent · independent trials', '智能体最佳 · 独立条件'), `${best.independent.percent_reported}%`, `${best.configuration} · ${best.independent.completed}/96`],
      [text('Same backbone, different harness', '同一模型，不同框架'), `+${gap}`, text('VISTA vs. H0 · GPT-6 Astra', 'VISTA 与 H0 · GPT-6 Astra'), text('pp', '个百分点')],
      [text('Human reference · independent trials', '人类参考 · 独立条件'), `${percent(human.completed, human.evaluated)}%`, text(`${human.completed}/${human.evaluated} · ${human.participants} participants`, `${human.completed}/${human.evaluated} · ${human.participants} 位参与者`)]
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
    if (metric === 'difficulty') {
      document.querySelector('#completion-note').textContent = text(
        'Each level has 24 independent trials. L4 introduces emergencies.',
        '每级 24 局独立实验，L4 加入突发事件。');
      difficulty(host);
      return;
    }
    const notes = {
      independent: ['Each configuration ran all 48 tasks once with Standard instructions and once with Abstract instructions at seed 42.', '每种配置在种子 42 下运行全部 48 个任务，普通指令和抽象指令各一次。'],
      standard: ['48 tasks with Standard instructions.', '48 个任务均使用普通指令。'],
      abstract: ['48 tasks with Abstract instructions.', '48 个任务均使用抽象指令。'],
      overall: ['The overall score covers 96 independent trials and 24 L3 trials after L2. Only the L3 outcome counts for transfer.', '总计 120 局，包括 96 局独立实验和 24 局 L2 到 L3 的迁移实验。迁移实验只计 L3 的结果。']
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
  function difficulty(host) {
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
    host.append(select, chart);
  }
  function render() {
    if (!analysis && metric === 'difficulty') metric = 'independent';
    for (const button of document.querySelectorAll('[data-result-metric]')) {
      button.disabled = !paper || (button.dataset.resultMetric === 'difficulty' && !analysis);
      button.setAttribute('aria-pressed', String(button.dataset.resultMetric === metric));
    }
    if (!paper) {
      document.querySelector('#paper-highlights').replaceChildren();
      document.querySelector('#completion-note').textContent = '';
      document.querySelector('#completion-chart').replaceChildren(make('p', 'paper-results-unavailable', text('Paper results are temporarily unavailable. Please reload.', '论文结果数据暂不可用，请刷新页面。')));
      return;
    }
    highlights(); completion();
  }
  for (const button of document.querySelectorAll('[data-result-metric]')) button.addEventListener('click', () => {
    metric = button.dataset.resultMetric;
    for (const item of document.querySelectorAll('[data-result-metric]')) item.setAttribute('aria-pressed', String(item === button));
    if (paper) completion();
  });
  new MutationObserver(render).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  return {update(nextPaper, nextAnalysis) { paper = nextPaper; analysis = validPaperAnalysis(nextAnalysis, paper) ? nextAnalysis : null; render(); }};
}
