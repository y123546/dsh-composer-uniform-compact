// dsh-composer-uniform-compact — 输入框底栏「统一收缩」插件。
//
// 问题
//   输入框底栏（宿主 InputBar 的 .row）控件变多以后，空间不够时只有「模型选择器」
//   和「搜索引擎切换器」会收缩成纯图标，其余控件（完全权限、套件、设计台、Safe、
//   识图）纹丝不动；更糟时模型组被整组压到 0 宽直接消失，看不出当前用的模型。
//
// 原因（已用宿主源码和运行时 DOM 实测确认）
//   1. 宿主用一个标记 data-model-compact 表达「放不下了」，由 InputBar 的
//      observeControlRow 维护：它比较 row.children 的宽度和与可用宽度，只有
//      「需要 > 可用」才加标记。实测两者恰好相等（need === avail）时不加，
//      所以那套「隐藏文字只留图标」的机制经常不触发。
//   2. trailing 组允许收缩到 0（flex: 0 1 auto），而 tools 组被锁死不收缩，
//      于是一旦空间不够，牺牲的总是模型组。
//
// 做法
//   本插件自己按 row 的真实可用宽度分级，给 row 打 data-cuc-level，
//   让所有控件按同一个阶梯依次让出空间，而不是只有模型组被牺牲：
//     1 级（≤ 620px）：先收次要控件的文字 —— 识图 / Safe / 搜索引擎；
//     2 级（≤ 520px）：再收主要控件的文字 —— 完全权限 / 套件 / 设计台，
//                      整排收成纯图标，模型入口与发送按钮一定留在原地。
//
// 为什么改这里而不改宿主或其它插件
//   改 app.asar 里的宿主 CSS、或改 dsh-capability-hub-ac 那类第三方插件的源码，
//   都会在 DSH 升级或插件升级后被覆盖。本插件是独立的一层：不碰宿主文件，
//   不碰其它插件，升级它们都不影响这里；代码完全在本地，随时可改可删。
//
// 选择器为什么用类名后缀
//   宿主是 CSS module，类名带哈希前缀（如 _86kJGG_triggerLabel），哈希随宿主
//   重新构建变化；属性后缀（[class$="_triggerLabel"]）只依赖稳定的后缀，宿主
//   升级后规则依然生效。控件用自己的语义类名（.vr-vision-toggle、.ddp-ctog、
//   .dsh-sa-chip）定位，这些更稳定。

