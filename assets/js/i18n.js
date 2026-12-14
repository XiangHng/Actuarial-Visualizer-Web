/* =========================================================================================
   i18n — English / 简体中文
   -----------------------------------------------------------------------------------------
   * English is the source language: every key in ZH below is the exact English text that
     appears in index.html or in app.js. A missing key simply falls back to English.
   * t(key, vars)      translate one string; {name} placeholders are filled from vars.
   * i18nApply(root)   translate static markup (text nodes + placeholder/title/aria-label).
   * setLang('zh')     switch language; fires a "langchange" event that app.js listens to.
   * Language is chosen from ?lang=zh|en, then localStorage, then the browser language.
   ========================================================================================= */
(function(){
  'use strict';
  var KEY = 'dl-lang';

  function detect(){
    try{
      var q = new URLSearchParams(location.search).get('lang');
      if(q && /^(zh|en)/i.test(q)) return /^zh/i.test(q) ? 'zh' : 'en';
    }catch(e){}
    try{ var s = localStorage.getItem(KEY); if(s==='zh' || s==='en') return s; }catch(e){}
    return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
  }

  var ZH = {
    /* ---------- page / splash ---------- */
    "Actuarial & Monte Carlo Risk Visualizer": "精算与蒙特卡洛风险可视化器",
    "ACTUARIAL · MONTE CARLO RISK ENGINE": "精算 · 蒙特卡洛风险引擎",
    "click to skip": "点击跳过",
    "Initializing Monte Carlo engine": "正在初始化蒙特卡洛引擎",
    "Loading Gompertz–Makeham mortality": "正在载入 Gompertz–Makeham 死亡率模型",
    "Seeding random number generator": "正在设置随机数发生器",
    "Calibrating fat-tail (Student-t) sampler": "正在校准厚尾（Student-t）采样器",
    "Engine ready": "引擎就绪",

    /* ---------- header ---------- */
    "Actuarial & Financial Probability Simulator": "精算与金融概率模拟器",
    "Actuarial & Monte Carlo Risk Visualizer — Monte Carlo Engine · Gompertz Mortality · Fat-Tail Risk Modeling": "精算与蒙特卡洛风险可视化器 — 蒙特卡洛引擎 · Gompertz 死亡率 · 厚尾风险建模",
    "SIMULATION ENGINE READY": "模拟引擎就绪",
    "ENGINE READY": "引擎就绪",
    "? Guide": "? 导览",
    "Colour theme": "配色主题",
    "Custom accent colour": "自定义强调色",
    "Teal Ink": "青墨",
    "Midnight Blue": "午夜蓝",
    "Emerald": "翡翠绿",
    "Violet": "紫罗兰",
    "Amber": "琥珀",
    "Rose": "玫瑰",
    "Light": "浅色",
    "🌍 Used by {n}+ people worldwide": "🌍 全球已有 {n}+ 人使用",

    /* ---------- display unit ---------- */
    "Display Unit": "显示单位",
    "Currency": "货币",
    "$ US Dollar (USD)": "$ 美元 (USD)",
    "RM Malaysian Ringgit (MYR)": "RM 马来西亚令吉 (MYR)",
    "¥ Chinese Yuan (CNY)": "¥ 人民币 (CNY)",
    "S$ Singapore Dollar (SGD)": "S$ 新加坡元 (SGD)",
    "€ Euro (EUR)": "€ 欧元 (EUR)",
    "£ British Pound (GBP)": "£ 英镑 (GBP)",
    "¥ Japanese Yen (JPY)": "¥ 日元 (JPY)",
    "HK$ Hong Kong Dollar (HKD)": "HK$ 港元 (HKD)",
    "A$ Australian Dollar (AUD)": "A$ 澳元 (AUD)",
    "Custom symbol…": "自定义符号…",
    "Enter a custom currency symbol, e.g. Rp": "输入自定义货币符号，例如 Rp",
    "Number Format": "数字格式",
    "CN Units (万 / 亿)": "中文单位（万 / 亿）",
    "International (K / M / B)": "国际单位（K / M / B）",
    "This only changes how numbers are displayed — it does not affect any calculation or slider range.": "这只改变数字的显示方式，不影响任何计算或滑块范围。",
    "Real terms (today’s money)": "实际价值（按今日购买力）",
    "General inflation for real terms": "实际价值折算所用通胀率",
    "Deflates every path by this rate before analysis, so thresholds and targets are in today’s money. Not applied to NPV (already discounted).": "分析前按此利率对每条路径做平减，因此阈值和目标均以今日购买力计。不适用于 NPV（本身已贴现）。",

    /* ---------- custom mode ---------- */
    "Custom Variable Naming": "自定义变量名称",
    "Label for the initial amount field": "初始金额的标签",
    "Label for the annual cash outflow/inflow field": "年度现金流出 / 流入的标签",
    "Label for the core risk metric (e.g. Probability of Ruin)": "核心风险指标的标签（例如：破产概率）",
    "Risk event is triggered when…": "风险事件的触发条件…",
    "value touches ≤ threshold at any time": "任意时点数值触及 ≤ 阈值",
    "final value ends below threshold": "期末数值低于阈值",
    "final value ends above threshold": "期末数值高于阈值",
    "Threshold / target value": "阈值 / 目标值",
    "0, 2m, 500k": "0、2m、500k、250万",
    "Longevity: ruin only counts while alive": "长寿模式：仅在本人在世时才计入破产",
    "Savings goal? Choose “ends below threshold” and set the threshold to your target — the gauge then shows the probability of missing it. Use a negative withdrawal for contributions. Rename variables above; the engine is the same.": "想做储蓄目标？选择“期末数值低于阈值”并把阈值设为目标金额，仪表盘就会显示未达标的概率。供款请用负的提取额。可在上方重命名变量，计算引擎不变。",
    "Underlying Formula Type": "底层公式类型",
    "General Cash-Flow Model (savings, withdrawals, any pot of money)": "通用现金流模型（储蓄、提取，任何一笔资金）",
    "Actuarial Reserve Model (with Mortality)": "精算准备金模型（含死亡率）",
    "Discounted Cash Flow Model (Cumulative NPV)": "贴现现金流模型（累计 NPV）",
    "Debt Amortization Model (Balance Evolves with Rate)": "债务摊还模型（余额随利率变化）",

    /* ---------- core parameters ---------- */
    "Core Financial Parameters": "核心财务参数",
    "Initial Assets": "初始资产",
    "Mean Annual Return": "平均年收益率",
    "Annual Volatility": "年波动率",
    "Annual Withdrawal / Payout": "年度提取 / 支付",
    "Inflation Rate": "通胀率",
    "Project Extras": "项目附加项",
    "Terminal / sale value (final year)": "期末 / 出售价值（最后一年）",
    "Ramp-up years to full cash flow (0 = off)": "达到满额现金流所需年数（0 = 关闭）",
    "Tax on cash inflows (%)": "现金流入税率 (%)",
    "Ramp and tax apply to the default cash-flow path; yearly schedule values are used exactly as typed.": "爬坡和税率仅作用于默认现金流路径；逐年计划表中的数值按输入原样使用。",

    /* ---------- schedule ---------- */
    "Year-by-Year Schedule": "逐年计划表",
    "Different return / cash flow each year": "每年使用不同的收益率 / 现金流",
    "Prefill": "预填",
    "Clear": "清空",
    "Paste from Excel — two columns: Return%  CashFlow (one row per year, from Yr 1). One column = cash flow only.": "从 Excel 粘贴：两列，收益率%  现金流（每年一行，从第 1 年开始）。只有一列时视为仅现金流。",
    "Apply pasted rows": "应用粘贴的数据",
    "Yr": "年",
    "Return %": "收益率 %",
    "Cash flow": "现金流",
    "mean": "均值",
    "default": "默认",
    "+ money in (contributions, premiums, revenue) · − money out (withdrawals, payments). Blank cells fall back to the main assumptions. NPV scenario: Cash flow = that year’s inflow, Return = growth.": "+ 为资金流入（供款、保费、收入） · − 为资金流出（提取、支付）。留空的单元格沿用主要假设。NPV 场景中：现金流 = 当年流入，收益率 = 增长率。",

    /* ---------- mortality ---------- */
    "Mortality Model · Gompertz": "死亡率模型 · Gompertz",
    "Gompertz–Makeham Assumption": "Gompertz–Makeham 假设",
    "Starting Age": "起始年龄",
    "α (Base Force of Mortality)": "α（基础死亡力）",
    "β (Mortality Growth Rate)": "β（死亡率增长速度）",
    "A (Constant Accidental Hazard)": "A（恒定意外风险）",
    "Number of Policies": "保单数量",
    "Average Benefit per Policy": "每张保单平均给付",
    "Reduce policies as deaths occur": "随死亡发生减少在保保单数",
    "Random death counts (mortality risk)": "随机死亡人数（死亡风险）",
    "Deaths are expected-value by default; switch on random death counts (normal approx. to Binomial) to add pure mortality risk on top of investment risk. Not a substitute for a full life table.": "死亡人数默认取期望值；开启随机死亡人数（二项分布的正态近似）后，会在投资风险之上叠加纯死亡风险。不能替代完整的生命表。",
    "Use custom life table (qx)": "使用自定义生命表（qx）",
    "Paste rows: age, qx (e.g. 65, 0.0112)": "粘贴数据行：年龄, qx（例如 65, 0.0112）",
    "Values are per 1,000": "数值为每千人",
    "Apply table": "应用生命表",
    "Fill from Gompertz": "用 Gompertz 生成",
    "Paste any official table (e.g. your regulator’s) — the Gompertz sliders are bypassed while it is on.": "可粘贴任何官方生命表（例如监管机构发布的）。启用期间 Gompertz 滑块不起作用。",
    "Need at least 2 valid rows: age, qx between 0 and 1 (tick “per 1,000” if needed).": "至少需要 2 行有效数据：年龄, qx（0 到 1 之间；如为每千人请勾选“数值为每千人”）。",
    "Loaded {n} ages ({min}–{max}).": "已载入 {n} 个年龄（{min}–{max}）。",
    " {n} missing ages filled from the previous age.": "有 {n} 个缺失年龄已用前一年龄的数值补齐。",
    " Ages outside the table use the nearest edge value; Gompertz sliders are bypassed.": "表外年龄使用最近的边界值；Gompertz 滑块不起作用。",

    /* ---------- distribution ---------- */
    "Simulation Distribution": "模拟分布",
    "Normal": "正态",
    "Fat-Tail (t)": "厚尾 (t)",
    "Log-Normal": "对数正态",
    "t-Distribution Degrees of Freedom (lower = fatter tails)": "t 分布自由度（越低尾部越厚）",
    "Lower degrees of freedom raise the odds of extreme (black-swan) market shocks.": "自由度越低，出现极端（黑天鹅）市场冲击的可能性越高。",
    "Model assumption: annual returns are i.i.d. — no mean reversion or historical correlation is modeled. This is a parametric scenario simulation and typically produces more conservative results than a real historical backtest.": "模型假设：各年收益率独立同分布，未考虑均值回归或历史相关性。这是参数化的情景模拟，结果通常比真实的历史回测更保守。",

    /* ---------- benchmark ---------- */
    "Risk-Free Benchmark": "无风险基准",
    "Overlay benchmark line on chart": "在图表上叠加基准线",
    "Reference Country / Asset": "参考国家 / 资产",
    "Malaysia EPF (historical avg ≈5.5%)": "马来西亚 EPF（历史平均 ≈5.5%）",
    "Malaysia Fixed Deposit / OPR (≈3.0%)": "马来西亚定期存款 / OPR（≈3.0%）",
    "Singapore CPF OA (≈4.0%)": "新加坡 CPF 普通账户（≈4.0%）",
    "China 5-Year Treasury / CD (≈2.0%)": "中国 5 年期国债 / 大额存单（≈2.0%）",
    "US 10-Year Treasury (≈4.5%)": "美国 10 年期国债（≈4.5%）",
    "UK Gilts (≈4.2%)": "英国金边债券（≈4.2%）",
    "Custom rate…": "自定义利率…",
    "Custom Annual Rate": "自定义年利率",
    "The benchmark reruns the same cash-flow formula with a fixed, deterministic rate (no volatility), for comparing \"what if there were no market volatility, only this rate.\" Rates are approximate historical references, not live data — for illustrative comparison only.": "基准线用固定的确定性利率（无波动）重新运行同一现金流公式，用来比较“如果没有市场波动、只有这一利率会怎样”。利率为大致的历史参考值，并非实时数据，仅供示意比较。",

    /* ---------- run controls ---------- */
    "Run Controls": "运行控制",
    "Number of Simulations": "模拟次数",
    "Time Horizon (Years)": "时间跨度（年）",
    "Stress Test": "压力测试",
    "Market shock in year (0 = off)": "市场冲击发生的年份（0 = 关闭）",
    "Shock size (return hit, %)": "冲击幅度（收益率下降，%）",
    "Sequence-of-returns test: subtracts this from that year’s return (mortgage: adds to the rate; NPV: cuts cash-flow growth).": "收益顺序风险测试：从该年收益率中扣除此幅度（房贷：加到利率上；NPV：削减现金流增长）。",
    "Lock random seed (stable while dragging)": "锁定随机种子（拖动时结果保持稳定）",
    "Seed number": "种子数值",
    "Re-run Simulation ↻": "重新运行模拟 ↻",
    "Parameter Snapshots": "参数快照",
    "+ Save Current Snapshot": "+ 保存当前快照",
    "Keeps up to 3 snapshots for side-by-side comparison of different assumptions; a comparison table appears below the charts.": "最多保留 3 个快照，用于并排比较不同假设；对比表会显示在图表下方。",

    /* ---------- main area ---------- */
    "Asset Trajectory Fan Chart": "资产轨迹扇形图",
    "P10 · P50 · P90 confidence band": "P10 · P50 · P90 置信带",
    "P10–P90 range": "P10–P90 区间",
    "P50 median path": "P50 中位数路径",
    "Zero / threshold line": "零线 / 阈值线",
    "Risk-free benchmark": "无风险基准",
    "P50 Median": "P50 中位数",
    "Zero baseline": "零基线",
    "⚠️ The charting engine failed to initialize (your browser may have blocked script execution on this page). KPIs, the gauge, and the summary still work normally, but the chart area can't render right now. Try refreshing, or open this file in a different browser.": "⚠️ 图表引擎初始化失败（浏览器可能阻止了本页的脚本执行）。关键指标、仪表盘和摘要仍可正常使用，但图表区域暂时无法显示。请尝试刷新，或换一个浏览器打开。",
    "RUIN PROBABILITY": "破产概率",
    "Waiting for simulation results…": "等待模拟结果…",
    "Median Key Year": "关键年份（中位数）",
    "Terminal Assets, Median (P50)": "期末资产，中位数 (P50)",
    "Terminal Assets, P10 / P90 Range": "期末资产，P10 / P90 区间",
    "AUTO-GENERATED INSIGHT": "自动生成的解读",
    "Initializing simulation engine…": "正在初始化模拟引擎…",
    "Snapshot Comparison": "快照对比",
    "Click × in the top-right to remove a snapshot": "点击右上角的 × 可删除快照",
    "Risk Metrics": "风险指标",
    "Terminal-value statistics · tail risk · sampling error": "期末数值统计 · 尾部风险 · 抽样误差",
    "Sensitivity & Solver": "敏感性分析与求解器",
    "One-at-a-time shocks · same random seed": "逐项冲击 · 相同随机种子",
    "Event probability": "事件概率",
    "Median terminal value": "期末数值中位数",
    "Run sensitivity ▸": "运行敏感性分析 ▸",
    "Target event %": "目标事件概率 %",
    "Solve annual cash flow ▸": "求解年度现金流 ▸",
    "Run the tornado to see which assumption moves the result most. The solver finds the withdrawal (or contribution / payment) that hits your target event probability.": "运行龙卷风图，查看哪项假设对结果影响最大。求解器会找出刚好达到目标事件概率的提取额（或供款 / 还款额）。",
    "Event Probability Over Time": "事件概率随时间变化",
    "Share of paths in the risk-event state by year": "各年份处于风险事件状态的路径占比",
    "Terminal Wealth Histogram": "期末财富直方图",
    "Distribution of the year-N terminal value across all simulated paths": "所有模拟路径在第 N 年的期末数值分布",
    "The exported report card includes the fan chart, ruin-probability gauge, and key metrics — suited for internal reporting, client conversations, or social sharing. All calculations run locally in your browser; no data is uploaded.": "导出的报告卡包含扇形图、破产概率仪表盘和关键指标，适合内部汇报、客户沟通或社交分享。所有计算都在你的浏览器本地运行，不会上传任何数据。",
    "🔗 Copy Share Link": "🔗 复制分享链接",
    "⇩ Export CSV Detail": "⇩ 导出 CSV 明细",
    "⇩ Export PNG Report Card": "⇩ 导出 PNG 报告卡",
    "⇩ Export PDF Report": "⇩ 导出 PDF 报告",

    /* ---------- scenarios ---------- */
    "Retirement Ruin Simulation": "退休破产模拟",
    "FIRE & Retirement Ruin": "FIRE 与退休破产",
    "Actuarial Reserve Sensitivity": "精算准备金敏感性",
    "Reserve & Gompertz": "准备金与 Gompertz",
    "Project NPV Risk Assessment": "项目 NPV 风险评估",
    "Corporate Capital at Risk": "企业资本风险",
    "Mortgage Stress Test": "房贷压力测试",
    "Retirement & Longevity": "退休与长寿",
    "Will the money outlast me?": "钱够用一辈子吗？",
    "Savings Goal (Education / House)": "储蓄目标（教育 / 购房）",
    "Will I hit my target?": "能达成目标吗？",
    "Rental Property Investment": "出租房产投资",
    "Real Estate NPV": "房地产 NPV",
    "Business / Startup Venture": "企业 / 创业项目",
    "Ramp-up NPV": "爬坡期 NPV",
    "Custom / Expert Mode": "自定义 / 专家模式",

    "Mean Annual Return (%)": "平均年收益率 (%)",
    "Annual Volatility (%)": "年波动率 (%)",
    "Annual Withdrawal": "年度提取额",
    "Inflation Rate (%)": "通胀率 (%)",
    "Initial Reserve": "初始准备金",
    "Expected Portfolio Return (%)": "组合预期收益率 (%)",
    "Portfolio Volatility (%)": "组合波动率 (%)",
    "(auto-computed from mortality model)": "（由死亡率模型自动计算）",
    "Expense Inflation (%)": "费用通胀率 (%)",
    "Initial Investment": "初始投资",
    "Mean Cash-Flow Growth Rate (%)": "平均现金流增长率 (%)",
    "Cash-Flow Volatility (%)": "现金流波动率 (%)",
    "Expected Annual Cash Inflow": "预期年度现金流入",
    "Discount Rate (%)": "贴现率 (%)",
    "Loan Principal": "贷款本金",
    "Mean Floating Rate (%)": "平均浮动利率 (%)",
    "Rate Volatility (%)": "利率波动率 (%)",
    "Annual Payment": "年还款额",
    "(not used in this scenario)": "（本场景未使用）",
    "Retirement Savings": "退休储蓄",
    "Withdrawal Inflation (%)": "提取额通胀率 (%)",
    "Current Savings": "当前储蓄",
    "Expected Return (%)": "预期收益率 (%)",
    "Volatility (%)": "波动率 (%)",
    "Annual Flow (− = contribute)": "年度现金流（− 表示供款）",
    "Flow Growth (%)": "现金流增长率 (%)",
    "Equity Invested (deposit + costs)": "投入的自有资金（首付 + 费用）",
    "Rent Growth (%)": "租金增长率 (%)",
    "Rent / Vacancy Volatility (%)": "租金 / 空置波动率 (%)",
    "Year-1 Net Rent (after costs)": "第 1 年净租金（扣除费用后）",
    "Upfront Investment": "前期投资",
    "Cash-Flow Growth (%)": "现金流增长率 (%)",
    "Full-Run-Rate Annual Cash Inflow": "满负荷运转时的年度现金流入",
    "Initial Amount": "初始金额",
    "Annual Cash Outflow": "年度现金流出",
    "Adjustment Rate (%)": "调整率 (%)",

    "Reserve Fan Chart": "准备金扇形图",
    "Cumulative NPV Fan Chart": "累计 NPV 扇形图",
    "Loan Balance Fan Chart": "贷款余额扇形图",
    "Savings Fan Chart (alive or not)": "储蓄扇形图（不论是否在世）",
    "Savings Growth Fan Chart": "储蓄增长扇形图",
    "Cumulative NPV Fan Chart (incl. sale)": "累计 NPV 扇形图（含出售）",
    "Cumulative NPV Fan Chart (venture)": "累计 NPV 扇形图（创业项目）",
    "Custom Simulation Fan Chart": "自定义模拟扇形图",
    " · real terms": " · 实际价值",

    "RESERVE DEPLETION PROBABILITY": "准备金耗尽概率",
    "PROBABILITY OF LOSS": "亏损概率",
    "FAILURE TO PAY OFF PROBABILITY": "未能还清概率",
    "PROBABILITY OF OUTLIVING MONEY": "钱比人先花完的概率",
    "PROBABILITY OF MISSING TARGET": "未达目标概率",
    "Custom Risk Metric": "自定义风险指标",

    "Median Year of Ruin": "破产年份（中位数）",
    "Median Year of Depletion": "耗尽年份（中位数）",
    "Median Payback Year": "回本年份（中位数）",
    "Median Payoff Year": "还清年份（中位数）",
    "Median Year Money Runs Out": "资金耗尽年份（中位数）",
    "Median Year Target Reached": "达成目标年份（中位数）",
    "Median Key-Event Year": "关键事件年份（中位数）",

    "Distribution of year-N terminal asset balance across all paths": "所有路径第 N 年期末资产余额的分布",
    "Distribution of year-N terminal reserve balance across all paths": "所有路径第 N 年期末准备金余额的分布",
    "Distribution of year-N cumulative NPV across all paths": "所有路径第 N 年累计 NPV 的分布",
    "Distribution of remaining balance at year N (loan maturity) across all paths": "所有路径在第 N 年（贷款到期）剩余余额的分布",
    "Distribution of year-N balance across all paths": "所有路径第 N 年余额的分布",
    "Distribution of year-N savings (today’s money)": "第 N 年储蓄的分布（按今日购买力）",
    "Distribution of year-N cumulative NPV incl. sale value": "第 N 年累计 NPV 的分布（含出售价值）",
    "Distribution of year-N cumulative NPV incl. exit value": "第 N 年累计 NPV 的分布（含退出价值）",
    "Distribution of the year-N terminal value across all paths": "所有路径第 N 年期末数值的分布",

    /* ---------- slider value units ---------- */
    "{n} yr": "{n} 年",
    "{n} yo": "{n} 岁",
    "{n} policies": "{n} 份保单",
    "off": "关闭",
    "Year {n}": "第 {n} 年",
    "Yr {n}": "第 {n} 年",
    "df={n}": "自由度={n}",

    /* ---------- results ---------- */
    "{n} paths × {y}y · {ms} ms · run {r}x this session": "{n} 条路径 × {y} 年 · {ms} 毫秒 · 本次访问已运行 {r} 次",
    "LOW RISK": "低风险",
    "MODERATE RISK": "中等风险",
    "HIGH RISK": "高风险",
    "Share of paths where assets/reserve fall to 0 or below at any point in the horizon.": "在时间跨度内任意时点资产 / 准备金降至 0 或以下的路径占比。",
    "Share of paths where the project's NPV is still negative at the end of the horizon.": "期末项目 NPV 仍为负的路径占比。",
    "Share of paths where the balance is still above 0 (not paid off) at loan maturity.": "贷款到期时余额仍大于 0（未还清）的路径占比。",
    "Share of paths touching the threshold at any point in the horizon.": "在时间跨度内任意时点触及阈值的路径占比。",
    "Share of paths ending below the threshold.": "期末低于阈值的路径占比。",
    "Share of paths ending above the threshold.": "期末高于阈值的路径占比。",
    " ±{x}pp sampling error (95% CI).": "抽样误差 ±{x} 个百分点（95% 置信区间）。",
    "Not triggered": "未触发",
    "within the {y}-year horizon": "在 {y} 年期限内",
    "not triggered within the {y}-year horizon": "在 {y} 年期限内未触发",
    "Year {y} · median of {n} simulations": "第 {y} 年 · {n} 次模拟的中位数",
    "80% confidence-band width {w}": "80% 置信带宽度 {w}",
    "Mean terminal value": "期末数值均值",
    "Std. deviation": "标准差",
    "P5 terminal (≈VaR 95%)": "P5 期末值（≈VaR 95%）",
    "CTE 5% (avg of worst 5%)": "CTE 5%（最差 5% 的平均值）",
    "P95 terminal": "P95 期末值",
    "Event-prob. sampling error": "事件概率抽样误差",
    "±{x}pp (95% CI)": "±{x} 个百分点（95% 置信区间）",
    "Life expectancy at start age": "起始年龄的预期寿命",
    "{n} yrs": "{n} 年",
    "NPV at expected cash flows": "按预期现金流计算的 NPV",
    "IRR at expected cash flows": "按预期现金流计算的 IRR",
    "n/a": "不适用",
    "{n} paths": "{n} 条路径",

    /* ---------- sensitivity / solver ---------- */
    "Mean return / growth": "平均收益 / 增长率",
    "Volatility": "波动率",
    "Initial amount": "初始金额",
    "Annual cash flow": "年度现金流",
    "Discount rate": "贴现率",
    "Inflation / growth": "通胀 / 增长率",
    "Benefit per policy": "每张保单给付",
    "Mortality slope β": "死亡率斜率 β",
    "Terminal value": "期末价值",
    "Input lower": "输入值调低",
    "Input higher": "输入值调高",
    "Base {base} ({n} paths, same seed). Each bar shows the result when that input moves down (gold) or up (accent); longest bar = biggest driver.": "基准值 {base}（{n} 条路径，相同种子）。每根柱表示该输入下调（金色）或上调（强调色）时的结果；柱越长，影响越大。",
    "Solver applies to withdrawal / payment models (retirement, goal, longevity, mortgage, custom).": "求解器适用于提取 / 还款类模型（退休、目标、长寿、房贷、自定义）。",
    "Target not reachable even at the most favourable flow tested.": "即使在测试范围内最有利的现金流下，也无法达到目标。",
    "Target is met across the whole range tested — the constraint is not binding.": "在整个测试范围内都能达到目标，约束并未生效。",
    "Minimum annual payment for ≤{p}% event probability: {x}": "使事件概率 ≤{p}% 所需的最低年还款额：{x}",
    "Maximum annual withdrawal for ≤{p}% event probability: {x} ({pct}% of initial)": "使事件概率 ≤{p}% 的最高年提取额：{x}（占初始金额 {pct}%）",
    "Required annual contribution for ≤{p}% event probability: {x}": "使事件概率 ≤{p}% 所需的年供款额：{x}",
    "Apply": "应用",

    /* ---------- snapshots / export ---------- */
    "Scenario": "场景",
    "Mean Return / Volatility": "平均收益率 / 波动率",
    "Time Horizon": "时间跨度",
    "Risk Event Probability": "风险事件概率",
    "Terminal P50": "期末 P50",
    "Snapshot #{n}": "快照 #{n}",
    "Simulations": "模拟次数",
    "Horizon": "时间跨度",
    "Distribution": "分布",
    "Year": "年份",
    "Benchmark": "基准",
    "Simulation_Index": "模拟序号",
    "Terminal_Value": "期末数值",
    "✓ Link copied": "✓ 链接已复制",
    "Copy this link to share your current settings:": "复制此链接即可分享你当前的设置：",
    "Actuarial & Financial Probability Simulation Report": "精算与金融概率模拟报告",
    "Scenario: {name} ({tag})": "场景：{name}（{tag}）",
    "Generated: {d}": "生成时间：{d}",
    "P10 ~ P90 Range": "P10 ~ P90 区间",
    "Generated locally by Actuarial & Monte Carlo Risk Visualizer · For reference only — not investment or actuarial advice": "由精算与蒙特卡洛风险可视化器在本地生成 · 仅供参考，不构成投资或精算建议",

    /* ---------- tour / typed inputs ---------- */
    "Click to type a value, e.g. 2.5m or 800k": "点击后可直接输入数值，例如 2.5m、800k、250万",
    "Parameters": "调整参数",
    "Charts": "查看图表",
    "Language": "语言"
  };

  /* Plain-language summaries (Chinese). Same inputs as SCENARIOS[*].summary in app.js. */
  function pc(s){ return (s.eventProb*100).toFixed(1); }
  function cls(s){ return s.eventProb>0.3 ? 'hl-red' : 'hl'; }
  var SUMMARY_ZH = {
    retirement: function(s){
      if(s.eventProb<=0) return '在 <span class="hl-teal">'+s.vol+'%</span> 波动率和 <span class="hl-teal">'+s.ret+'%</span> 预期收益率下，资金在整个期限内<span class="hl-teal">不会耗尽</span>，这个方案相当稳健。';
      var y = s.medianEventYear!=null ? '在第 <span class="hl">'+s.medianEventYear+'</span> 年前后' : '在期限内';
      return '在 <span class="hl">'+s.vol+'%</span> 波动率和 <span class="hl">'+s.ret+'%</span> 预期收益率下，资金'+y+'耗尽的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>。';
    },
    insurance: function(s){
      if(s.eventProb<=0) return '结合 Gompertz 死亡率模型（α='+s.gAlpha+'，β='+s.gBeta+'）与 <span class="hl-teal">'+s.vol+'%</span> 的投资波动率，准备金在期限内<span class="hl-teal">不会耗尽</span>，理赔压力看起来可控。';
      var y = s.medianEventYear!=null ? '约在第 <span class="hl">'+s.medianEventYear+'</span> 年' : '接近期限末';
      return '结合 Gompertz 死亡率模型与 <span class="hl">'+s.vol+'%</span> 的市场波动率，准备金在保单期限内耗尽的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>，耗尽年份的中位数'+y+'。';
    },
    npv: function(s){
      var y = s.medianEventYear!=null ? '约在第 <span class="hl-teal">'+s.medianEventYear+'</span> 年回本' : '在期限内<span class="hl-red">无法回本</span>';
      return '在 <span class="hl">'+s.vol+'%</span> 现金流波动率和 <span class="hl">'+s.inflation+'%</span> 贴现率下，项目 NPV 为负（亏损）的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>；中位数路径'+y+'。';
    },
    mortgage: function(s){
      var y = s.medianEventYear!=null ? '多数路径会提前还清，约在第 <span class="hl-teal">'+s.medianEventYear+'</span> 年' : '多数路径<span class="hl-red">无法在贷款期内还清</span>';
      return '在 <span class="hl">'+s.vol+'%</span> 利率波动率下，贷款到期时仍有欠款的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>；'+y+'。';
    },
    longevity: function(s){
      return '在 <span class="'+cls(s)+'">'+pc(s)+'%</span> 的模拟中，钱会在<b>你还在世时</b>花完。身后才出现的资金耗尽不计入。可更换生命表或 Gompertz 参数，以贴合你自己的健康状况和性别。';
    },
    goal: function(s){
      return '在持续供款的情况下，期末<b>低于目标</b>（按今日购买力计）的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>。可使用下方的求解器，找出能达到你期望把握度的供款额。';
    },
    rental: function(s){
      return '计入租金和期末出售后，这处房产按该贴现率计算 <b>NPV 为负</b> 的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>。在计划表中填入各年租金或空置年份，可得到更贴近现实的路径。';
    },
    startup: function(s){
      return '现金流在最初几年逐步爬坡，并带有厚尾波动；项目最终 <b>NPV 为负</b> 的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>。';
    },
    custom: function(s){
      var y = s.medianEventYear!=null ? '约在第 '+s.medianEventYear+' 年' : '在期限内';
      return '在你的自定义参数下，风险事件'+y+'触发的概率为 <span class="'+cls(s)+'">'+pc(s)+'%</span>。可在左侧面板切换底层公式类型并重命名变量，搭建你自己的模型。';
    }
  };

  function norm(s){ return String(s).replace(/\s+/g,' ').trim(); }
  var ZHN = {};   // whitespace-normalised copy, so markup line breaks never break a match
  Object.keys(ZH).forEach(function(k){ ZHN[norm(k)] = ZH[k]; });

  var api = { lang: detect() };

  api.t = function(k, v){
    var s = (api.lang==='zh' && ZHN[norm(k)]!==undefined) ? ZHN[norm(k)] : k;
    return v ? s.replace(/\{(\w+)\}/g, function(m, n){ return v[n]!==undefined ? v[n] : m; }) : s;
  };
  api.summaryZh = function(id, s){ var f = SUMMARY_ZH[id]; return f ? f(s) : null; };

  /* ---------- static markup ---------- */
  var ATTRS = ['placeholder','title','aria-label'];
  function sync(store, cur, key){
    // Remember the English source the first time we see a translatable string. If app code has
    // rewritten the value since our last write, forget the old record and treat it as new.
    if(store.src!==undefined && store.out!==cur){ store.src = undefined; }
    if(store.src===undefined){
      if(ZHN[norm(cur)]===undefined) return null;
      store.src = cur;
    }
    var m = store.src.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var out = (api.lang==='zh' && ZHN[norm(m[2])]!==undefined) ? m[1]+ZHN[norm(m[2])]+m[3] : store.src;
    store.out = out;
    return out;
  }
  api.apply = function(root){
    root = root || document.body;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while((n = w.nextNode())){
      var p = n.parentNode;
      if(!n.nodeValue.trim() || !p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) continue;
      if(p.closest && p.closest('[data-no-i18n]')) continue;
      list.push(n);
    }
    list.forEach(function(node){
      var st = node.__i18n || (node.__i18n = {});
      var out = sync(st, node.nodeValue);
      if(out!==null && out!==node.nodeValue) node.nodeValue = out;
    });
    root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(function(el){
      if(el.closest('[data-no-i18n]')) return;
      var store = el.__i18nA || (el.__i18nA = {});
      ATTRS.forEach(function(a){
        if(!el.hasAttribute(a)) return;
        var st = store[a] || (store[a] = {});
        var out = sync(st, el.getAttribute(a));
        if(out!==null && out!==el.getAttribute(a)) el.setAttribute(a, out);
      });
    });
  };

  function chrome(){
    document.documentElement.lang = api.lang==='zh' ? 'zh-CN' : 'en';
    document.title = api.t('Actuarial & Monte Carlo Risk Visualizer');
    var b = document.getElementById('btnLang');
    if(b){ b.textContent = api.lang==='zh' ? 'EN' : '中文'; b.title = 'Language / 语言'; b.setAttribute('aria-label','Language / 语言'); }
  }

  api.set = function(l){
    api.lang = (l==='zh') ? 'zh' : 'en';
    try{ localStorage.setItem(KEY, api.lang); }catch(e){}
    chrome(); api.apply(document.body);
    window.dispatchEvent(new Event('langchange'));
  };

  window.I18N = api;
  window.t = api.t;
  Object.defineProperty(window, 'LANG', { get: function(){ return api.lang; } });
  document.documentElement.lang = api.lang==='zh' ? 'zh-CN' : 'en';

  document.addEventListener('DOMContentLoaded', function(){
    chrome(); api.apply(document.body);
    var b = document.getElementById('btnLang');
    if(b) b.addEventListener('click', function(){ api.set(api.lang==='zh' ? 'en' : 'zh'); });
  });
})();
