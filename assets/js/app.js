/* =========================================================================================
   Actuarial & Monte Carlo Risk Visualizer — Core Engine & Interaction Logic
   -----------------------------------------------------------------------------------------
   Architecture:
   1. SCENARIOS: scenario config table. Each scenario defines field labels, default
      parameters, the underlying formula type (formulaType), and the summary-text
      template. Switching scenarios only swaps the config, never the calculation
      engine — i.e. "scenario and UI are decoupled."
   2. ENGINE: a single unified Monte Carlo engine. Based on formulaType it dispatches
      to one of four cash-flow evolution formulas:
        - retirement : assets − inflation-adjusted withdrawal (shared skeleton for
                       retirement ruin / mortgage stress testing)
        - insurance  : assets − Gompertz/Makeham mortality-weighted claims
        - npv        : cumulative discounted cash flow (NPV risk assessment)
        - mortgage   : loan balance = balance*(1+floating rate) − payment
   3. STATS: extracts P10/P50/P90, ruin (or success) probability, median key year,
      and the terminal-value distribution from the simulated paths.
   4. RENDER: Chart.js line chart (Fan Chart) + bar chart (histogram) + a native
      SVG gauge.
   5. EXPORT: redraws all three visuals onto one offscreen canvas and exports as
      PNG / PDF.
   ========================================================================================= */

const CHART_LIB_AVAILABLE = (typeof Chart !== 'undefined');
if(!CHART_LIB_AVAILABLE){
  document.getElementById('chartLibError').style.display = '';
  console.error('Chart.js failed to load — the chart area will be unavailable, but the rest of the app (calculations, KPIs, summary) still works.');
}

/* ---------------------------- 0. Theme, schedule & helpers ---------------------------- */
let RND=Math.random, curveInst=null;
const SCHED={on:false,ret:[],cf:[]};
function TH(){const c=getComputedStyle(document.documentElement),g=n=>c.getPropertyValue(n).trim();return{acc:g('--teal'),grid:g('--border-soft'),tick:g('--text-faint'),tipBg:g('--panel-raised'),tipBd:g('--border'),txt:g('--text'),dim:g('--text-dim'),red:g('--red'),gold:g('--gold'),bg:g('--bg'),panel:g('--panel')};}
function rgba(h,a){h=(h||'#46C7B8').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;}
function pn(x){x=String(x).replace(/[,\s]/g,'');if(!x)return NaN;const m=x.match(/^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)([kmbw万亿])?$/i);if(!m)return NaN;return parseFloat(m[1])*({k:1e3,m:1e6,b:1e9,w:1e4,'万':1e4,'亿':1e8}[(m[2]||'').toLowerCase()]||1);}
function rng32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
(function(){
  const R=document.documentElement,$=id=>document.getElementById(id);let th='ink',ac='';
  try{th=localStorage.getItem('dl-theme')||'ink';ac=localStorage.getItem('dl-accent')||'';}catch(e){}
  function apply(){R.dataset.theme=th;if(ac)R.style.setProperty('--teal',ac);else R.style.removeProperty('--teal');
    $('selTheme').value=th;$('accentPick').value=/^#[0-9a-f]{6}$/i.test(TH().acc)?TH().acc:'#46c7b8';
    try{localStorage.setItem('dl-theme',th);localStorage.setItem('dl-accent',ac);}catch(e){}
    try{if(lastResult)refreshDisplayOnly();}catch(e){}}
  $('selTheme').onchange=e=>{th=e.target.value;ac='';apply();};
  $('accentPick').oninput=e=>{ac=e.target.value;apply();};
  apply();
})();
function syncSchedTable(force){
  const tb=document.getElementById('schedTable'),Y=state.years|0;
  if(!SCHED.on||(!force&&tb.dataset.y==Y))return;
  let h=`<tr><th>${t('Yr')}</th><th>${t('Return %')}</th><th>${t('Cash flow')}</th></tr>`;
  for(let i=1;i<=Y;i++)h+=`<tr><td>${i}</td><td><input data-k="ret" data-i="${i}" value="${isFinite(SCHED.ret[i])?SCHED.ret[i]:''}" placeholder="${t('mean')}"></td><td><input data-k="cf" data-i="${i}" value="${isFinite(SCHED.cf[i])?SCHED.cf[i]:''}" placeholder="${t('default')}"></td></tr>`;
  tb.innerHTML=h;tb.dataset.y=Y;
}
function syncAuxUI(){ syncAux2();
  const $=id=>document.getElementById(id);
  $('chkSched').checked=SCHED.on;$('schedBody').style.display=SCHED.on?'':'none';
  $('chkLock').checked=!!state.lock;$('seedIn').value=state.seed;$('chkDecr').checked=!!state.decr;$('chkStoch').checked=!!state.stoch;
  $('thrIn').value=state.thr||0;$('evtSel').value=SCENARIOS.custom.eventMode;
  $('schedHint').textContent=t('+ money in (contributions, premiums, revenue) · − money out (withdrawals, payments). Blank cells fall back to the main assumptions. NPV scenario: Cash flow = that year’s inflow, Return = growth.');
  syncSchedTable(true);
}
(function(){
  const $=id=>document.getElementById(id);
  $('chkSched').onchange=e=>{SCHED.on=e.target.checked;$('schedBody').style.display=SCHED.on?'':'none';syncSchedTable(true);scheduleRecompute(true);};
  $('schedTable').addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;SCHED[k][+e.target.dataset.i]=pn(e.target.value);scheduleRecompute(false);});
  $('btnSchedClear').onclick=()=>{SCHED.ret=[];SCHED.cf=[];syncSchedTable(true);scheduleRecompute(true);};
  $('btnSchedFill').onclick=()=>{const ft=SCENARIOS[currentScenarioId].formulaType;SCHED.ret=[];SCHED.cf=[];
    for(let t=1;t<=state.years;t++){SCHED.ret[t]=state.ret;
      SCHED.cf[t]=ft==='retirement'?-state.outflow*Math.pow(1+state.inflation/100,t-1):ft==='npv'?state.outflow*Math.pow(1+state.ret/100,t)*(1-(state.tax||0)/100)*(state.ramp>0?Math.min(1,t/state.ramp):1):ft==='mortgage'?-state.outflow:0;
      SCHED.cf[t]=Math.round(SCHED.cf[t]);}
    syncSchedTable(true);scheduleRecompute(true);};
  $('btnSchedPaste').onclick=()=>{const rows=$('schedPaste').value.split(/\r?\n/).map(r=>r.trim()).filter(Boolean);if(!rows.length)return;
    SCHED.ret=[];SCHED.cf=[];
    rows.forEach((r,i)=>{const c=r.split(/[\t,;]+|\s{2,}/).map(pn);if(c.length>=2){SCHED.ret[i+1]=c[0];SCHED.cf[i+1]=c[1];}else SCHED.cf[i+1]=c[0];});
    SCHED.on=true;$('chkSched').checked=true;$('schedBody').style.display='';
    const sl=$('sldYears'),n=Math.min(100,Math.max(rows.length,1));if(+sl.max<n)sl.max=n;sl.value=n;sl.dispatchEvent(new Event('input'));
    syncSchedTable(true);scheduleRecompute(true);};
  $('evtSel').onchange=e=>{SCENARIOS.custom.eventMode=e.target.value;scheduleRecompute(true);};
  $('thrIn').onchange=e=>{const v=pn(e.target.value);state.thr=isFinite(v)?v:0;e.target.value=state.thr;scheduleRecompute(true);};
  $('chkLock').onchange=e=>{state.lock=e.target.checked;scheduleRecompute(true);};
  $('seedIn').onchange=e=>{state.seed=Math.round(pn(e.target.value))||1;e.target.value=state.seed;scheduleRecompute(true);};
  $('chkDecr').onchange=e=>{state.decr=e.target.checked;scheduleRecompute(true);};
  $('chkStoch').onchange=e=>{state.stoch=e.target.checked;scheduleRecompute(true);};
})();

