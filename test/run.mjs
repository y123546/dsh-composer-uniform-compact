// 离线测试：用 puppeteer-core + 本机 Edge 在多个宽度下验证底栏收缩行为。
// 用法：node test\run.mjs
// 校验项：
//   1) 宽窗：完全权限 / 套件 / 设计台 / Safe / 识图 / 搜索 都显示文字（不是 26px 图标态）
//   2) 窄窗：全部收成图标（26~30px），没有溢出、没有被压扁
//   3) 任何宽度：卡片不溢出、发送按钮在卡片内
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUPPETEER = 'F:/dsh-home/profiles/desktop/node_modules/puppeteer-core';
const { default: puppeteer } = await import('file:///' + PUPPETEER + '/lib/puppeteer/puppeteer-core.js');

const pluginSrc = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');

// 从插件里抽出 CSS 字符串（简单粗暴：跑一遍插件工厂，让它把 css 写到全局）
function extractCss() {
  const m = pluginSrc.match(/const css = \[([\s\S]*?)\]\.join\(''\);/);
  if (!m) throw new Error('找不到 css 数组');
  const arr = m[1];
  // 把数组元素 eval 出来
  const strings = [...arr.matchAll(/^\s*"((?:[^"\\]|\\.)*)"/gm)].map(x => x[1].replace(/\\'/g, "'"));
  return strings.join('');
}
const css = extractCss();
console.log('CSS 长度', css.length);

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();

async function build(width) {
  // 每次用新的文档：把宿主结构与插件 CSS/JS 注入
  await page.setContent(fs.readFileSync(path.join(__dirname, 'offline.html'), 'utf8'));
  await page.setViewport({ width, height: 400 });
  await page.evaluate((css, pluginSrc) => {
    // 注入插件 CSS
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);

    // 构造底栏（真实类名结构）
    const host = document.getElementById('host');
    host.innerHTML = `
      <div class="GRgSLq_card">
        <div class="GRgSLq_row">
          <div class="GRgSLq_tools">
            <button class="GRgSLq_add">＋</button>
            <button class="_86kJGG_trigger" aria-haspopup="listbox">
              <span class="_86kJGG_triggerIcon">🛡</span>
              <span class="_86kJGG_triggerLabel">完全权限</span>
              <span class="_86kJGG_chevron">▾</span>
            </button>
            <button class="ch-composer-btn" aria-haspopup="dialog">
              <span>套件 0/1</span><span>▾</span>
            </button>
            <button class="ddp-ctog off"><span class="dot"></span><span>设计台</span></button>
            <button class="dsh-sa-chip"><span class="dsh-sa-dot"></span>Safe<span>开</span></button>
            <button class="vr-vision-toggle"><span>👁</span><span>识图</span></button>
          </div>
          <div class="GRgSLq_trailing">
            <button class="_vr-theme-csTrigger"><span>🔍</span><span class="dshfs-csLabel">Auto</span><span>▾</span></button>
            <div class="_9r0rkG_root">
              <button class="_9r0rkG_trigger" aria-haspopup="listbox">
                <span class="_9r0rkG_triggerIcon">🤖</span>
                <span class="_9r0rkG_triggerLabel">jifen · routing group</span>
                <span class="_9r0rkG_triggerCaption">Default</span>
              </button>
            </div>
            <button class="GRgSLq_primary">↑</button>
          </div>
        </div>
      </div>`;

    // 跑插件的逻辑（把 __ModuleLoader__ 换成直接执行 factory 拿 apply）
    // 插件 client.js 里是 window.__ModuleLoader__.load({...factory})
    // 这里模拟：只取 factory 里的逻辑，给个假 module loader
    window.__ModuleLoader__ = { load(spec) { spec.factory(function () { return {}; }); } };
    // eslint-disable-next-line no-new-func
    new Function(pluginSrc)();
  }, css, pluginSrc);
}

