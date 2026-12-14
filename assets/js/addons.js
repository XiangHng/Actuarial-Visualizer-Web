/* =========================================================================================
   Dylio Lab add-ons (loaded after the core engine; touches no simulation code)
   1. Typed-value inputs next to every slider
   2. Guided tour: shown on every page load, replayable from the "Guide" button,
      fades out slowly when you click anywhere outside the tour card
   ========================================================================================= */
(function(){
  const $ = (id)=>document.getElementById(id);

  /* ---------------- 1. Typed-value inputs ---------------- */
  const MONEY = new Set(['initial','outflow','benefit','terminal']);
  const INTS  = new Set(['nSims','years','tdf','startAge','numPolicies','ramp','crashYr']);
  // Hard limits for typed values. Sliders stretch to follow a typed value; these only stop nonsense.
  const HARD = {
    initial:[0,1e13], ret:[-20,50], vol:[0,100], outflow:[-1e12,1e12], inflation:[0,50],
    nSims:[100,20000], years:[1,100], tdf:[3,100], startAge:[0,110],
    gAlpha:[1e-7,0.01], gBeta:[0.01,0.3], makehamA:[0,0.1],
    numPolicies:[1,100000], benefit:[0,1e10], __bench:[0,30], terminal:[0,1e13], ramp:[0,30], tax:[0,80], gInfl:[0,30], crashYr:[0,100], crashPct:[0,95]
  };
  const MULT = { k:1e3, m:1e6, b:1e9, w:1e4, '万':1e4, '亿':1e8 };

  function parseTyped(str, key){
    const s = String(str).replace(/[,，\s_]/g,'');
    const m = s.match(/^[^\d.+\-]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([kmbw万亿])?/i);
    if(!m) return NaN;
    let v = parseFloat(m[1]);
    if(m[2] && MONEY.has(key)) v *= MULT[m[2].toLowerCase()];
    return v;
  }
  function rawString(v){
    let s = String(+Number(v).toPrecision(10));
    if(/e/i.test(s)) s = Number(v).toFixed(10).replace(/0+$/,'').replace(/\.$/,'');
    return s;
  }

  const defs = sliderDefs.map(([sliderId,valId,key,fmt])=>({sliderId,valId,key,fmt}));
  defs.push({ sliderId:'sldBenchmarkCustom', valId:'valBenchmarkCustom', key:'__bench', fmt:v=>v.toFixed(1)+'%' });

  defs.forEach(({sliderId,valId,key,fmt})=>{
    const slider = $(sliderId), span = $(valId);
    if(!slider || !span) return;
    const getRaw = ()=> key==='__bench' ? benchmarkState.customRate : state[key];
    const labelEl = span.parentElement.querySelector('.field-label');

    const input = document.createElement('input');
    input.type = 'text'; input.inputMode = 'decimal'; input.autocomplete = 'off'; input.spellcheck = false;
    input.className = 'num-input';
    input.title = 'Click to type a value, e.g. 2.5m or 800k';   // English source; i18n.js translates it
    if(labelEl) input.setAttribute('aria-label', labelEl.textContent);
    span.classList.add('val-src');
    span.after(input);

    let dirty = false;
    const mirror = ()=>{ if(document.activeElement !== input) input.value = span.textContent; };
    new MutationObserver(mirror).observe(span, { childList:true, characterData:true, subtree:true });
    mirror();

    const flash = ()=>{ input.classList.remove('bad'); void input.offsetWidth; input.classList.add('bad');
                        setTimeout(()=>input.classList.remove('bad'), 600); };

    function commit(){
      dirty = false;
      let v = parseTyped(input.value, key);
      if(!isFinite(v)){ flash(); input.value = span.textContent; return; }
      const [lo,hi] = HARD[key];
      if(INTS.has(key)) v = Math.round(v);
      if(v < lo || v > hi){ v = Math.min(hi, Math.max(lo, v)); flash(); }
      if(+slider.max < v) slider.max = v;
      if(+slider.min > v) slider.min = v;
      slider.value = v;
      if(key==='__bench') benchmarkState.customRate = v; else state[key] = v;
      span.textContent = fmt(v);
      input.value = document.activeElement===input ? rawString(v) : span.textContent;
      scheduleRecompute(false);
    }

    input.addEventListener('focus', ()=>{ input.value = rawString(getRaw()); input.select(); });
    input.addEventListener('input', ()=>{ dirty = true; });
    input.addEventListener('blur', ()=>{ if(dirty) commit(); mirror(); });
    input.addEventListener('keydown', (e)=>{
      if(e.key==='Enter'){ e.preventDefault(); if(dirty) commit(); input.blur(); }
      else if(e.key==='Escape'){ dirty = false; input.blur(); }
      else if(e.key==='ArrowUp' || e.key==='ArrowDown'){
        e.preventDefault();
        const step = (parseFloat(slider.step) || 1) * (e.shiftKey ? 10 : 1) * (e.key==='ArrowUp' ? 1 : -1);
        const base = parseTyped(input.value, key);
        input.value = rawString((isFinite(base) ? base : getRaw()) + step);
        commit();
        input.select();
      }
    });
  });

  /* ---------------- 1b. Mobile: sticky live-result bar + tab scrolling ---------------- */
  (function(){
    const bar = $('mbar'), btn = $('mbBtn'), pct = $('mbPct'), lvl = $('mbLvl'), gp = $('gaugePct'), gl = $('gaugeLevel'), panel = $('panel');
    if(!bar || !panel) return;
    const mirror = ()=>{ pct.textContent = gp.textContent; pct.style.color = gp.style.color; lvl.textContent = gl.textContent; };
    const mo = new MutationObserver(mirror);
    [gp, gl].forEach(el=> mo.observe(el, { childList:true, characterData:true, subtree:true, attributes:true }));
    mirror();
    let inPanel = false;
    const label = ()=>{ btn.textContent = inPanel ? '↑ ' + t('Charts') : '⚙ ' + t('Parameters'); };
    const update = ()=>{ const v = panel.getBoundingClientRect().top < innerHeight*0.45; if(v!==inPanel){ inPanel = v; label(); } };
    let tick = false;
    addEventListener('scroll', ()=>{ if(tick) return; tick = true; requestAnimationFrame(()=>{ tick = false; update(); }); }, { passive:true });
    btn.addEventListener('click', ()=>{
      const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      if(inPanel) document.querySelector('main').scrollIntoView({ behavior:smooth, block:'start' });
      else panel.scrollIntoView({ behavior:smooth, block:'start' });
    });
    addEventListener('langchange', label);
    update(); label();
    // keep the chosen scenario tab visible in the horizontally scrolling tab strip
    $('scenarioTabs').addEventListener('click', e=>{
      const tab = e.target.closest('.scenario-tab'); if(!tab) return;
      setTimeout(()=>{ const a = document.querySelector('.scenario-tab.active'); if(a) a.scrollIntoView({ inline:'center', block:'nearest', behavior:'smooth' }); }, 0);
    });
  })();

  /* ---------------- 2. Guided tour ---------------- */
  const MARK = '<svg class="dl-mark" viewBox="0 0 48 48" aria-hidden="true">'
    + '<rect x="1" y="1" width="46" height="46" rx="12" fill="#0F1826" stroke="#232D40" stroke-width="1.5"/>'
    + '<path d="M15 24 C23 22.5 30 19.5 36 15.2 C37.6 17.8 38.4 21 38.4 24 C38.4 27 37.6 30.2 36 32.8 C30 28.5 23 25.5 15 24 Z" fill="#46C7B8" fill-opacity="0.22"/>'
    + '<path d="M15 24 C24 23.3 30 21.8 36.8 19.6 M15 24 C24 24.7 30 26.2 36.8 28.4" fill="none" stroke="#46C7B8" stroke-opacity="0.5" stroke-width="1.1" stroke-linecap="round"/>'
    + '<path d="M15 11.5 C29 9.5 38.5 16.5 38.5 24 C38.5 31.5 29 38.5 15 36.5" fill="none" stroke="#46C7B8" stroke-opacity="0.75" stroke-width="2" stroke-linecap="round"/>'
    + '<path d="M15 10.5 V37.5" fill="none" stroke="#46C7B8" stroke-width="3.4" stroke-linecap="round"/>'
    + '<path d="M15 24 C25 24 31 24 35.5 24" fill="none" stroke="#46C7B8" stroke-width="2.4" stroke-linecap="round"/>'
    + '<circle cx="36" cy="24" r="2.6" fill="#D9A441"/></svg>';

  const TXT_ZH = {
    label:'使用导览', back:'上一步', next:'下一步', done:'完成', skip:'跳过', start:'开始导览',
    steps:[
      { title:'欢迎使用精算风险可视化器', body:'30 秒了解怎么用。想关闭时，点击卡片以外的任何地方即可。' },
      { title:'选择场景', body:'从退休、准备金、项目 NPV、房贷四个预设开始。自定义模式可以改变量名称和底层公式。' },
      { title:'设定你的假设', body:'拖动滑块，或点击旁边的数字直接输入。支持简写：2.5m、800k、250万；↑ ↓ 键微调（Shift 加速）。结果即时更新。' },
      { title:'看懂扇形图', body:'实线是中位数路径，阴影带覆盖中间 80% 的模拟结果（P10 到 P90）。鼠标移上去可看数值。' },
      { title:'检查风险', body:'仪表显示风险事件发生的概率；关键指标和洞察文字用白话总结结果。' },
      { title:'保存或分享', body:'复制分享链接可还原你的设置，也可以导出 CSV、PNG 报告卡或 PDF。' }
    ]
  };
  const TXT_EN = {
    label:'Guided tour', back:'Back', next:'Next', done:'Done', skip:'Skip', start:'Start tour',
    steps:[
      { title:'Welcome to the Risk Visualizer', body:'A 30-second tour of how it works. Click anywhere outside this card to close it at any time.' },
      { title:'Choose a scenario', body:'Start from the retirement, reserve, project NPV or mortgage preset. Custom mode lets you rename variables and swap the formula.' },
      { title:'Set your assumptions', body:'Drag a slider, or click the number beside it and type a value. Shortcuts work: 2.5m, 800k, 6.5. The up and down arrow keys nudge it (Shift for bigger steps). Results update live.' },
      { title:'Read the fan chart', body:'The solid line is the median path. The shaded band covers the middle 80% of simulated outcomes (P10 to P90). Hover for exact values.' },
      { title:'Check the risk', body:'The gauge shows the probability that the risk event happens. The KPIs and the insight text summarise the result in plain words.' },
      { title:'Save or share', body:'Copy a share link that restores your settings, or export CSV, a PNG report card or a PDF.' }
    ]
  };

  const targets = [
    null,
    ()=>$('scenarioTabs'),
    ()=>$('sldInitial').closest('.panel-section'),
    ()=>document.querySelector('.fanchart-card'),
    ()=>document.querySelector('.metrics-row'),
    ()=>document.querySelector('.export-bar')
  ];
  const sides = [null,'bottom','right','bottom','top','top'];
  const LAST = TXT_EN.steps.length - 1;
  let TXT = TXT_EN;   // picked at start() so the tour follows the current language

  let root=null, spot=null, card=null, idx=0, raf=0, closing=false, cur=null, reduce=false;

  function render(i){
    idx = i;
    const st = TXT.steps[i];
    root.classList.toggle('dim', i===0);
    let h = '';
    if(i===0){
      h += `<div class="tour-logo">${MARK}<div class="tour-logo-word">Dylio <span>Lab</span></div></div>`;
    } else {
      h += `<div class="tour-count">${i} / ${LAST}</div>`;
    }
    h += `<h3 class="tour-title">${st.title}</h3><p class="tour-body">${st.body}</p><div class="tour-foot">`;
    if(i===0){
      h += `<span class="tour-dots"></span><button class="tour-btn" data-act="close">${TXT.skip}</button>`
         + `<button class="tour-btn primary" data-act="next">${TXT.start}</button>`;
    } else {
      let dots = ''; for(let k=1;k<=LAST;k++) dots += `<i class="${k===i?'on':''}"></i>`;
      h += `<span class="tour-dots">${dots}</span><button class="tour-btn" data-act="back">${TXT.back}</button>`
         + `<button class="tour-btn primary" data-act="${i===LAST?'close':'next'}">${i===LAST?TXT.done:TXT.next}</button>`;
    }
    h += '</div>';
    card.innerHTML = h;
    card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap');
    const el = targets[i] && targets[i]();
    if(el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block:'center' });
    const primary = card.querySelector('.primary');
    if(primary) primary.focus({ preventScroll:true });
  }

  const clamp = (v,a,b)=> Math.min(Math.max(v,a),b);

  function frame(){
    if(!root) return;
    const vw = innerWidth, vh = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, M = 12, gap = 14;
    const el = targets[idx] && targets[idx]();
    if(el){
      const r = el.getBoundingClientRect(), pad = 6;
      const want = { x:r.left-pad, y:r.top-pad, w:r.width+pad*2, h:r.height+pad*2 };
      const f = reduce ? 1 : 0.28;
      if(!cur) cur = Object.assign({}, want);
      else for(const k in want) cur[k] += (want[k]-cur[k]) * f;
      spot.style.transform = `translate(${cur.x}px,${cur.y}px)`;
      spot.style.width = cur.w+'px'; spot.style.height = cur.h+'px';
      const order = [sides[idx],'bottom','top','right','left'];
      let x = vw-cw-M, y = vh-ch-M;               // fallback: bottom-right corner
      for(const s of order){
        let px, py, ok;
        if(s==='bottom'){ px = cur.x+cur.w/2-cw/2; py = cur.y+cur.h+gap; ok = py+ch <= vh-M; }
        else if(s==='top'){ px = cur.x+cur.w/2-cw/2; py = cur.y-ch-gap; ok = py >= M; }
        else if(s==='right'){ px = cur.x+cur.w+gap; py = cur.y+cur.h/2-ch/2; ok = px+cw <= vw-M; }
        else { px = cur.x-cw-gap; py = cur.y+cur.h/2-ch/2; ok = px >= M; }
        if(ok){ x = clamp(px, M, vw-cw-M); y = clamp(py, M, vh-ch-M); break; }
      }
      card.style.transform = `translate(${x}px,${y}px)`;
    } else {
      card.style.transform = `translate(${(vw-cw)/2}px,${Math.max(M,(vh-ch)/2)}px)`;
    }
    raf = requestAnimationFrame(frame);
  }

  function go(d){
    const n = idx + d;
    if(n < 0) return;
    if(n > LAST){ dismiss(); return; }
    render(n);
  }

  function dismiss(){
    if(!root || closing) return;
    closing = true;
    root.classList.add('fading');           // 1.1s opacity fade; pointer events pass through immediately
    const r = root;
    setTimeout(()=>{ if(root===r) teardown(); }, reduce ? 300 : 1200);
  }
  function teardown(){
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey, true);
    root.remove(); root = spot = card = null; cur = null;
  }
  function onKey(e){
    if(!root || closing) return;
    const t = e.target && e.target.tagName;
    if(e.key==='Escape'){ dismiss(); }
    else if(t==='INPUT' || t==='SELECT' || t==='TEXTAREA'){ return; }
    else if(e.key==='ArrowRight'){ go(1); }
    else if(e.key==='ArrowLeft'){ go(-1); }
  }

  function start(){
    if(root) return;
    TXT = (LANG==='zh') ? TXT_ZH : TXT_EN;
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    closing = false; cur = null;
    root = document.createElement('div');
    root.id = 'tour';
    root.innerHTML = '<div class="tour-spot"></div><div class="tour-card" role="dialog" aria-live="polite" tabindex="-1"></div>';
    root.querySelector('.tour-card').setAttribute('aria-label', TXT.label);
    spot = root.firstChild; card = root.lastChild;
    document.body.appendChild(root);
    // Click or tap anywhere outside the card: the tour fades away
    root.addEventListener('pointerdown', (e)=>{ if(!card.contains(e.target)) dismiss(); });
    card.addEventListener('click', (e)=>{
      const b = e.target.closest('[data-act]'); if(!b) return;
      const a = b.dataset.act;
      if(a==='next') go(1); else if(a==='back') go(-1); else dismiss();
    });
    document.addEventListener('keydown', onKey, true);
    render(0);
    raf = requestAnimationFrame(frame);
    requestAnimationFrame(()=>requestAnimationFrame(()=> root && root.classList.add('show')));
  }

  // Language switched while the tour is open: redraw the current step in the new language
  addEventListener('langchange', ()=>{
    if(!root || closing) return;
    TXT = (LANG==='zh') ? TXT_ZH : TXT_EN;
    root.querySelector('.tour-card').setAttribute('aria-label', TXT.label);
    render(idx);
  });

  const helpBtn = $('btnTour');
  if(helpBtn) helpBtn.addEventListener('click', ()=>{ if(root && closing) teardown(); start(); });

  // Shown on every page load (nothing is stored), once the page has settled
  const launch = ()=> setTimeout(start, 300);
  if(window.__splashDone) launch(); else { addEventListener('splash-done', launch, { once:true }); setTimeout(()=>{ if(!window.__splashDone) launch(); }, 6000); }
})();