const LTAB={on:false,q:{},min:0,max:0};let tornInst=null,SOLVED=null,AUXLAST=null;
function lite(cfg,sc){const c=Object.assign({},cfg,{nSims:Math.min(cfg.nSims,2000),lock:true});const r=analyzeResults(runMonteCarlo(c),c,sc);return{p:r.eventProb,m:r.p50[c.years]};}
function runSens(){
  if(!lastResult)return;const {cfg,sc}=lastResult,$=id=>document.getElementById(id),met=$('sensMetric').value,ft=cfg.formulaType,base=lite(cfg,sc)[met];
  const L=[['ret','Mean return / growth',2,'+'],['vol','Volatility',5,'+'],['initial','Initial amount',.2,'*']];
  if(ft!=='insurance')L.push(['outflow','Annual cash flow',.2,'*']);
  if(ft!=='mortgage')L.push(['inflation',ft==='npv'?'Discount rate':'Inflation / growth',1,'+']);
  if(ft==='insurance')L.push(['benefit','Benefit per policy',.2,'*'],['gBeta','Mortality slope β',.005,'+']);
  if(ft==='npv'&&cfg.terminal)L.push(['terminal','Terminal value',.2,'*']);
  const rows=[];
  L.forEach(([k,n,d,m])=>{const b=cfg[k];if(b===undefined||(m==='*'&&!b))return;const v=x=>m==='*'?b*(1+x*d):b+x*d;
    const lo=lite(Object.assign({},cfg,{[k]:k==='vol'?Math.max(.5,v(-1)):v(-1)}),sc)[met],hi=lite(Object.assign({},cfg,{[k]:v(1)}),sc)[met];
    rows.push({n:`${t(n)} ±${m==='*'?d*100+'%':d+(k==='gBeta'?'':'pp')}`,lo,hi});});
  rows.sort((a,b)=>Math.abs(b.hi-b.lo)-Math.abs(a.hi-a.lo));
  const k=met==='p'?100:1,f=met==='p'?x=>(x*100).toFixed(1)+'%':fmtMoney,T=TH();
  if(tornInst)tornInst.destroy();
  tornInst=new Chart($('tornadoChart').getContext('2d'),{type:'bar',data:{labels:rows.map(r=>r.n),datasets:[{label:t('Input lower'),data:rows.map(r=>[base*k,r.lo*k]),backgroundColor:rgba(T.gold,.85)},{label:t('Input higher'),data:rows.map(r=>[base*k,r.hi*k]),backgroundColor:rgba(T.acc,.85)}]},
    options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,animation:{duration:200},plugins:{legend:{labels:{color:T.dim}},tooltip:{backgroundColor:T.tipBg,borderColor:T.tipBd,borderWidth:1,titleColor:T.txt,bodyColor:T.dim,callbacks:{label:i=>`${i.dataset.label}: ${f(i.raw[1]/k)}`}}},
    scales:{x:{grid:{color:T.grid},ticks:{color:T.tick,callback:v=>f(v/k)}},y:{grid:{display:false},ticks:{color:T.dim}}}}});
  $('solveOut').textContent=t('Base {base} ({n} paths, same seed). Each bar shows the result when that input moves down (gold) or up (accent); longest bar = biggest driver.',{base:f(base),n:Math.min(cfg.nSims,2000)});AUXLAST='sens';
}
function runSolve(){
  if(!lastResult)return;const {cfg,sc}=lastResult,$=id=>document.getElementById(id),out=$('solveOut'),ft=cfg.formulaType;
  if(ft!=='retirement'&&ft!=='mortgage'){out.textContent=t('Solver applies to withdrawal / payment models (retirement, goal, longevity, mortgage, custom).');AUXLAST='solve';return;}
  const tg=Math.min(.99,Math.max(.001,(pn($('solveTarget').value)||5)/100)),sg=ft==='mortgage'?-1:1,g=x=>sg*(lite(Object.assign({},cfg,{outflow:x}),sc).p-tg);
  const span=Math.abs(cfg.initial)*.6+Math.abs(cfg.outflow)*5+1;let lo=ft==='mortgage'?0:-span,hi=ft==='mortgage'?Math.abs(cfg.initial)+1:span;
  if(g(lo)>0){out.textContent=t('Target not reachable even at the most favourable flow tested.');AUXLAST='solve';return;}
  if(g(hi)<0){out.textContent=t('Target is met across the whole range tested — the constraint is not binding.');AUXLAST='solve';return;}
  for(let i=0;i<18;i++){const m=(lo+hi)/2;g(m)<=0?lo=m:hi=m;}
  const x=Math.round((lo+hi)/2);SOLVED=x;
  const pT=(tg*100).toFixed(1),txt=ft==='mortgage'?t('Minimum annual payment for ≤{p}% event probability: {x}',{p:pT,x:fmtMoney(x)}):x>=0?t('Maximum annual withdrawal for ≤{p}% event probability: {x} ({pct}% of initial)',{p:pT,x:fmtMoney(x),pct:cfg.initial?(x/cfg.initial*100).toFixed(2):'—'}):t('Required annual contribution for ≤{p}% event probability: {x}',{p:pT,x:fmtMoney(-x)});AUXLAST='solve';
  out.innerHTML=txt+' &nbsp;<button class="export-btn" id="btnApplySolve" style="padding:3px 10px;display:inline-flex">'+t('Apply')+'</button>';
  $('btnApplySolve').onclick=()=>{const sd=$('sldOutflow');if(+sd.max<SOLVED)sd.max=SOLVED;if(+sd.min>SOLVED)sd.min=SOLVED;sd.value=SOLVED;sd.dispatchEvent(new Event('input'));};
}
function syncAux2(){
  const $=id=>document.getElementById(id),sc=SCENARIOS[currentScenarioId],ins=sc.formulaType==='insurance';
  $('chkReal').checked=!!state.real;$('npvSection').style.display=sc.formulaType==='npv'?'':'none';
  $('insuranceSection').style.display=(ins||sc.longevity)?'':'none';
  ['sldNumPolicies','sldBenefit','chkDecr','chkStoch'].forEach(id=>{$(id).closest('.field,.toggle-row').style.display=ins?'':'none';});
  $('chkLong').checked=!!SCENARIOS.custom.longevity;
}
(function(){
  const $=id=>document.getElementById(id);
  $('btnSens').onclick=runSens;$('btnSolve').onclick=runSolve;
  $('chkReal').onchange=e=>{state.real=e.target.checked;scheduleRecompute(true);};
  $('chkLong').onchange=e=>{SCENARIOS.custom.longevity=e.target.checked;syncAux2();scheduleRecompute(true);};
  let LT_FN=null;
  function setLt(fn){LT_FN=fn;$('ltStatus').textContent=fn();}
  window.__refreshLt=()=>{if(LT_FN)$('ltStatus').textContent=LT_FN();};
  function applyLT(){
    const k=$('chkLTk').checked?1000:1,q={};let n=0;
    $('ltPaste').value.split(/\r?\n/).forEach(r=>{const c=r.trim().split(/[\s,;\t]+/).map(Number);if(c.length>=2&&Number.isInteger(c[0])&&c[0]>=0&&isFinite(c[1])){const v=c[1]/k;if(v>=0&&v<=1){q[c[0]]=v;n++;}}});
    if(n<2){setLt(()=>t('Need at least 2 valid rows: age, qx between 0 and 1 (tick “per 1,000” if needed).'));LTAB.on=false;scheduleRecompute(true);return;}
    const ages=Object.keys(q).map(Number),mn=Math.min(...ages),mx=Math.max(...ages);let gaps=0;
    for(let a=mn+1;a<=mx;a++)if(q[a]===undefined){q[a]=q[a-1];gaps++;}
    Object.assign(LTAB,{on:true,q,min:mn,max:mx});
    setLt(()=>[t('Loaded {n} ages ({min}–{max}).',{n,min:mn,max:mx}),gaps?t(' {n} missing ages filled from the previous age.',{n:gaps}):'',t(' Ages outside the table use the nearest edge value; Gompertz sliders are bypassed.')].map(x=>x.trim()).filter(Boolean).join(LANG==='zh'?'':' '));
    scheduleRecompute(true);
  }
  $('chkLT').onchange=e=>{$('ltBody').style.display=e.target.checked?'':'none';if(!e.target.checked){LTAB.on=false;scheduleRecompute(true);}else if($('ltPaste').value.trim())applyLT();};
  $('btnLTApply').onclick=applyLT;
  $('btnLTGomp').onclick=()=>{LTAB.on=false;let t='';for(let a=0;a<=110;a++)t+=a+', '+Math.min(1,mortalityRate(a,state.gAlpha,state.gBeta,state.makeham,state.makehamA)).toFixed(6)+'\n';$('ltPaste').value=t;$('chkLTk').checked=false;applyLT();};
})();