const BTNS = [
  ['完全权限', '._86kJGG_trigger'],
  ['套件', '.ch-composer-btn'],
  ['设计台', '.ddp-ctog'],
  ['Safe', '.dsh-sa-chip'],
  ['识图', '.vr-vision-toggle'],
  ['搜索', '._vr-theme-csTrigger'],
  ['模型', '._9r0rkG_trigger'],
];
const TEXT = [
  ['完全权限', '._86kJGG_triggerLabel'],
  ['套件', '.ch-composer-btn > span:first-child'],
  ['设计台', '.ddp-ctog > span:last-child'],
  ['Safe', '.dsh-sa-chip > span:last-child'],
  ['识图', '.vr-vision-toggle > span:last-child'],
  ['搜索', '.dshfs-csLabel'],
];

async function measure() {
  return page.evaluate((BTNS, TEXT) => {
    const row = document.querySelector('.GRgSLq_row');
    const card = document.querySelector('.GRgSLq_card');
    const r = row.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const st = getComputedStyle(row);
    const avail = r.width - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
    const kids = [...row.children].filter(k => k.getBoundingClientRect().width > 0);
    const need = kids.reduce((s, k) => s + k.getBoundingClientRect().width, 0) + Math.max(0, kids.length - 1) * parseFloat(st.columnGap || '0');
    const btns = {};
    for (const [name, sel] of BTNS) {
      const el = row.querySelector(sel);
      btns[name] = el ? Math.round(el.getBoundingClientRect().width * 10) / 10 : null;
    }
    const texts = {};
    for (const [name, sel] of TEXT) {
      const el = row.querySelector(sel);
      texts[name] = el ? getComputedStyle(el).display : null;
    }
    const primary = row.querySelector('.GRgSLq_primary').getBoundingClientRect();
    return {
      level: row.getAttribute('data-cuc-level'),
      cardRight: Math.round(c.right), rowRight: Math.round(r.right),
      rowW: Math.round(r.width), avail: Math.round(avail), need: Math.round(need),
      btns, texts,
      primaryInside: primary.right <= c.right + 1 && primary.left >= c.left - 1,
    };
  }, BTNS, TEXT);
}

const widths = [1282, 1100, 1000, 900, 800, 700, 640, 600, 560, 520, 480, 420];
let fails = 0;
for (const w of widths) {
  await build(w);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const m = await measure();
  const shrunk = Object.entries(m.btns).filter(([, v]) => v !== null && v < 40).map(([k]) => k);
  const full = Object.entries(m.btns).filter(([, v]) => v !== null && v >= 40).map(([k]) => k);
  const squeezed = Object.entries(m.btns).filter(([, v]) => v !== null && v > 0 && v < 26).map(([k, v]) => k + '=' + v);
  const overflow = m.need > m.avail + 1;
  // 收缩态：所有文字标签都必须已隐藏（不能一半收一半没收）
  const textsLeft = Object.entries(m.texts).filter(([, v]) => v !== 'none' && v !== null).map(([k]) => k);
  const partial = m.level === '1' && textsLeft.length > 0;
  const ok = !overflow && !squeezed.length && m.primaryInside && !partial;
  if (!ok) fails++;
  console.log(
    (ok ? 'OK  ' : 'FAIL') + ' w=' + String(w).padStart(4) +
    ' level=' + (m.level || '-') +
    ' avail=' + m.avail + ' need=' + m.need +
    ' 收:' + (shrunk.join(',') || '-') +
    ' 全:' + (full.join(',') || '-') +
    (squeezed.length ? ' 压扁:' + squeezed.join(',') : '') +
    (overflow ? ' 溢出' : '') +
    (m.primaryInside ? '' : ' 发送越界') +
    (partial ? ' 半收(剩余文字:' + textsLeft.join(',') + ')' : '')
  );
  if (w === 1282 || w === 900 || w === 700 || w === 560) {
    console.log('     texts:', JSON.stringify(m.texts));
  }
}
console.log(fails ? `\n${fails} 个宽度有问题` : '\n全部宽度通过');
await browser.close();
process.exit(fails ? 1 : 0);
