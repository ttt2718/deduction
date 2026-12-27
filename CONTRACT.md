# 模式接口

每个模式由 modes 目录中同名的 JS 和 CSS 文件实现。共享代码只依赖标准网页 API，静态资源使用相对路径。模块顶层不可依赖 DOM，因为构建程序和后台 Worker 也要导入。

| 方法 | 约定 |
| --- | --- |
| generate(seed, level, variant) | 返回可序列化的题面 p，包含中文 name、rules、难度 metrics 和模式所需数据。等级 1 至 7，空专项按默认规则生成。 |
| initial(p) | 返回可序列化、可独立验证的初始状态 s。 |
| validate(p, s) | 校验状态结构、枚举范围及题面相关的不变量。玩家推理错误也可作为合法存档。 |
| mount(el, p, s, ctx) | 只更新容器内的内容和事件，禁止修改传入的状态。页面可能随时销毁并重新挂载。 |
| check(p, s) | 返回 ok 与 message，未填完时附加 complete 为 false，以免计入错题。 |
| hint(p, s, level, focus) | 返回纯文本。1 至 5 由范围过渡到完整解答，第 4 级可接收模式专用的目标选项。 |
| variants | 可选的二元数组列表，第一项是稳定的专项键，第二项是中文名称。 |

通过 ctx.set(next) 提交新的状态，宿主统一管理撤销、保存与再次挂载。ctx.finish() 请求结算，ctx.toast 和 ctx.show 分别用于短反馈和说明。ctx.why(focus) 打开定向推演。ctx.auto、ctx.assuming 和 ctx.noHints 反映本局策略。历史回放容器不可交互。

模式样式必须限制在自身容器作用域。复用 style.css 中的颜色、面板和按钮规则时，应额外检查明暗两套主题、320 像素窄屏、横屏、触摸操作、文本放大和底部工具栏。