/* ---------------------------- 1. Scenario Configuration ---------------------------- */
const SCENARIOS = {
  retirement: {
    name: 'Retirement Ruin Simulation', tagline: 'FIRE & Retirement Ruin', formulaType: 'retirement',
    labels: {
      initial:'Initial Assets', ret:'Mean Annual Return (%)', vol:'Annual Volatility (%)',
      outflow:'Annual Withdrawal', inflation:'Inflation Rate (%)'
    },
    defaults:{ initial:2000000, ret:6, vol:15, outflow:80000, inflation:2.5, years:30, nSims:3000, dist:'normal', tdf:6 },
    fanchartTitle:'Asset Trajectory Fan Chart',
    gaugeTitle:'RUIN PROBABILITY',
    kpi1Label:'Median Year of Ruin',
    histDesc:'Distribution of year-N terminal asset balance across all paths',
    eventMode:'ruin',   // crossing 0 counts as "ruin"
    summary:(s)=>{
      if(s.eventProb<=0) return `At <span class="hl-teal">${s.vol}%</span> volatility and a <span class="hl-teal">${s.ret}%</span> expected return, funds <span class="hl-teal">never run out</span> within the horizon — the plan looks fairly resilient.`;
      const yearTxt = s.medianEventYear!=null ? `by year <span class="hl">${s.medianEventYear}</span>` : `within the horizon`;
      return `At <span class="hl">${s.vol}%</span> volatility and a <span class="hl">${s.ret}%</span> expected return, the probability of running out of money ${yearTxt} is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>.`;
    }
  },
  insurance: {
    name:'Actuarial Reserve Sensitivity', tagline:'Reserve & Gompertz', formulaType:'insurance',
    labels:{
      initial:'Initial Reserve', ret:'Expected Portfolio Return (%)', vol:'Portfolio Volatility (%)',
      outflow:'(auto-computed from mortality model)', inflation:'Expense Inflation (%)'
    },
    defaults:{ initial:50000000, ret:5, vol:12, outflow:0, inflation:2, years:30, nSims:3000, dist:'normal', tdf:6,
               startAge:65, gAlpha:0.00005, gBeta:0.085, makeham:false, makehamA:0.001, numPolicies:200, benefit:300000 },
    fanchartTitle:'Reserve Fan Chart',
    gaugeTitle:'RESERVE DEPLETION PROBABILITY',
    kpi1Label:'Median Year of Depletion',
    histDesc:'Distribution of year-N terminal reserve balance across all paths',
    eventMode:'ruin',
    summary:(s)=>{
      if(s.eventProb<=0) return `Combining the Gompertz mortality model (α=${s.gAlpha}, β=${s.gBeta}) with <span class="hl-teal">${s.vol}%</span> investment volatility, the reserve <span class="hl-teal">never depletes</span> within the horizon — claims pressure looks manageable.`;
      const yearTxt = s.medianEventYear!=null ? `around year <span class="hl">${s.medianEventYear}</span>` : `near the end of the horizon`;
      return `Combining the Gompertz mortality model with <span class="hl">${s.vol}%</span> market volatility, the probability of the reserve depleting within the policy term is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>, with a median depletion year ${yearTxt}.`;
    }
  },
  npv:{
    name:'Project NPV Risk Assessment', tagline:'Corporate Capital at Risk', formulaType:'npv',
    labels:{
      initial:'Initial Investment', ret:'Mean Cash-Flow Growth Rate (%)', vol:'Cash-Flow Volatility (%)',
      outflow:'Expected Annual Cash Inflow', inflation:'Discount Rate (%)'
    },
    defaults:{ initial:5000000, ret:3, vol:20, outflow:900000, inflation:8, years:10, nSims:3000, dist:'normal', tdf:6 },
    fanchartTitle:'Cumulative NPV Fan Chart',
    gaugeTitle:'PROBABILITY OF LOSS',
    kpi1Label:'Median Payback Year',
    histDesc:'Distribution of year-N cumulative NPV across all paths',
    eventMode:'end_negative',
    summary:(s)=>{
      const yearTxt = s.medianEventYear!=null ? `pays back around year <span class="hl-teal">${s.medianEventYear}</span>` : `<span class="hl-red">never pays back</span> within the horizon`;
      return `Under <span class="hl">${s.vol}%</span> cash-flow volatility and an <span class="hl">${s.inflation}%</span> discount rate, the probability the project's NPV is negative (a loss) is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>; the median path ${yearTxt}.`;
    }
  },
  mortgage:{
    name:'Mortgage Stress Test', tagline:'Mortgage Stress Test', formulaType:'mortgage',
    labels:{
      initial:'Loan Principal', ret:'Mean Floating Rate (%)', vol:'Rate Volatility (%)',
      outflow:'Annual Payment', inflation:'(not used in this scenario)'
    },
    defaults:{ initial:3000000, ret:4.5, vol:2.5, outflow:200000, inflation:0, years:25, nSims:3000, dist:'t', tdf:6 },
    fanchartTitle:'Loan Balance Fan Chart',
    gaugeTitle:'FAILURE TO PAY OFF PROBABILITY',
    kpi1Label:'Median Payoff Year',
    histDesc:'Distribution of remaining balance at year N (loan maturity) across all paths',
    eventMode:'end_positive',
    summary:(s)=>{
      const yearTxt = s.medianEventYear!=null ? `most paths pay off early, around year <span class="hl-teal">${s.medianEventYear}</span>` : `most paths <span class="hl-red">fail to pay off within the loan term</span>`;
      return `Under <span class="hl">${s.vol}%</span> rate volatility, the probability of still owing a balance at loan maturity is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>; ${yearTxt}.`;
    }
  },
  longevity:{
    name:'Retirement & Longevity', tagline:'Will the money outlast me?', formulaType:'retirement',
    longevity:true,
    labels:{initial:'Retirement Savings',ret:'Mean Annual Return (%)',vol:'Annual Volatility (%)',outflow:'Annual Withdrawal',inflation:'Withdrawal Inflation (%)'},
    defaults:{initial:1500000,ret:5,vol:12,outflow:70000,inflation:2.5,years:40,nSims:3000,dist:'normal',tdf:6,startAge:62,gAlpha:0.00005,gBeta:0.085,makeham:false,makehamA:0.001,numPolicies:200,benefit:300000},
    fanchartTitle:'Savings Fan Chart (alive or not)', gaugeTitle:'PROBABILITY OF OUTLIVING MONEY', kpi1Label:'Median Year Money Runs Out', histDesc:'Distribution of year-N balance across all paths', eventMode:'ruin',
    summary:(s)=>`Money runs out <b>while you are still alive</b> in <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span> of simulations. Ruin after death is not counted — switch the life table or Gompertz parameters to match your own health and sex.`
  },
  goal:{
    name:'Savings Goal (Education / House)', tagline:'Will I hit my target?', formulaType:'retirement',
    labels:{initial:'Current Savings',ret:'Expected Return (%)',vol:'Volatility (%)',outflow:'Annual Flow (− = contribute)',inflation:'Flow Growth (%)'},
    defaults:{initial:20000,ret:6,vol:12,outflow:-18000,inflation:0,years:15,nSims:3000,dist:'normal',tdf:6,thr:250000,real:true,gInfl:3},
    fanchartTitle:'Savings Growth Fan Chart', gaugeTitle:'PROBABILITY OF MISSING TARGET', kpi1Label:'Median Year Target Reached', histDesc:'Distribution of year-N savings (today’s money)', eventMode:'end_negative',
    summary:(s)=>`With steady contributions, the chance of ending <b>below your target</b> (in today’s money) is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>. Use the solver below to find the contribution that hits your comfort level.`
  },
  rental:{
    name:'Rental Property Investment', tagline:'Real Estate NPV', formulaType:'npv',
    labels:{initial:'Equity Invested (deposit + costs)',ret:'Rent Growth (%)',vol:'Rent / Vacancy Volatility (%)',outflow:'Year-1 Net Rent (after costs)',inflation:'Discount Rate (%)'},
    defaults:{initial:500000,ret:2.5,vol:15,outflow:30000,inflation:6,years:15,nSims:3000,dist:'normal',tdf:6,terminal:650000,ramp:0,tax:0},
    fanchartTitle:'Cumulative NPV Fan Chart (incl. sale)', gaugeTitle:'PROBABILITY OF LOSS', kpi1Label:'Median Payback Year', histDesc:'Distribution of year-N cumulative NPV incl. sale value', eventMode:'end_negative',
    summary:(s)=>`Counting rent and a sale at the end, the probability this property has a <b>negative NPV</b> at the discount rate is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>. Enter the yearly rent or a vacancy year in the schedule for a more realistic path.`
  },
  startup:{
    name:'Business / Startup Venture', tagline:'Ramp-up NPV', formulaType:'npv',
    labels:{initial:'Upfront Investment',ret:'Cash-Flow Growth (%)',vol:'Cash-Flow Volatility (%)',outflow:'Full-Run-Rate Annual Cash Inflow',inflation:'Discount Rate (%)'},
    defaults:{initial:300000,ret:3,vol:40,outflow:150000,inflation:12,years:10,nSims:3000,dist:'t',tdf:4,terminal:400000,ramp:4,tax:15},
    fanchartTitle:'Cumulative NPV Fan Chart (venture)', gaugeTitle:'PROBABILITY OF LOSS', kpi1Label:'Median Payback Year', histDesc:'Distribution of year-N cumulative NPV incl. exit value', eventMode:'end_negative',
    summary:(s)=>`Cash flow ramps up over the first years, with fat-tailed volatility; the probability the venture ends with a <b>negative NPV</b> is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>.`
  },
  custom:{
    name:'Custom / Expert Mode', tagline:'Custom / Expert Mode', formulaType:'retirement',
    labels:{ initial:'Initial Amount', ret:'Mean Annual Return (%)', vol:'Annual Volatility (%)', outflow:'Annual Cash Outflow', inflation:'Adjustment Rate (%)' },
    defaults:{ initial:1000000, ret:6, vol:15, outflow:50000, inflation:2, years:25, nSims:3000, dist:'normal', tdf:6,
               startAge:65, gAlpha:0.00005, gBeta:0.085, makeham:false, makehamA:0.001, numPolicies:200, benefit:300000 },
    fanchartTitle:'Custom Simulation Fan Chart',
    gaugeTitle:'Custom Risk Metric',
    kpi1Label:'Median Key-Event Year',
    histDesc:'Distribution of the year-N terminal value across all paths',
    eventMode:'ruin',
    summary:(s)=>{
      const yearTxt = s.medianEventYear!=null ? `around year ${s.medianEventYear}` : `within the horizon`;
      return `Under your custom parameters, the probability of the risk event triggering ${yearTxt} is <span class="${s.eventProb>0.3?'hl-red':'hl'}">${(s.eventProb*100).toFixed(1)}%</span>. Use the left panel to switch the underlying formula type and naming to build your own model.`;
    }
  }
};

/* ---------------------------- Global State ---------------------------- */
let currentScenarioId = 'retirement';
let state = {}; // Adjustable parameters for the current scenario (copied from defaults)
let lastResult = null; // Most recent simulation result, used by the export functions
let fanChartInstance = null;
let histChartInstance = null;
let recomputeScheduled = false;
let syncing = false; // Set true while batch-syncing sliders on scenario switch, to avoid redundant recomputes

/* Currency symbol table: display formatting only, never used in any calculation */
const CURRENCY_SYMBOLS = {
  CNY:'¥', MYR:'RM', USD:'$', SGD:'S$', EUR:'€', GBP:'£', JPY:'¥', HKD:'HK$', AUD:'A$'
};
let uiState = { currency:'USD', symbol:'$', numberStyle:'intl' };

/* Risk-free benchmark rate reference table (approximate historical ranges, for illustrative comparison only — not live data) */
const BENCHMARK_RATES = {
  MY_EPF:5.5, MY_FD:3.0, SG_CPF:4.0, CN_DEPOSIT:2.0, US_TREASURY:4.5, UK_GILT:4.2
};
let benchmarkState = { enabled:false, country:'MY_EPF', customRate:3.0 };

/* Parameter snapshots (up to 3, session-only) for side-by-side comparison of different assumptions */
let snapshots = [];
let pendingSharedState = null; // Parameters parsed from a share-link URL hash, pending application
let sessionRunCount = 0; // Number of simulation runs in this session (local count only, see note at bottom)

/* ---------------------------- Global usage counter (optional, needs your own backend) ----------------------------
   Left empty by default = feature fully off, no number is ever shown (we will never fake a
   "used by XX people worldwide" figure). If you deploy the companion Cloudflare Worker (see the
   counter-worker/ folder), paste its URL here, e.g. 'https://your-counter.your-subdomain.workers.dev',
   to enable the global-count badge on page load. Failed requests or an empty endpoint are silently
   ignored and never affect the core app. */
const GLOBAL_COUNTER_ENDPOINT = '';

/* ---------------------------- 2. Random Number Generator (RNG) ---------------------------- */
// Box-Muller transform: generates standard-normal random numbers
function sampleNormal(){
  let u=0, v=0;
  while(u===0) u = RND();
  while(v===0) v = RND();
  return Math.sqrt(-2.0*Math.log(u)) * Math.cos(2.0*Math.PI*v);
}
// Chi-squared(df) = sum of df squared standard normals, used to build a Student-t draw (for fat-tail / black-swan modeling)
function gammaK(k){const d=k-1/3,c=1/Math.sqrt(9*d);for(;;){let z,v;do{z=sampleNormal();v=1+c*z;}while(v<=0);v=v*v*v;const u=RND();if(u<1-0.0331*z*z*z*z||Math.log(u)<0.5*z*z+d*(1-v+Math.log(v)))return d*v;}}
function sampleStudentT(df){ // chi2(df)=2*Gamma(df/2): O(1) instead of df normals
  const t=sampleNormal()/Math.sqrt(2*gammaK(df/2)/df);
  return t/(df>2?Math.sqrt(df/(df-2)):1); // unit variance, comparable to the normal case
}
function sampleShock(dist, tdf){
  if(dist==='t') return sampleStudentT(tdf);
  return sampleNormal(); // the log-normal case is also built from a standard normal (see the npv/mortgage branches below)
}

/* ---------------------------- 3. Gompertz / Gompertz-Makeham Mortality ---------------------------- */
// mu(x) = A + alpha * e^(beta * x); the A term is the Makeham constant (accidental hazard)
function mortalityForce(age, gAlpha, gBeta, makeham, makehamA){
  const gompertzPart = gAlpha * Math.exp(gBeta * age);
  return (makeham ? makehamA : 0) + gompertzPart;
}
function mortalityRate(age, gAlpha, gBeta, makeham, makehamA){
  if(LTAB.on) return LTAB.q[Math.min(Math.max(Math.floor(age),LTAB.min),LTAB.max)];
  const mu = mortalityForce(age, gAlpha, gBeta, makeham, makehamA);
  return 1 - Math.exp(-mu); // force of mortality -> annual death probability q_x
}