window.__ModuleLoader__.load({
  id: 'dsh-composer-uniform-compact',
  factory: (require) => {
    'use strict';

    const css = [
      // ── 窄态：整体缩小一号，文字全部保留 ────────────────────────────────
      // 不做「隐藏文字只留图标」——那样信息全丢、只剩一堆点，认不出是什么。
      // 改成一档整体缩小：字号、左右内边距、图标尺寸一起小一点，整排变窄，
      // 但每个控件的名字都还在。足够窄时（data-cuc-level=2）再缩一档。
      "[data-cuc-level] .vr-vision-toggle,",
      "[data-cuc-level] .dsh-sa-chip,",
      "[data-cuc-level] .ddp-ctog,",
      "[data-cuc-level] .ch-composer-btn,",
      "[data-cuc-level] .dshfs-csTrigger,",
      "[data-cuc-level] [class$='_trigger'],",
      "[data-cuc-level] .dsh-mcp-quick-trigger",
      "{font-size: 12px !important;padding-left: 4px !important;padding-right: 4px !important;height: 26px !important;gap: 3px !important;flex: 0 0 auto !important;}",
      // 图标跟着小一点，和缩小后的字号协调。
      "[data-cuc-level] .vr-vision-toggle svg,",
      "[data-cuc-level] .ch-composer-btn svg,",
      "[data-cuc-level] .dshfs-csTrigger svg,",
      "[data-cuc-level] .dsh-mcp-quick-trigger svg,",
      "[data-cuc-level] [class$='_triggerIcon'] svg",
      "{width: 14px !important;height: 14px !important;}",
      // 第二档（更窄）：再小一号。
      "[data-cuc-level='2'] .vr-vision-toggle,",
      "[data-cuc-level='2'] .dsh-sa-chip,",
      "[data-cuc-level='2'] .ddp-ctog,",
      "[data-cuc-level='2'] .ch-composer-btn,",
      "[data-cuc-level='2'] .dshfs-csTrigger,",
      "[data-cuc-level='2'] [class$='_trigger']",
      "{font-size: 11px !important;padding-left: 3px !important;padding-right: 3px !important;height: 24px !important;gap: 2px !important;}",
      "[data-cuc-level='2'] .vr-vision-toggle svg,",
      "[data-cuc-level='2'] .ch-composer-btn svg,",
      "[data-cuc-level='2'] .dshfs-csTrigger svg,",
      "[data-cuc-level='2'] [class$='_triggerIcon'] svg",
      "{width: 12px !important;height: 12px !important;}",
      // ── 权限触发按钮定宽（仅宽态）───────────────────────────────────────
      // 宽态下选中项文字长短不同（「工作区内修改」比「完全权限」宽），按钮会
      // 变宽变窄，后面所有图标跟着移动。锁成固定宽度：文字截断，宽度不变。
      // 窄态放掉这个定宽，让它随整体缩小。
      "html body [data-cuc-row]:not([data-cuc-level]) [class$='_trigger']",
      "{width:106px !important;min-width:106px !important;max-width:106px !important;}",
      "html body [data-cuc-row]:not([data-cuc-level]) [class$='_trigger'] [class$='_triggerLabel']",
      "{flex:1 1 auto !important;overflow:hidden !important;text-overflow:ellipsis !important;}",
      // ── 整行布局 ────────────────────────────────────────────────────────
      // 底栏必须保持单行：宿主的 .row 默认 flex-wrap:wrap，空间不够时会把
      // trailing 组（模型/发送）折到第二行，底栏就变成两排。
      // 右侧组用 margin-left:auto 靠右，与左侧工具组之间留出空隙。
      // 这些规则挂在 data-cuc-row（只要找到底栏就加，不管宽窄），因为宽窗
      // 同样会换行。
      "[data-cuc-row]",
      "{flex-wrap:nowrap !important;}",
      // 行内 gap 收紧到 4px：图标更密，整排更紧凑。
      "[data-cuc-row]",
      "{gap:4px !important;}",
      // 两个分组内部（tools / trailing）的间距也收到 4px。
      "[data-cuc-row] > [class$='_tools'], [data-cuc-row] > [class$='_trailing']",
      "{gap:4px !important;}",
      // 「标准」组（宿主 standardControls）内部同样收紧。
      "[data-cuc-row] [class$='_standardControls']",
      "{gap:4px !important;}",
      // 模型选择器允许收缩并截断，绝不把发送按钮顶出卡片。
      // 收缩态下它也要保底 26px，不与其他触发器（权限按钮）混淆。
      "[data-cuc-row] [class$='_trigger'][aria-haspopup='listbox']",
      "{flex:0 1 auto !important;min-width:26px !important;max-width:180px !important;overflow:hidden !important;}",
      // 模型选择器的按钮带 _teamMode 类（DOM 实测），用它精确限宽并截断模型名，
      // 否则「jifen · routing group」这种长名字会把整排撑出卡片。
      "[data-cuc-row] [class$='_teamMode']",
      "{flex:0 1 auto !important;min-width:0 !important;max-width:150px !important;overflow:hidden !important;}",
      "[data-cuc-row] [class$='_teamMode'] [class$='_triggerLabel']",
      "{overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important;min-width:0 !important;}",
      "[data-cuc-level] [class$='_teamMode']",
      "{max-width:130px !important;}",
      // 发送按钮固定 32px 不收缩，且始终是行内最后一个元素。
      "[data-cuc-row] [class$='_primary']",
      "{flex:0 0 auto !important;margin-right:0 !important;}",
      // 卡片右侧留出 4px（一个空格），发送按钮贴边但不顶出。
      "[data-cuc-row]",
      "{padding-right:4px !important;}",
      // ── 整体布局：所有控件作为同一层的 flex item 均匀分布 ──────────────
      // 宿主把控件分装在 .tools / .trailing 两个组里（还有嵌套的 modes、
      // standardControls），所以「左半边动、右半边不动」以及 Safe 压住方块
      // 这类问题都出在分组上。这里把两组都展开成 display:contents，
      // 让所有控件成为底栏同一层的 flex item，再由 space-evenly 统一均分：
      // 不分左右、间距一致、发送按钮自然落在最右。
      "[data-cuc-row] > [class$='_tools'],",
      "[data-cuc-row] > [class$='_trailing']",
      "{display:contents !important;}",
      "[data-cuc-row]",
      "{justify-content:space-evenly !important;gap:4px !important;}",
      // 组内的嵌套容器（modes / standardControls）展开，里面的按钮直接参与
      // 底栏的均分。
      "[data-cuc-row] [class$='_modes'],",
      "[data-cuc-row] [class$='_standardControls']",
      "{display:contents !important;}",
      // 宿主还给每个控件套了一层无 class 的 div（display:contents 的内层），
      // 这些包裹层宽度为 0，内容会溢出压住相邻控件。全部展开成 contents，
      // 让每个按钮直接成为底栏的 flex item。
      "[data-cuc-row] > [class$='_tools'] > div:has(> button),",
      "[data-cuc-row] > [class$='_tools'] > div > div:has(> button)",
      "{display:contents !important;}",
      // 权限按钮所在的 modes 容器按内容宽排，里面的按钮不会被压扁或溢出。
      "[data-cuc-row] [class$='_modes'] > *",
      "{flex:0 0 auto !important;}",
      // 统一间距靠底栏的 space-evenly，不用逐个按钮加 margin（逐个加会让
      // Safe 这类内部有裸文本的按钮把后一个按钮压住）。
      "[data-cuc-row] button",
      "{flex:0 0 auto !important;margin-left:0 !important;margin-right:0 !important;}",
    ].join('');


    const tagId = 'dsh-composer-uniform-compact/composer.css';
    if (typeof document !== 'undefined') {
      let tag = document.querySelector('style[data-plugin-css=' + JSON.stringify(tagId) + ']');
      if (tag === null) {
        tag = document.createElement('style');
        tag.dataset.plugin = 'dsh-composer-uniform-compact';
        tag.dataset.pluginCss = tagId;
        document.head.appendChild(tag);
      }
      if (tag.textContent !== css) tag.textContent = css;
    }

    // ── 分级标记维护 ────────────────────────────────────────────────────────
    // 底栏 row 的识别：它是唯一一个同时带有 _tools 与 _trailing 两个直接子元素的
    // _row 容器。不写死哈希前缀，宿主重新构建后依然能找到。
    function findRows() {
      return Array.from(document.querySelectorAll('div[class*="_row"]')).filter(function (el) {
        return el.querySelector(':scope > [class*="_tools"]') !== null
          && el.querySelector(':scope > [class*="_trailing"]') !== null;
      });
    }

    function applyLevel(row) {
      // 常驻标记：表示这就是底栏那一行（不管宽窄），布局规则挂在这个属性上。
      if (row.getAttribute('data-cuc-row') !== '1') row.setAttribute('data-cuc-row', '1');
      // 先把收缩标记摘掉再量，否则量到的是上一轮已经收缩后的宽度，
      // 缺口算出 <=0 就会把标记移除、下一轮又变宽，来回抖动最后停在未收缩。
      row.removeAttribute('data-cuc-level');
      const style = getComputedStyle(row);
      // 可用宽度取 row 自身宽度与卡片容器宽度的较小值：底栏有 max-width 上限，
      // 窗口变窄到某个点后 row 不再跟着变窄（avail 恒定），但卡片已经被父容器
      // 限制住，内容照样会被裁掉 —— 只看 row 就永远发现不了缺口。
      const card = row.closest('[class$="_card"]') || row.parentElement || row;
      const cardStyle = getComputedStyle(card);
      const cardAvailable = card.getBoundingClientRect().width
        - parseFloat(cardStyle.paddingLeft) - parseFloat(cardStyle.paddingRight);
      const rowAvailable = row.getBoundingClientRect().width
        - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const available = Math.min(rowAvailable, cardAvailable);
      // 判据用「需要宽度 vs 可用宽度」而不是绝对阈值：底栏有 max-width 上限，
      // 窗口变窄时 row 本身可能不变窄，真正决定要不要收缩的是内容总宽。
      // 缺口不大就只收次要控件，缺口大才连主要控件一起收。
      const children = Array.prototype.filter.call(row.children, function (child) {
        return child.getBoundingClientRect().width > 0;
      });
      const needed = children.reduce(function (sum, child) {
        return sum + child.getBoundingClientRect().width;
      }, 0) + Math.max(0, children.length - 1) * parseFloat(style.columnGap || '0');
      const deficit = needed - available;
      // 两档整体缩小：放不下就缩一号（level 1），缺口更大再缩一号（level 2）。
      // 文字始终保留，只是字号/内边距/图标变小。留 12px 余量避免抖动。
      if (deficit > 90) row.setAttribute('data-cuc-level', '2');
      else if (deficit > 12) row.setAttribute('data-cuc-level', '1');
    }

    let frame = 0;
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        findRows().forEach(applyLevel);
      });
    }

    function start() {
      if (typeof document === 'undefined') return;
      const observer = new ResizeObserver(schedule);
      findRows().forEach(function (row) { observer.observe(row); });
      window.addEventListener('resize', schedule);
      // 底栏可能在会话切换/新会话时重建，用 MutationObserver 补挂新出现的 row。
      const mutation = new MutationObserver(function () {
        findRows().forEach(function (row) {
          if (row.getAttribute('data-cuc-observed') !== '1') {
            row.setAttribute('data-cuc-observed', '1');
            observer.observe(row);
          }
        });
        schedule();
      });
      mutation.observe(document.body, { childList: true, subtree: true });
      schedule();
    }

    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
      } else {
        start();
      }
    }

    return {};
  },
});
