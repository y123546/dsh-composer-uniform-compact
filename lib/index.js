// dsh-composer-uniform-compact — Host 侧入口。
//
// 这个插件只有一个客户端样式模块：把输入框底栏的收缩行为统一。
// 宿主在底栏放不下时会给 .row 加 data-model-compact，客户端模块据此把其余
// 控件的文字标签一并隐藏，使所有控件同步收缩成纯图标。
// Host 侧不需要做任何事，只提供插件入口，让 Loader 能挂载客户端 bundle。

const name = 'composer-uniform-compact';

const inject = [];

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Record<string, unknown>} _config
 */
function apply(ctx, _config = {}) {
  // 纯客户端样式插件：Host 侧无副作用。
  void ctx;
  void _config;
}

export { apply, inject, name };
