# dsh-composer-uniform-compact

DeepSeek Harness 客户端插件：让输入框底栏在宽度不足时**所有控件一起收缩**，并且**保持单行**。

## 要解决的问题

输入框底栏（宿主 `InputBar` 的 `.row`）控件变多以后，空间不够时：

1. 只有**模型选择器**和**搜索引擎切换器**收缩成纯图标，其余控件（完全权限、套件、
   设计台、Safe、识图）纹丝不动——收窄后只有那两个变小。
2. 更糟时模型组被整组压到 0 宽直接消失，看不出当前用的是哪个模型。
3. 底栏还会换行成两排（宿主的 `.row` 默认 `flex-wrap: wrap`）。

## 原因（已用宿主源码和运行时 DOM 实测确认）

1. 宿主靠 `data-model-compact` 表达「放不下了」，由 `InputBar` 的
   `observeControlRow` 维护：它比较 `row.children` 的宽度和与可用宽度，只有
   「需要 > 可用」才加标记。实测两者**恰好相等时不加**（`need === avail`），
   所以那套「隐藏文字只留图标」的机制经常不触发。
2. `trailing` 组允许收缩到 0（`flex: 0 1 auto`），而 `tools` 组被锁死不收缩，
   于是一旦空间不够，牺牲的总是模型组。
3. `.row` 默认 `flex-wrap: wrap`，空间不够时 `trailing` 组会折到第二行。

## 做法

本插件自己按 row 的真实可用宽度分两级，给 row 打 `data-cuc-level`，让所有控件
按同一个阶梯依次让出空间：

| 级别 | 触发条件 | 收缩内容 |
|---|---|---|
| 1 级 | 可用宽度 ≤ 620px | 次要控件文字：识图 / Safe / 搜索引擎 |
| 2 级 | 可用宽度 ≤ 520px | 主要控件文字：完全权限 / 套件 / 设计台 |

同时给底栏 row 打常驻标记 `data-cuc-row`，让整行 `flex-wrap: nowrap` 保持单行，
`trailing` 用 `margin-left: auto` 靠右。

## 安装

```sh
tar.exe -czf dsh-composer-uniform-compact-1.0.0.tgz package
dsh plugin add ./dsh-composer-uniform-compact-1.0.0.tgz
```

安装后需要重启 DSH，宿主启动时才会应用 bundle 的 `cordis.patch.yml` 并把客户端
bundle 推给页面。

## 为什么是独立插件

改 `app.asar` 里的宿主 CSS、或改 `dsh-capability-hub-ac` 那类第三方插件的源码，
都会在 DSH 升级或对应插件升级后被覆盖。本插件是独立的一层：不碰宿主文件，不碰
其它插件，升级它们都不影响这里；代码完全在本地，随时可改可删。

## 选择器为什么用类名后缀

宿主是 CSS module，类名带哈希前缀（如 `_86kJGG_triggerLabel`），哈希会随宿主重新
构建变化。属性后缀（`[class$="_triggerLabel"]`）只依赖稳定的后缀，宿主升级后规则
依然生效。控件用自己的语义类名（`.vr-vision-toggle`、`.ddp-ctog`、`.dsh-sa-chip`）
定位，这些更稳定。

## 覆盖的控件

| 控件 | 归属 | 文字节点 |
|---|---|---|
| 完全权限 | 宿主 PermissionSelect | `[class$="_triggerLabel"]` |
| 套件 | capability-hub-ac | `.ch-composer-btn > span` |
| 模型 | 宿主 ModelSelect | `[class$="_triggerLabel"]` |
| 搜索引擎 | free-search | `[class$="-csLabel"]` |
| 识图 | vision-router | `.vr-vision-toggle > span` |
| 设计台 | design-studio | `.ddp-ctog > span:not(.dot)` |
| Safe | safe-anything | `.dsh-sa-chip > span:not(.dsh-sa-dot)` |

## 调整

阈值在 `lib/client.js` 顶部的 `LEVEL_1_MAX` / `LEVEL_2_MAX`。文字消失后 chip 的
左右内边距由本插件收成 6px，纯图标才不会偏在一侧。