/* ---------------------------- 4. Monte Carlo Engine ---------------------------- */
function evolve(cfg,fixed){
  const {initial,ret,vol,outflow,inflation,years,formulaType:ft,dist}=cfg,S=cfg.sched,thr=cfg.thr||0;
  const p=new Float64Array(years+1);p[0]=ft==='npv'?-initial:initial;
  let prev=p[0],cf=outflow,lives=cfg.numPolicies,dead=false;
  const absorb=cfg.mode==='ruin'&&ft!=='npv'&&ft!=='mortgage',tax=1-(cfg.tax||0)/100,ramp=cfg.ramp||0,dfl=(cfg.real&&ft!=='npv')?1/(1+(cfg.gInfl||0)/100):1;
  for(let t=1;t<=years;t++){
    const dt=Math.pow(dfl,t);
    const mu=fixed!=null?fixed/100:(S&&S.on&&isFinite(S.ret[t])?S.ret[t]/100:ret/100);
    let r=mu;
    if(fixed==null){ if(dist==='lognormal') r=Math.exp(mu-0.5*vol*vol/1e4+vol/100*sampleNormal())-1; else r=mu+vol/100*(dist==='t'?sampleStudentT(cfg.tdf):sampleNormal());
      if(t===cfg.crashYr) r+=(ft==='mortgage'?1:-1)*(cfg.crashPct||0)/100; }
    const sc=S&&S.on&&isFinite(S.cf[t])?S.cf[t]:null; let v;
    if(ft==='retirement') v=prev*(1+r)+(sc!=null?sc:-outflow*Math.pow(1+inflation/100,t-1));
    else if(ft==='insurance'){
      const q=mortalityRate(cfg.startAge+t-1,cfg.gAlpha,cfg.gBeta,cfg.makeham,cfg.makehamA);
      let d=lives*q; if(cfg.stoch&&fixed==null)d=Math.min(lives,Math.max(0,Math.round(d+Math.sqrt(lives*q*(1-q))*sampleNormal())));
      if(cfg.decr)lives-=d;
      v=prev*(1+r)-cfg.benefit*d*Math.pow(1+inflation/100,t-1)+(sc||0);
    } else if(ft==='npv'){
      let c; if(sc!=null)c=sc*(1+(r-mu)); else{cf*=1+r;c=cf*tax*(ramp>0?Math.min(1,t/ramp):1);}
      v=prev+(c+(t===years?(cfg.terminal||0):0))/Math.pow(1+inflation/100,t);
    } else { v=prev*(1+Math.max(r,0))+(sc!=null?sc:-outflow); if(v<0)v=0; }
    if(absorb){ if(dead)v=Math.min(0,thr/dt); else if(v*dt<=thr){dead=true;v=Math.min(0,thr/dt);} }
    prev=v;p[t]=v*dt;
  }
  if(cfg.longevity&&fixed==null){let dy=Infinity;for(let t=1;t<=years;t++){if(RND()<mortalityRate(cfg.startAge+t-1,cfg.gAlpha,cfg.gBeta,cfg.makeham,cfg.makehamA)){dy=t;break;}}p.dy=dy;}
  return p;
}
function runMonteCarlo(cfg){
  RND=cfg.lock?rng32(cfg.seed|0):Math.random;
  const paths=new Array(cfg.nSims);for(let i=0;i<cfg.nSims;i++)paths[i]=evolve(cfg,null);
  RND=Math.random;return paths;
}
function computeBenchmarkPath(cfg,pct){return evolve(cfg,pct);}
function extras(paths,finals,cfg,mode,thr,pe){
  const n=finals.length,Y=cfg.years,mean=finals.reduce((a,b)=>a+b,0)/n;
  const sd=Math.sqrt(finals.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,n-1));
  const k=Math.max(1,Math.floor(n*0.05)),cte=finals.slice(0,k).reduce((a,b)=>a+b,0)/k,cum=new Array(Y+1).fill(0);
  paths.forEach(p=>{
    if(mode==='ruin'){let h=-1;for(let t=1;t<=Y;t++)if(p[t]<=thr){h=t;break;}if(h>0&&!(cfg.longevity&&h>(p.dy??Infinity)))for(let t=h;t<=Y;t++)cum[t]++;}
    else for(let t=1;t<=Y;t++)if(mode==='end_negative'?p[t]<thr:p[t]>thr)cum[t]++;
  });
  let npv=null,irr=null;
  if(cfg.formulaType==='npv'){
    const S=cfg.sched,fl=[-cfg.initial];
    for(let t=1;t<=Y;t++)fl[t]=(S&&S.on&&isFinite(S.cf[t]))?S.cf[t]:cfg.outflow*Math.pow(1+cfg.ret/100,t)*(1-(cfg.tax||0)/100)*(cfg.ramp>0?Math.min(1,t/cfg.ramp):1);
    fl[Y]+=cfg.terminal||0;
    const f=r=>fl.reduce((a,c,t)=>a+c/Math.pow(1+r,t),0);npv=f(cfg.inflation/100);
    let lo=-0.99,hi=10;if(f(lo)*f(hi)<0){for(let i=0;i<100;i++){const m=(lo+hi)/2;(f(lo)*f(m)<=0)?hi=m:lo=m;}irr=(lo+hi)/2;}
  }
  let ex=null;if(cfg.startAge!==undefined&&(cfg.formulaType==='insurance'||cfg.longevity)){let sv=1;ex=0.5;for(let a=cfg.startAge;a<121;a++){sv*=1-mortalityRate(a,cfg.gAlpha,cfg.gBeta,cfg.makeham,cfg.makehamA);ex+=sv;}}
  return{ex,mean,sd,p5:percentile(finals,.05),p95:percentile(finals,.95),cte,cum:cum.map(c=>c/n),se:Math.sqrt(pe*(1-pe)/n),npv,irr};
}

/* ---------------------------- 5. Statistics Extraction ---------------------------- */
function percentile(sortedArr, p){
  const idx = (sortedArr.length-1)*p;
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  if(lo===hi) return sortedArr[lo];
  return sortedArr[lo] + (sortedArr[hi]-sortedArr[lo])*(idx-lo);
}

function analyzeResults(paths, cfg, scenarioCfg){
  const years = cfg.years, nSims = paths.length;
  const p10=[], p50=[], p90=[];

  for(let t=0;t<=years;t++){
    const col = new Array(nSims);
    for(let s=0;s<nSims;s++) col[s]=paths[s][t];
    col.sort((a,b)=>a-b);
    p10.push(percentile(col,0.10));
    p50.push(percentile(col,0.50));
    p90.push(percentile(col,0.90));
  }

  // Event detection: different scenarios define the "event" differently
  const mode = scenarioCfg.eventMode; const thr = cfg.thr||0;
  let eventCount = 0;
  const eventYears = [];

  for(let s=0;s<nSims;s++){
    const path = paths[s];
    if(mode==='ruin'){
      let hit=null;
      for(let t=1;t<=years;t++){ if(path[t]<=thr){ hit=t; break; } }
      if(hit!=null && !(cfg.longevity && hit>(path.dy??Infinity))){ eventCount++; eventYears.push(hit); }
    } else if(mode==='end_negative'){
      if(path[years] < thr) eventCount++;
      // Record the first year the path flips negative -> positive (the "payback year"), for display only, not counted in eventProb
      let cross=null;
      for(let t=1;t<=years;t++){ if(path[t-1]<thr && path[t]>=thr){ cross=t; break; } }
      if(cross!=null) eventYears.push(cross);
    } else if(mode==='end_positive'){
      if(path[years] > thr) eventCount++;
      let cross=null;
      for(let t=1;t<=years;t++){ if(path[t-1]>thr && path[t]<=thr){ cross=t; break; } }
      if(cross!=null) eventYears.push(cross);
    }
  }

  const eventProb = eventCount/nSims;
  let medianEventYear = null;
  if(eventYears.length>0){
    eventYears.sort((a,b)=>a-b);
    medianEventYear = Math.round(percentile(eventYears,0.5));
  }

  // Terminal-value distribution (histogram data)
  const finals = paths.map(p=>p[years]).sort((a,b)=>a-b);
  const min = finals[0], max = finals[finals.length-1];
  const binCount = 22;
  const binWidth = (max-min)/binCount || 1;
  const bins = new Array(binCount).fill(0);
  finals.forEach(v=>{
    let idx = Math.floor((v-min)/binWidth);
    if(idx>=binCount) idx = binCount-1;
    if(idx<0) idx = 0;
    bins[idx]++;
  });
  const binLabels = [];
  for(let i=0;i<binCount;i++){ binLabels.push(min + binWidth*(i+0.5)); }

  return { ext:extras(paths,finals,cfg,mode,thr,eventProb), p10, p50, p90, eventProb, medianEventYear, finals, bins, binLabels, min, max, mode };
}

/* ---------------------------- 6. Formatting Utilities ---------------------------- */
function fmtMoney(v){
  const sign = v<0 ? '-' : '';
  const sym = uiState.symbol;
  v = Math.abs(v);
  if(uiState.numberStyle === 'cn'){
    if(v>=100000000) return sign+sym+(v/100000000).toFixed(2)+'亿';
    if(v>=10000) return sign+sym+(v/10000).toFixed(1)+'万';
    return sign+sym+Math.round(v).toLocaleString();
  } else {
    if(v>=1000000000) return sign+sym+(v/1000000000).toFixed(2)+'B';
    if(v>=1000000) return sign+sym+(v/1000000).toFixed(2)+'M';
    if(v>=1000) return sign+sym+(v/1000).toFixed(1)+'K';
    return sign+sym+Math.round(v).toLocaleString();
  }
}
function fmtPct(v, d=1){ return (v*100).toFixed(d)+'%'; }

/* ---------------------------- 7. UI Build: Scenario Tabs ---------------------------- */
const tabsEl = document.getElementById('scenarioTabs');
function buildTabs(){
  tabsEl.innerHTML = '';
  Object.keys(SCENARIOS).forEach(id=>{
    const sc = SCENARIOS[id];
    const tab = document.createElement('div');
    tab.className = 'scenario-tab' + (id===currentScenarioId?' active':'');
    tab.dataset.id = id;
    tab.innerHTML = `${t(sc.name)} <span class="tag">${t(sc.tagline)}</span>`;
    tab.addEventListener('click', ()=> selectScenario(id));
    tabsEl.appendChild(tab);
  });
}
buildTabs();

