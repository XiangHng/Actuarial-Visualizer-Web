# Actuarial & Monte Carlo Risk Visualizer · 精算与蒙特卡洛风险可视化器

**English / 简体中文** in one page. Switch with the `中文 / EN` button, or open with `?lang=zh` / `?lang=en`.
一个页面同时支持中英文。点击右上角 `中文 / EN` 切换，或用 `?lang=zh` / `?lang=en` 打开。

Interactive Monte Carlo simulator for retirement ruin, longevity, savings goals, actuarial reserves (Gompertz–Makeham), project / rental / startup NPV and mortgage stress tests. Everything runs in your browser; no data is uploaded.
交互式蒙特卡洛模拟器，涵盖退休破产、长寿风险、储蓄目标、精算准备金、项目 / 房产 / 创业 NPV 与房贷压力测试。全部在浏览器本地运行，不上传任何数据。

## Run locally / 本地运行

Open `index.html` in a browser, or serve the folder: `python -m http.server 8000`.
直接用浏览器打开 `index.html`，或在目录下运行 `python -m http.server 8000`。

## Deploy on GitHub Pages / 部署到 GitHub Pages

1. Push this folder to a GitHub repository. / 把本文件夹推送到 GitHub 仓库。
2. **Settings → Pages → Build and deployment → Deploy from a branch**, choose `main` and `/ (root)`. / 选择 `main` 分支和 `/ (root)`。
3. Open `https://<user>.github.io/<repo>/`.

`.nojekyll` is included so Pages serves the files as-is.

## Structure / 结构

```
index.html              page markup
assets/css/style.css    styles
assets/js/i18n.js       EN/中文 dictionary and language switch
assets/js/app.js        simulation engine and UI
assets/js/addons.js     typed-value inputs and guided tour
assets/js/splash.js     start-up animation
assets/vendor/          Chart.js 4.5.1, jsPDF 4.2.1 (bundled, MIT)
```

## Adding or fixing a translation / 修改翻译

The English text is the key. Add `"English text": "中文"` to `ZH` in `assets/js/i18n.js`. Missing keys fall back to English. Use `{name}` placeholders for values.

## Disclaimer / 免责声明

Parametric scenario simulation for illustration only. Not investment or actuarial advice.
参数化情景模拟，仅供参考，不构成投资或精算建议。