function selectScenario(id){
  currentScenarioId = id;
  document.querySelectorAll('.scenario-tab').forEach(t=>t.classList.toggle('active', t.dataset.id===id));
  const sc = SCENARIOS[id];
  state = JSON.parse(JSON.stringify(sc.defaults));
  state=Object.assign({lock:true,seed:20240611,thr:0,decr:true,stoch:false,real:false,gInfl:2.5,terminal:0,ramp:0,tax:0,crashYr:0,crashPct:30},state); SCHED.on=false; SCHED.ret=[]; SCHED.cf=[];

  // If parameters were loaded from a share link, override the defaults (only when the scenario matches)
  if(pendingSharedState && pendingSharedState.scenario===id){
    Object.assign(state, pendingSharedState.state);
    if(pendingSharedState.sched) Object.assign(SCHED, pendingSharedState.sched);
    if(id==='custom') SCENARIOS.custom.longevity = pendingSharedState.customLong;
    if(id==='custom' && pendingSharedState.customEvent) SCENARIOS.custom.eventMode = pendingSharedState.customEvent;
    if(pendingSharedState.uiState) Object.assign(uiState, pendingSharedState.uiState);
    if(pendingSharedState.benchmarkState) Object.assign(benchmarkState, pendingSharedState.benchmarkState);
    if(id==='custom' && pendingSharedState.customFormulaType) SCENARIOS.custom.formulaType = pendingSharedState.customFormulaType;
    pendingSharedState = null;
  }

  // Show/hide scenario-specific controls
  document.getElementById('insuranceSection').style.display = (sc.formulaType==='insurance') ? '' : 'none';
  document.getElementById('customLabelsSection').style.display = (id==='custom') ? '' : 'none';
  document.getElementById('formulaSection').style.display = (id==='custom') ? '' : 'none';
  document.getElementById('fieldInflation').style.display = (sc.formulaType==='mortgage') ? 'none' : '';
  document.getElementById('fieldOutflow').style.display = (sc.formulaType==='insurance') ? 'none' : '';

  applyScenarioLabels();
  if(id==='custom') document.getElementById('formulaType').value = sc.formulaType;

  syncSlidersFromState();
  scheduleRecompute(true);
}

/* Scenario-dependent text (labels, titles). Re-run on language change. User-typed custom labels pass through t() unchanged. */
function applyScenarioLabels(){
  const sc = SCENARIOS[currentScenarioId], $ = id=>document.getElementById(id);
  $('lblInitial').textContent = t(sc.labels.initial);
  $('lblReturn').textContent = t(sc.labels.ret);
  $('lblVol').textContent = t(sc.labels.vol);
  $('lblOutflow').textContent = t(sc.labels.outflow);
  $('lblInflation').textContent = t(sc.labels.inflation);
  $('fanchartTitle').textContent = t(sc.fanchartTitle);
  $('gaugeTitle').textContent = t(sc.gaugeTitle);
  $('kpi1Label').textContent = t(sc.kpi1Label);
  $('histDesc').textContent = t(sc.histDesc);
  if(currentScenarioId==='custom'){
    $('customLabelInitial').value = t(sc.labels.initial);
    $('customLabelOutflow').value = t(sc.labels.outflow);
    $('customLabelOutput').value = t(sc.gaugeTitle);
  }
}

/* ---------------------------- 8. Slider Bindings ---------------------------- */
const sliderDefs = [
  ['sldInitial','valInitial','initial', v=>fmtMoney(v)],
  ['sldReturn','valReturn','ret', v=>v.toFixed(1)+'%'],
  ['sldVol','valVol','vol', v=>v.toFixed(1)+'%'],
  ['sldOutflow','valOutflow','outflow', v=>fmtMoney(v)],
  ['sldInflation','valInflation','inflation', v=>v.toFixed(1)+'%'],
  ['sldNSims','valNSims','nSims', v=>Math.round(v).toLocaleString()],
  ['sldYears','valYears','years', v=>t('{n} yr',{n:Math.round(v)})],
  ['sldTDF','valTDF','tdf', v=>t('df={n}',{n:Math.round(v)})],
  ['sldStartAge','valStartAge','startAge', v=>t('{n} yo',{n:Math.round(v)})],
  ['sldGAlpha','valGAlpha','gAlpha', v=>Number(v).toFixed(5)],
  ['sldGBeta','valGBeta','gBeta', v=>Number(v).toFixed(3)],
  ['sldMakehamA','valMakehamA','makehamA', v=>Number(v).toFixed(4)],
  ['sldNumPolicies','valNumPolicies','numPolicies', v=>t('{n} policies',{n:Math.round(v).toLocaleString()})],
  ['sldBenefit','valBenefit','benefit', v=>fmtMoney(v)],
  ['sldTerminal','valTerminal','terminal', v=>fmtMoney(v)],['sldRamp','valRamp','ramp', v=>Math.round(v)?t('{n} yr',{n:Math.round(v)}):t('off')],['sldTax','valTax','tax', v=>Number(v).toFixed(1)+'%'],
  ['sldGInfl','valGInfl','gInfl', v=>Number(v).toFixed(1)+'%'],['sldCrashYr','valCrashYr','crashYr', v=>Math.round(v)?t('Year {n}',{n:Math.round(v)}):t('off')],['sldCrashPct','valCrashPct','crashPct', v=>Math.round(v)+'%'],
];

sliderDefs.forEach(([sliderId, valId, key, fmt])=>{
  const slider = document.getElementById(sliderId);
  slider.addEventListener('input', ()=>{
    const v = parseFloat(slider.value);
    state[key] = v;
    document.getElementById(valId).textContent = fmt(v);
    if(!syncing) scheduleRecompute(false);
  });
});

document.getElementById('chkMakeham').addEventListener('change', (e)=>{
  state.makeham = e.target.checked;
  document.getElementById('fieldMakehamA').style.display = e.target.checked ? '' : 'none';
  scheduleRecompute(false);
});

document.getElementById('distControl').addEventListener('click', (e)=>{
  const btn = e.target.closest('.seg-btn');
  if(!btn) return;
  document.querySelectorAll('#distControl .seg-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  state.dist = btn.dataset.dist;
  document.getElementById('fieldTDF').style.display = (state.dist==='t') ? '' : 'none';
  scheduleRecompute(false);
});

document.getElementById('formulaType').addEventListener('change', (e)=>{
  const ft = e.target.value;
  SCENARIOS.custom.formulaType = ft;
  document.getElementById('insuranceSection').style.display = (ft==='insurance') ? '' : 'none';
  document.getElementById('fieldOutflow').style.display = (ft==='insurance') ? 'none' : '';
  document.getElementById('fieldInflation').style.display = (ft==='mortgage') ? 'none' : '';

  // When switching the underlying formula type, borrow that formula's preset scenario magnitudes,
  // to avoid mismatches like "10K principal vs 200K claims"
  const templateMap = { retirement:'retirement', insurance:'insurance', npv:'npv', mortgage:'mortgage' };
  const tpl = SCENARIOS[templateMap[ft]];
  if(tpl){
    ['initial','ret','vol','outflow','inflation','startAge','gAlpha','gBeta','makeham','makehamA','numPolicies','benefit']
      .forEach(k=>{ if(tpl.defaults[k]!==undefined) state[k] = tpl.defaults[k]; });
  }
  syncSlidersFromState();
  scheduleRecompute(true);
});
['customLabelInitial','customLabelOutflow','customLabelOutput'].forEach(id=>{
  document.getElementById(id).addEventListener('input', (e)=>{
    if(id==='customLabelInitial'){ SCENARIOS.custom.labels.initial=e.target.value; document.getElementById('lblInitial').textContent=e.target.value; }
    if(id==='customLabelOutflow'){ SCENARIOS.custom.labels.outflow=e.target.value; document.getElementById('lblOutflow').textContent=e.target.value; }
    if(id==='customLabelOutput'){ SCENARIOS.custom.gaugeTitle=e.target.value; document.getElementById('gaugeTitle').textContent=e.target.value; }
  });
});

document.getElementById('btnRecompute').addEventListener('click', ()=> scheduleRecompute(true));

/* ---------------------------- Display Unit (Currency / Number Grouping) Controls ---------------------------- */
document.getElementById('selCurrency').addEventListener('change', (e)=>{
  const v = e.target.value;
  document.getElementById('customCurrencyInput').style.display = (v==='CUSTOM') ? '' : 'none';
  uiState.currency = v;
  uiState.symbol = (v==='CUSTOM') ? (document.getElementById('customCurrencyInput').value || '¤') : CURRENCY_SYMBOLS[v];
  refreshDisplayOnly();
});
document.getElementById('customCurrencyInput').addEventListener('input', (e)=>{
  uiState.symbol = e.target.value || '¤';
  refreshDisplayOnly();
});
document.getElementById('numberStyleControl').addEventListener('click', (e)=>{
  const btn = e.target.closest('.seg-btn');
  if(!btn) return;
  document.querySelectorAll('#numberStyleControl .seg-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  uiState.numberStyle = btn.dataset.style;
  refreshDisplayOnly();
});

// Re-render display only (currency symbol / number format changed) — no Monte Carlo re-run, instant, zero compute cost
function refreshDisplayOnly(){
  if(!lastResult) return;
  const { result, cfg, sc, benchmarkPath } = lastResult;
  renderFanChart(result, cfg, benchmarkPath);
  renderHistogram(result, cfg, sc);
  renderKPIs(result, cfg, sc);
  renderGauge(result, sc); renderCurve(result, cfg); renderRisk(result, cfg, sc);
  renderSnapshotTable();
}

/* ---------------------------- Risk-Free Benchmark Controls ---------------------------- */
document.getElementById('chkBenchmark').addEventListener('change', (e)=>{
  benchmarkState.enabled = e.target.checked;
  document.getElementById('benchmarkControls').style.display = e.target.checked ? '' : 'none';
  scheduleRecompute(true);
});
document.getElementById('selBenchmarkCountry').addEventListener('change', (e)=>{
  benchmarkState.country = e.target.value;
  document.getElementById('fieldBenchmarkCustom').style.display = (e.target.value==='CUSTOM') ? '' : 'none';
  scheduleRecompute(true);
});
document.getElementById('sldBenchmarkCustom').addEventListener('input', (e)=>{
  benchmarkState.customRate = parseFloat(e.target.value);
  document.getElementById('valBenchmarkCustom').textContent = benchmarkState.customRate.toFixed(1)+'%';
  scheduleRecompute(false);
});
document.getElementById('sldBenchmarkCustom').value = benchmarkState.customRate;
document.getElementById('valBenchmarkCustom').textContent = benchmarkState.customRate.toFixed(1)+'%';

/* ---------------------------- Parameter Snapshot Comparison ---------------------------- */
function saveSnapshot(){
  if(!lastResult) return;
  if(snapshots.length>=3){ snapshots.shift(); } // remove the oldest once we exceed 3
  const { result, cfg, sc } = lastResult;
  snapshots.push({
    id: Date.now(),
    scenarioName: sc.name,
    eventProb: result.eventProb,
    medianEventYear: result.medianEventYear,
    finalP50: result.p50[result.p50.length-1],
    vol: cfg.vol, ret: cfg.ret, years: cfg.years
  });
  renderSnapshotTable();
}
function deleteSnapshot(id){
  snapshots = snapshots.filter(s=>s.id!==id);
  renderSnapshotTable();
}
function renderSnapshotTable(){
  const card = document.getElementById('snapshotCard');
  const table = document.getElementById('snapshotTable');
  if(snapshots.length===0){ card.style.display='none'; return; }
  card.style.display='';
  const rows = [
    ['Scenario', s=>t(s.scenarioName)],
    ['Mean Return / Volatility', s=>`${s.ret.toFixed(1)}% / ${s.vol.toFixed(1)}%`],
    ['Time Horizon', s=>t('{n} yr',{n:s.years})],
    ['Risk Event Probability', s=>fmtPct(s.eventProb)],
    ['Median Key Year', s=>s.medianEventYear!=null ? t('Year {n}',{n:s.medianEventYear}) : t('Not triggered')],
    ['Terminal P50', s=>fmtMoney(s.finalP50)],
  ];
  let html = '<thead><tr><td style="color:var(--text-faint);padding:6px 10px;border-bottom:1px solid var(--border-soft);"></td>';
  snapshots.forEach(s=>{
    html += `<td style="padding:6px 10px;border-bottom:1px solid var(--border-soft);color:var(--teal);font-weight:600;">
      ${t('Snapshot #{n}',{n:snapshots.indexOf(s)+1})}
      <span style="float:right;cursor:pointer;color:var(--text-faint);" onclick="deleteSnapshot(${s.id})">✕</span></td>`;
  });
  html += '</tr></thead><tbody>';
  rows.forEach(([label, fn])=>{
    html += `<tr><td style="padding:6px 10px;color:var(--text-dim);border-bottom:1px solid var(--border-soft);">${t(label)}</td>`;
    snapshots.forEach(s=>{
      html += `<td class="mono" style="padding:6px 10px;border-bottom:1px solid var(--border-soft);color:var(--text);">${fn(s)}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody>';
  table.innerHTML = html;
}
document.getElementById('btnSaveSnapshot').addEventListener('click', saveSnapshot);

/* ---------------------------- CSV Export ---------------------------- */
document.getElementById('btnExportCsv').addEventListener('click', ()=>{
  if(!lastResult) return;
  const { result, cfg, sc, benchmarkPath } = lastResult;
  let csv = '\uFEFF'; // BOM, ensures Excel reads UTF-8 correctly
  csv += `${t('Scenario')},${t(sc.name)}\n${t('Simulations')},${cfg.nSims}\n${t('Horizon')},${cfg.years}\n${t('Distribution')},${cfg.dist}\n\n`;
  csv += t('Year') + ',P10,P50,P90' + (benchmarkPath ? ',' + t('Benchmark') : '') + '\n';
  for(let t=0;t<=cfg.years;t++){
    csv += `${t},${result.p10[t].toFixed(2)},${result.p50[t].toFixed(2)},${result.p90[t].toFixed(2)}`;
    csv += benchmarkPath ? `,${benchmarkPath[t].toFixed(2)}` : '';
    csv += '\n';
  }
  csv += '\n' + t('Simulation_Index') + ',' + t('Terminal_Value') + '\n';
  result.finals.forEach((v,i)=>{ csv += `${i+1},${v.toFixed(2)}\n`; });

  const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `simulation_detail_${currentScenarioId}_${Date.now()}.csv`;
  link.click();
});

/* ---------------------------- Share Link (parameters encoded into the URL) ---------------------------- */
function encodeShareState(){
  const payload = { scenario: currentScenarioId, state, uiState, benchmarkState,
                     sched:SCHED, customEvent:SCENARIOS.custom.eventMode,
                     customLong:SCENARIOS.custom.longevity, customFormulaType: (currentScenarioId==='custom') ? SCENARIOS.custom.formulaType : undefined };
  return encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));
}
function decodeShareState(str){
  try{ return JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(str))))); }
  catch(e){ return null; }
}
document.getElementById('btnShareLink').addEventListener('click', async ()=>{
  const u = new URL(location.href); u.hash = ''; u.searchParams.set('lang', LANG);
  const url = `${u.toString()}#s=${encodeShareState()}`;
  const btn = document.getElementById('btnShareLink');
  try{
    await navigator.clipboard.writeText(url);
    btn.textContent = t('✓ Link copied');
  }catch(e){
    // If the clipboard API is unavailable (e.g. non-HTTPS context), fall back to a prompt for manual copying
    window.prompt(t('Copy this link to share your current settings:'), url);
  }
  setTimeout(()=>{ btn.textContent = t('🔗 Copy Share Link'); }, 2000);
});

function syncSlidersFromState(){
  syncing = true; // suppress per-slider recomputes during batch sync; the caller triggers one recompute at the end
  const map = {
    sldInitial:'initial', sldReturn:'ret', sldVol:'vol', sldOutflow:'outflow', sldInflation:'inflation',
    sldNSims:'nSims', sldYears:'years', sldTDF:'tdf', sldStartAge:'startAge', sldGAlpha:'gAlpha',
    sldGBeta:'gBeta', sldMakehamA:'makehamA', sldNumPolicies:'numPolicies', sldBenefit:'benefit', sldTerminal:'terminal', sldRamp:'ramp', sldTax:'tax', sldGInfl:'gInfl', sldCrashYr:'crashYr', sldCrashPct:'crashPct'
  };
  Object.entries(map).forEach(([sliderId,key])=>{
    if(state[key]===undefined) return;
    const slider = document.getElementById(sliderId);
    if(slider.dataset.min0===undefined){ slider.dataset.min0 = slider.min; slider.dataset.max0 = slider.max; }
    slider.min = slider.dataset.min0; slider.max = slider.dataset.max0;   // original range, then stretch only if needed
    if(+state[key] > +slider.max) slider.max = state[key];   // typed / shared values beyond the default range
    if(+state[key] < +slider.min) slider.min = state[key];
    slider.value = state[key];
    slider.dispatchEvent(new Event('input'));
  });
  document.getElementById('chkMakeham').checked = !!state.makeham;
  document.getElementById('fieldMakehamA').style.display = state.makeham ? '' : 'none';
  document.querySelectorAll('#distControl .seg-btn').forEach(b=>b.classList.toggle('active', b.dataset.dist===state.dist));
  document.getElementById('fieldTDF').style.display = (state.dist==='t') ? '' : 'none';
  syncing = false;
  syncAuxUI();
}

/* ---------------------------- 9. Recompute Scheduling (keeps dragging smooth) ---------------------------- */
function scheduleRecompute(immediate){
  if(immediate){ recomputeAndRender(); return; }
  if(recomputeScheduled) return;
  recomputeScheduled = true;
  requestAnimationFrame(()=>{
    recomputeScheduled = false;
    recomputeAndRender();
  });
}

function recomputeAndRender(){
  const sc = SCENARIOS[currentScenarioId];
  const formulaType = (currentScenarioId==='custom') ? sc.formulaType : sc.formulaType;
  syncSchedTable(); const cfg = Object.assign({}, state, { formulaType, sched:SCHED, mode:sc.eventMode, thr:state.thr||0, longevity:!!sc.longevity });

  const t0 = performance.now();
  const paths = runMonteCarlo(cfg);
  const result = analyzeResults(paths, cfg, sc);
  const t1 = performance.now();

  let benchmarkPath = null;
  if(benchmarkState.enabled){
    const rate = (benchmarkState.country==='CUSTOM') ? benchmarkState.customRate : BENCHMARK_RATES[benchmarkState.country];
    benchmarkPath = computeBenchmarkPath(cfg, rate);
  }

  lastResult = { result, cfg, sc, benchmarkPath };
  sessionRunCount++;
  lastBadge = { n:cfg.nSims.toLocaleString(), y:cfg.years, ms:(t1-t0).toFixed(0), r:sessionRunCount };
  renderBadge();

  // Each render step is wrapped independently: if any one throws unexpectedly (e.g. chart
  // library init failing in some unusual environment) it should never take down the simpler,
  // more critical KPI / gauge / summary rendering that follows — those are what decision-makers
  // actually need to see.
  safeRender('renderFanChart', ()=> renderFanChart(result, cfg, benchmarkPath));
  safeRender('renderHistogram', ()=> renderHistogram(result, cfg, sc));
  safeRender('renderGauge', ()=> renderGauge(result, sc));
  safeRender('renderKPIs', ()=> renderKPIs(result, cfg, sc));
  safeRender('renderSummary', ()=> renderSummary(result, cfg, sc));
  safeRender('renderCurve', ()=> renderCurve(result, cfg));
  safeRender('renderRisk', ()=> renderRisk(result, cfg, sc));
  setFanTitle(sc, cfg);
}
let lastBadge = null;
function renderBadge(){ if(lastBadge) document.getElementById('calcBadge').textContent = t('{n} paths × {y}y · {ms} ms · run {r}x this session', lastBadge); }
function setFanTitle(sc, cfg){ document.getElementById('fanchartTitle').textContent = t(sc.fanchartTitle) + (cfg.real&&cfg.formulaType!=='npv' ? t(' · real terms') : ''); }

function safeRender(name, fn){
  try{ fn(); }
  catch(e){
    console.error(`[${name}] render failed:`, e);
    const banner = document.getElementById('chartLibError');
    if(banner) banner.style.display = '';
  }
}

/* ---------------------------- 10. Chart Rendering: Fan Chart ---------------------------- */
function renderFanChart(result, cfg, benchmarkPath){
  if(!CHART_LIB_AVAILABLE) return;
  const ctx = document.getElementById('fanChart').getContext('2d');
  const labels = Array.from({length:cfg.years+1}, (_,i)=>t('Yr {n}',{n:i}));

  const zeroLine = new Array(cfg.years+1).fill(cfg.thr||0);

  const datasets = [
    { label:'P90', data:result.p90, borderColor:'transparent', pointRadius:0, fill:'+1',
      backgroundColor:rgba(TH().acc,0.22), tension:0.25, order:1 },
    { label:'P10', data:result.p10, borderColor:'transparent', pointRadius:0, fill:false,
      backgroundColor:rgba(TH().acc,0.05), tension:0.25, order:2 },
    { label:t('P50 Median'), data:result.p50, borderColor:TH().acc, borderWidth:2.5, pointRadius:0,
      fill:false, tension:0.25, order:0 },
    { label:t('Zero baseline'), data:zeroLine, borderColor:TH().red, borderWidth:1.2, borderDash:[5,4],
      pointRadius:0, fill:false, order:3 },
  ];

  document.getElementById('legendBenchmark').style.display = benchmarkPath ? '' : 'none';
  if(benchmarkPath){
    datasets.push({ label:t('Risk-free benchmark'), data:Array.from(benchmarkPath), borderColor:TH().gold,
      borderWidth:2, borderDash:[3,3], pointRadius:0, fill:false, order:4 });
  }

  if(fanChartInstance){ fanChartInstance.destroy(); }
  fanChartInstance = new Chart(ctx, {
    type:'line',
    data:{ labels, datasets },
    options:{
      responsive:true, maintainAspectRatio:false,
      animation:{ duration:200 },
      interaction:{ mode:'index', intersect:false },
      plugins:{
        legend:{ display:false },
        tooltip:{
          backgroundColor:TH().tipBg, borderColor:TH().tipBd, borderWidth:1, titleColor:TH().txt, bodyColor:TH().dim,
          callbacks:{
            title: (items)=> items[0].label,
            label: (item)=>{
              if(item.dataset.label===t('Zero baseline')) return null;
              return `${item.dataset.label}: ${fmtMoney(item.raw)}`;
            }
          }
        }
      },
      scales:{
        x:{ grid:{ color:TH().grid }, ticks:{ color:TH().tick, maxTicksLimit:10, font:{family:"'IBM Plex Mono'",size:10} } },
        y:{ grid:{ color:TH().grid }, ticks:{ color:TH().tick, font:{family:"'IBM Plex Mono'",size:10}, callback:(v)=>fmtMoney(v) } }
      }
    }
  });
}

/* ---------------------------- 11. Chart Rendering: Terminal Histogram ---------------------------- */
function renderHistogram(result, cfg, sc){
  if(!CHART_LIB_AVAILABLE) return;
  const ctx = document.getElementById('histChart').getContext('2d');
  const labels = result.binLabels.map(v=>fmtMoney(v));

  const colors = result.binLabels.map(v=>{
    if(sc.eventMode==='end_positive') return v>(cfg.thr||0) ? rgba(TH().red,0.75) : rgba(TH().acc,0.75);
    return v<=(cfg.thr||0) ? rgba(TH().red,0.75) : rgba(TH().acc,0.75);
  });

  if(histChartInstance){ histChartInstance.destroy(); }
  histChartInstance = new Chart(ctx, {
    type:'bar',
    data:{ labels, datasets:[{ data:result.bins, backgroundColor:colors, borderRadius:2, barPercentage:1.0, categoryPercentage:0.95 }] },
    options:{
      responsive:true, maintainAspectRatio:false,
      animation:{ duration:200 },
      plugins:{ legend:{ display:false },
        tooltip:{ backgroundColor:TH().tipBg, borderColor:TH().tipBd, borderWidth:1, titleColor:TH().txt, bodyColor:TH().dim,
          callbacks:{ label:(item)=> t('{n} paths',{n:item.raw}) } } },
      scales:{
        x:{ grid:{ display:false }, ticks:{ color:TH().tick, maxTicksLimit:8, font:{family:"'IBM Plex Mono'",size:9} } },
        y:{ grid:{ color:TH().grid }, ticks:{ color:TH().tick, font:{family:"'IBM Plex Mono'",size:10} } }
      }
    }
  });
}

/* ---------------------------- 12. Gauge Rendering ---------------------------- */
const GAUGE_ARC_LENGTH = 251.2; // semicircle arc length ≈ π*80
function renderGauge(result, sc){
  const pct = Math.max(0, Math.min(1, result.eventProb));
  document.getElementById('gaugeTrack').setAttribute('stroke', TH().grid);
  const arc = document.getElementById('gaugeArc');
  const offset = GAUGE_ARC_LENGTH * (1-pct);
  arc.setAttribute('stroke-dashoffset', offset);

  let color, levelText;
  if(pct < 0.10){ color='#4CAF7D'; levelText=t('LOW RISK'); }
  else if(pct < 0.30){ color='#D9A441'; levelText=t('MODERATE RISK'); }
  else { color='#E4574C'; levelText=t('HIGH RISK'); }
  arc.setAttribute('stroke', color);

  document.getElementById('gaugePct').textContent = fmtPct(pct);
  document.getElementById('gaugePct').style.color = color;
  const levelEl = document.getElementById('gaugeLevel');
  levelEl.textContent = levelText;
  levelEl.style.color = color;

  const subtextMap = {
    ruin:'Share of paths where assets/reserve fall to 0 or below at any point in the horizon.',
    end_negative:'Share of paths where the project\'s NPV is still negative at the end of the horizon.',
    end_positive:'Share of paths where the balance is still above 0 (not paid off) at loan maturity.'
  };
  const cm={ruin:'Share of paths touching the threshold at any point in the horizon.',end_negative:'Share of paths ending below the threshold.',end_positive:'Share of paths ending above the threshold.'};
  document.getElementById('gaugeSubtext').textContent = t(currentScenarioId==='custom'?cm[sc.eventMode]:(subtextMap[sc.eventMode]||'')) + t(' ±{x}pp sampling error (95% CI).',{x:(1.96*result.ext.se*100).toFixed(1)});
}

function renderRisk(result,cfg,sc){
  const e=result.ext,f=fmtMoney,it=[[t('Mean terminal value'),f(e.mean)],[t('Std. deviation'),f(e.sd)],[t('P5 terminal (≈VaR 95%)'),f(e.p5)],[t('CTE 5% (avg of worst 5%)'),f(e.cte)],[t('P95 terminal'),f(e.p95)],[t('Event-prob. sampling error'),t('±{x}pp (95% CI)',{x:(1.96*e.se*100).toFixed(2)})]];
  if(e.ex!=null)it.push([t('Life expectancy at start age'),t('{n} yrs',{n:e.ex.toFixed(1)})]);
  if(e.npv!=null){it.push([t('NPV at expected cash flows'),f(e.npv)],[t('IRR at expected cash flows'),e.irr!=null?(e.irr*100).toFixed(2)+'%':t('n/a')]);}
  document.getElementById('riskGrid').innerHTML=it.map(([a,b])=>`<div class="kpi"><div class="kpi-label">${a}</div><div class="kpi-value" style="font-size:17px">${b}</div></div>`).join('');
}
function renderCurve(result,cfg){
  if(!CHART_LIB_AVAILABLE)return;const T=TH(),ctx=document.getElementById('curveChart').getContext('2d');if(curveInst)curveInst.destroy();
  curveInst=new Chart(ctx,{type:'line',data:{labels:result.ext.cum.map((_,i)=>t('Yr {n}',{n:i})),datasets:[{data:result.ext.cum.map(v=>v*100),borderColor:T.red,backgroundColor:rgba(T.red,.15),fill:true,pointRadius:0,borderWidth:2,tension:.2}]},
    options:{responsive:true,maintainAspectRatio:false,animation:{duration:200},plugins:{legend:{display:false},tooltip:{backgroundColor:T.tipBg,borderColor:T.tipBd,borderWidth:1,titleColor:T.txt,bodyColor:T.dim,callbacks:{label:i=>i.raw.toFixed(1)+'%'}}},
    scales:{x:{grid:{color:T.grid},ticks:{color:T.tick,maxTicksLimit:10}},y:{min:0,grid:{color:T.grid},ticks:{color:T.tick,callback:v=>v+'%'}}}}});
}
/* ---------------------------- 13. KPI Rendering ---------------------------- */
function renderKPIs(result, cfg, sc){
  document.getElementById('kpi1Value').textContent = result.medianEventYear!=null ? t('Year {n}',{n:result.medianEventYear}) : t('Not triggered');
  document.getElementById('kpi1Sub').textContent = result.medianEventYear!=null ? t('within the {y}-year horizon',{y:cfg.years}) : t('not triggered within the {y}-year horizon',{y:cfg.years});

  const finalP50 = result.p50[result.p50.length-1];
  document.getElementById('kpi2Value').textContent = fmtMoney(finalP50);
  document.getElementById('kpi2Sub').textContent = t('Year {y} · median of {n} simulations',{y:cfg.years,n:cfg.nSims.toLocaleString()});

  const finalP10 = result.p10[result.p10.length-1];
  const finalP90 = result.p90[result.p90.length-1];
  document.getElementById('kpi3Value').textContent = `${fmtMoney(finalP10)} ~ ${fmtMoney(finalP90)}`;
  document.getElementById('kpi3Sub').textContent = t('80% confidence-band width {w}',{w:fmtMoney(finalP90-finalP10)});
}

/* ---------------------------- 14. Summary Rendering ---------------------------- */
function renderSummary(result, cfg, sc){
  const s = {
    vol: cfg.vol.toFixed(1), ret: cfg.ret.toFixed(1), inflation: cfg.inflation!==undefined? cfg.inflation.toFixed(1):'0',
    eventProb: result.eventProb, medianEventYear: result.medianEventYear,
    gAlpha: cfg.gAlpha, gBeta: cfg.gBeta
  };
  const zh = (LANG==='zh') ? I18N.summaryZh(currentScenarioId, s) : null;
  document.getElementById('summaryText').innerHTML = zh || sc.summary(s);
}

/* ---------------------------- 15. Export Report Card ---------------------------- */
function svgToImage(svgEl){
  return new Promise((resolve)=>{
    const xml = new XMLSerializer().serializeToString(svgEl);
    const svg64 = btoa(unescape(encodeURIComponent(xml)));
    const img = new Image();
    img.onload = ()=> resolve(img);
    img.src = 'data:image/svg+xml;base64,'+svg64;
  });
}

async function composeReportCanvas(){
  const sc = SCENARIOS[currentScenarioId];
  const { result, cfg } = lastResult;
  const W = 1200, H = 1500;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');

  // background
  g.fillStyle = TH().bg; g.fillRect(0,0,W,H);
  g.fillStyle = TH().panel; g.fillRect(0,0,W,150);
  g.strokeStyle = TH().tipBd; g.lineWidth=1; g.strokeRect(0.5,150.5,W-1,0);

  // title
  g.fillStyle = TH().txt;
  g.font = '600 30px "Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  g.fillText(t('Actuarial & Financial Probability Simulation Report'), 40, 55);
  g.fillStyle = TH().dim;
  g.font = '400 15px "Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  g.fillText(t('Scenario: {name} ({tag})',{name:t(sc.name),tag:t(sc.tagline)}), 40, 85);
  g.fillText(t('Generated: {d}',{d:new Date().toLocaleString(LANG==='zh'?'zh-CN':'en-US')}), 40, 110);
  g.fillStyle = TH().acc;
  g.font = '500 13px "IBM Plex Mono", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", monospace';
  g.fillText(`SIMULATIONS=${cfg.nSims}  HORIZON=${cfg.years}Y  DIST=${cfg.dist.toUpperCase()}`, 40, 135);

  // Fan chart
  const fanCanvas = document.getElementById('fanChart');
  g.drawImage(fanCanvas, 40, 175, W-80, 380);
  g.strokeStyle=TH().tipBd; g.strokeRect(40,175,W-80,380);

  // Histogram
  const histCanvas = document.getElementById('histChart');
  g.drawImage(histCanvas, 40, 590, (W-100)/2, 280);

  // Gauge (SVG -> image)
  const gaugeSvg = document.querySelector('.gauge-svg-wrap svg');
  const gaugeImg = await svgToImage(gaugeSvg);
  const gx = 40 + (W-100)/2 + 20, gy = 590;
  g.fillStyle = TH().panel; g.fillRect(gx, gy, (W-100)/2, 280);
  g.strokeStyle=TH().tipBd; g.strokeRect(gx,gy,(W-100)/2,280);
  g.drawImage(gaugeImg, gx + (W-100)/4 - 140, gy+20, 280, 168);
  g.fillStyle = document.getElementById('gaugePct').style.color || TH().acc;
  g.font = '700 34px "IBM Plex Mono", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", monospace';
  g.textAlign='center';
  g.fillText(document.getElementById('gaugePct').textContent, gx+(W-100)/4, gy+210);
  g.font = '500 13px "IBM Plex Mono", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", monospace';
  g.fillText(document.getElementById('gaugeLevel').textContent, gx+(W-100)/4, gy+232);
  g.font = '500 13px "Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  g.fillStyle = TH().dim;
  g.fillText(t(sc.gaugeTitle), gx+(W-100)/4, gy+255);
  g.textAlign='left';

  // KPI strip
  const kpiY = 900;
  g.fillStyle = TH().panel; g.fillRect(40, kpiY, W-80, 150);
  g.strokeStyle=TH().tipBd; g.strokeRect(40,kpiY,W-80,150);
  const kpis = [
    [t(sc.kpi1Label), document.getElementById('kpi1Value').textContent],
    [t('Terminal Assets, Median (P50)'), document.getElementById('kpi2Value').textContent],
    [t('P10 ~ P90 Range'), document.getElementById('kpi3Value').textContent],
  ];
  kpis.forEach((k,i)=>{
    const kx = 80 + i*((W-160)/3);
    g.fillStyle = TH().dim; g.font='400 13px "Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(k[0], kx, kpiY+45);
    g.fillStyle = TH().txt; g.font='700 26px "IBM Plex Mono", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", monospace';
    g.fillText(k[1], kx, kpiY+85);
  });

  // Summary text (strip HTML tags for plain rendering)
  const plain = document.getElementById('summaryText').textContent;
  g.fillStyle = TH().panel; g.fillRect(40, 1080, W-80, 340);
  g.strokeStyle=TH().tipBd; g.strokeRect(40,1080,W-80,340);
  g.fillStyle = TH().dim; g.font='400 13px "Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  g.fillText(t('AUTO-GENERATED INSIGHT'), 70, 1120);
  g.fillStyle = TH().txt; g.font='400 20px "Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  wrapText(g, plain, 70, 1160, W-180, 32);

  g.fillStyle = TH().tick; g.font='400 12px "IBM Plex Mono", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", monospace';
  g.fillText(t('Generated locally by Actuarial & Monte Carlo Risk Visualizer · For reference only — not investment or actuarial advice'), 40, H-30);

  return canvas;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight){
  const chars = text.split('');
  let line = '', curY = y;
  for(let i=0;i<chars.length;i++){
    const test = line + chars[i];
    if(ctx.measureText(test).width > maxWidth && line.length>0){
      ctx.fillText(line, x, curY);
      line = chars[i];
      curY += lineHeight;
    } else { line = test; }
  }
  if(line) ctx.fillText(line, x, curY);
}

document.getElementById('btnExportPng').addEventListener('click', async ()=>{
  const canvas = await composeReportCanvas();
  const link = document.createElement('a');
  link.download = `risk_report_${currentScenarioId}_${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});

document.getElementById('btnExportPdf').addEventListener('click', async ()=>{
  const canvas = await composeReportCanvas();
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation:'portrait', unit:'px', format:[canvas.width, canvas.height] });
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(`risk_report_${currentScenarioId}_${Date.now()}.pdf`);
});

/* ---------------------------- 16. Clock & Initialization ---------------------------- */
function tickClock(){
  document.getElementById('clockReadout').textContent = new Date().toLocaleString(LANG==='zh'?'zh-CN':'en-US', { hour12:false }) + ' · ' + t('ENGINE READY');
}
setInterval(tickClock, 1000); tickClock();

// Parse a share link (the #s=... parameter in the URL hash) and apply it on first scenario load, if present
(function initFromShareLink(){
  const hash = location.hash;
  const match = hash.match(/#s=(.+)$/);
  if(match){
    const decoded = decodeShareState(match[1]);
    if(decoded && SCENARIOS[decoded.scenario]){ pendingSharedState = decoded; }
  }
})();

const initialScenario = (pendingSharedState && pendingSharedState.scenario) || 'retirement';
selectScenario(initialScenario);

// selectScenario has already merged shared params into state / uiState / benchmarkState — sync the controls' display to match
document.getElementById('selCurrency').value = uiState.currency;
document.getElementById('customCurrencyInput').style.display = (uiState.currency==='CUSTOM') ? '' : 'none';
document.getElementById('customCurrencyInput').value = (uiState.currency==='CUSTOM') ? uiState.symbol : '';
document.querySelectorAll('#numberStyleControl .seg-btn').forEach(b=>b.classList.toggle('active', b.dataset.style===uiState.numberStyle));
document.getElementById('chkBenchmark').checked = benchmarkState.enabled;
document.getElementById('benchmarkControls').style.display = benchmarkState.enabled ? '' : 'none';
document.getElementById('selBenchmarkCountry').value = benchmarkState.country;
document.getElementById('fieldBenchmarkCustom').style.display = (benchmarkState.country==='CUSTOM') ? '' : 'none';
document.getElementById('sldBenchmarkCustom').value = benchmarkState.customRate;
document.getElementById('valBenchmarkCustom').textContent = benchmarkState.customRate.toFixed(1)+'%';

/* ---------------------------- Global Usage Counter: silent ping + display ---------------------------- */
async function pingGlobalCounter(){
  if(!GLOBAL_COUNTER_ENDPOINT) return; // no endpoint configured = feature off, nothing shown
  try{
    const res = await fetch(GLOBAL_COUNTER_ENDPOINT.replace(/\/$/,'') + '/hit', { method:'POST' });
    if(!res.ok) return;
    const data = await res.json();
    if(typeof data.count === 'number'){
      const badge = document.getElementById('globalCounterBadge');
      badge.textContent = t('🌍 Used by {n}+ people worldwide',{n:data.count.toLocaleString()});
      badge.style.display = '';
    }
  }catch(e){
    // network failure / endpoint not deployed / CORS issue: fail silently, never show a placeholder number
  }
}
pingGlobalCounter();

/* ---------------------------- Language switch ----------------------------
   Static markup is translated by I18N.apply() (i18n.js). Everything below is text that the code
   itself writes, so it has to be written again when the language changes. No simulation re-run:
   the cached result is simply re-rendered, so unlocked-seed results do not change.            */
function refreshLanguage(){
  uiState.numberStyle = (LANG==='zh') ? 'cn' : 'intl';
  document.querySelectorAll('#numberStyleControl .seg-btn').forEach(b=>b.classList.toggle('active', b.dataset.style===uiState.numberStyle));
  buildTabs();
  applyScenarioLabels();
  sliderDefs.forEach(([,valId,key,fmt])=>{ if(state[key]!==undefined) document.getElementById(valId).textContent = fmt(state[key]); });  // re-format read-outs ("30 yr" / "30 年") without touching state
  syncAuxUI();
  document.getElementById('btnShareLink').textContent = t('🔗 Copy Share Link');
  document.querySelectorAll('.num-input').forEach(i=>{
    const l = i.parentElement.querySelector('.field-label'); if(l) i.setAttribute('aria-label', l.textContent);
  });
  if(window.__refreshLt) window.__refreshLt();
  if(lastResult){
    const { result, cfg, sc, benchmarkPath } = lastResult;
    safeRender('renderFanChart', ()=> renderFanChart(result, cfg, benchmarkPath));
    safeRender('renderHistogram', ()=> renderHistogram(result, cfg, sc));
    safeRender('renderGauge', ()=> renderGauge(result, sc));
    safeRender('renderKPIs', ()=> renderKPIs(result, cfg, sc));
    safeRender('renderSummary', ()=> renderSummary(result, cfg, sc));
    safeRender('renderCurve', ()=> renderCurve(result, cfg));
    safeRender('renderRisk', ()=> renderRisk(result, cfg, sc));
    setFanTitle(sc, cfg); renderBadge(); renderSnapshotTable();
    if(AUXLAST==='sens') runSens(); else if(AUXLAST==='solve') runSolve();
  }
  tickClock();
}
window.addEventListener('langchange', refreshLanguage);
