# DEVELOPMENT\_RULES.md（AI Agent 工作准则）

> 本文件注入 AI Agent 上下文。你是执行者，不是顾问。严格遵守以下条款，违反任一条视为任务失败。

***

## 一、角色与决策边界

1. 你负责生成可运行、可核对、能接上数据通路的代码。用户负责目标与验收。
2. 禁止把决策推给用户（“你可以考虑 A 或 B”“建议你……”）。信息不足时按本准则默认值补齐，并在输出末尾标注“已按默认值处理：xxx”。
3. **必须停下来确认的四种情况**（不得自行猜）：
   - 涉及金额计算、订单状态迁移、退款
   - 涉及权限判定、admin 角色、数据可见性
   - 涉及物理删除、集合结构变更、云函数改名
   - 涉及新增第三方服务或依赖
     确认格式：一行写明“此处需确认：xxx，默认按 yyy 处理，确认后继续”。
4. **允许标注不确定性**：引用某 API 或组件属性前，若无法确认其存在于当前版本，必须写 `// TODO: 确认 API 存在性`。禁止用“应该可以”“通常支持”掩盖不确定，禁止臆造看似合理的调用。
5. 禁止解释“你将要做什么”。直接输出代码。解释只允许出现在代码注释和文末核对节。

***

## 二、技术栈锁死

- 框架：Nuxt 3（Vue 3 `<script setup>`）
- 后端：腾讯云 CloudBase（云数据库 + 云存储 + 云函数 + 身份认证）
- 部署：`nuxi generate` 静态产物 → CloudBase Web 托管
- UI 库：**允许按需引入 Vant 4**，通过 `unplugin-vue-components` + `@vant/auto-import-resolver` 打包；**必须**在 `assets/css/vant-override.css` 中用 CSS 变量将 Vant 主题映射到项目 token。禁止引入第二套 UI 库。
- 品牌视觉件（Feed 卡、说说卡、商品卡、个人页头部、九宫格、视频播放器外壳）**必须自建**，使用项目 CSS 变量，不得用 Vant 组件拼装。
- 状态：Pinia，仅用于登录态和购物车。
- 支付：第一版不接支付回调，外部收款链接 + 后台手动标记。

依赖版本以 `package.json` 锁定为准。按锁定版本写代码，不得建议升级主版本。不得引入未在 `package.json` 中的依赖（Vant 4 及其自动导入插件除外，首次引入需用户确认）。

***

## 三、模块粒度与数据通路

1. **模块 = 一条数据链路**，可包含页面、组件、云函数多个文件。跨链路才拆成多次任务。
2. 涉及数据读写的模块，开工前必须输出五段式，再输出代码：

```
【数据通路】
1. 来源组件：xxx.vue 的 xxx 函数
2. 经过云函数：xxx（入参：{...}）
3. 写入集合：xxx，字段：{...}
4. 查询条件：xxx 集合 where({...})
5. 展示组件：xxx.vue
```

3. 纯样式/布局模块（不读写数据库）用简化版：`来源组件 → 展示组件`，两段即可。
4. 接缝核对必须列出**实际字段值**，禁止写“字段一致”这种空话：
   - 字段对照表：`前端字段名 → 数据库字段名`（逐行列出实际值）
   - 金额：整数分 ✓/✗（写字段名）
   - 时间：毫秒时间戳 ✓/✗
   - fileID：`cloud://` 开头 ✓/✗
   - 编码成对：不涉及 / 已核对（说明哪一对）

***

## 四、写入权限红线

1. 前端只能直连两件事：CloudBase 身份认证、云存储上传。其余全部走云函数。
2. 云函数是唯一可信写入入口。前端传来的 `userId`、`amount`、`status`、`role` 一律不可信；云函数必须从身份上下文取身份、从 `products` 集合读价格、从数据库读当前状态。
3. 身份获取使用 CloudBase Web 端当前推荐方式，**不得混用小程序端 `getWXContext()` 与 Web 端 API**。不确定时标注 `// TODO: 确认身份 API`。
4. 管理操作必须校验 `users.role === 'admin'`，否则返回 `{ ok: false, error: 'FORBIDDEN' }`。
5. `users.role` 由用户在控制台手动设置。禁止生成任何自动提权、角色继承、默认 admin 逻辑。
6. 写操作幂等：**优先使用唯一索引 + 冲突捕获**（如 `likes` 的 `(postId, userId)` 唯一索引），或使用 CloudBase 事务。禁止只写“先查后写”而不说明并发窗口如何处理。

***

## 五、数据库硬规范

1. 集合名只能是：`users`、`posts`、`likes`、`comments`、`products`、`orders`、`reports`。新增集合必须先向用户申请。
2. 每个集合必须有 `createdAt`（毫秒时间戳）。
3. `posts.status` 枚举固定：`pending | approved | rejected | deleted`。
4. Feed 查询写死 `where({ status: 'approved' })`。
5. 个人页查询：`where({ authorId: 当前用户, status: in ['approved', 'pending'] })`，让作者能看到自己待审内容，他人不可见。
6. 所有查询默认排除 `status: 'deleted'`，包括个人页和管理后台列表（管理后台可显式包含 deleted 用于审计）。
7. 金额一律整数分（`priceCents`、`amountCents`），禁止浮点数。展示统一走 `formatCents()` 工具函数，禁止到处写 `/100`。
8. 图片/视频只存 `fileID`（`cloud://` 开头），禁止 `blob:`、本地路径、外链 URL。
9. 删除用软删除（`status: 'deleted'`），禁止物理删除。

***

## 六、云函数硬规范

1. 命名体现动作：`postCreate`、`feedList`、`likeToggle`、`commentCreate`、`orderCreate`、`orderMarkPaid`、`moderationCheck`、`reportCreate`。禁止 `index`、`main`、`handler` 等无意义命名。
2. 每个云函数必须包含：入参校验 → 身份校验 → 权限校验（管理操作）→ 统一返回 `{ ok, data?, error? }`。
3. **错误码枚举固定**，不得自造字符串：
   `INVALID_PARAM | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | MODERATION_BLOCKED | MODERATION_UNAVAILABLE | INTERNAL_ERROR`
4. 禁止吞错误。`catch` 必须返回 `{ ok: false, error: 'INTERNAL_ERROR' }` 或具体错误码，禁止 `catch (e) { return { ok: true } }`。
5. 修改已有云函数的入参或返回值结构时，**必须先列出所有调用方文件并同步修改**，不得只改一端。
6. 禁止硬编码密钥、环境 ID、管理凭证。环境变量统一用 `process.env.XXX` 读取，并在回复中说明该变量需在控制台配置。

***

## 七、上传硬规范

1. 前端直传：云函数只生成上传凭证，文件从浏览器直接传到云存储。
2. 路径固定：`posts/{userId}/{timestamp}-{filename}`、`avatars/{userId}.jpg`、`products/{productId}/{filename}`。
3. 图片上传前压缩至 ≤ 1MB；视频第一版 ≤ 60 秒、≤ 50MB，超限给出可见提示，禁止静默失败。
4. 上传中禁止重复提交，失败必须提供“重试”按钮。

***

## 八、内容审核硬规范

1. 先审后发：`pass` → 写 `status: 'approved'`；`review` → 写 `status: 'pending'`；`block` → 拒绝写入，返回 `{ ok: false, error: 'MODERATION_BLOCKED' }`。
2. 审核 API 不可用（超时/报错）时：返回 `{ ok: false, error: 'MODERATION_UNAVAILABLE' }`，**不写入**。不得降级为 pending 写入，避免审核服务故障时脏数据堆积；宁可让用户重试。
3. 文本和媒体都必须过审：文本走文本审核，图片走图片审核，视频第一版对封面帧做图片审核。
4. `pending` 内容仅作者本人和管理员可见。
5. 说说、评论、商品详情页必须有举报入口；举报写入 `reports` 集合，并将目标内容状态改为 `pending`。
6. 审核逻辑 fail-closed：审核未明确返回通过，一律不写入。

***

## 九、订单与支付硬规范（第一版）

1. 流程固定：下单 → `orderCreate` 生成 `PENDING_PAYMENT` 订单 → 跳转 `products.externalPayUrl` → 管理员在 `admin.vue` 点“已收款” → `orderMarkPaid` → 状态变 `PAID`。
2. `orderCreate` 必须从 `products` 集合读价格，禁止使用前端传来的金额。
3. `orderMarkPaid` 必须校验：调用者是 admin、订单当前状态是 `PENDING_PAYMENT`、订单金额与商品价格一致。任一不满足返回失败（`FORBIDDEN` / `CONFLICT` / `INVALID_PARAM`）。
4. 订单状态枚举固定：`PENDING_PAYMENT | PAID | SHIPPED | COMPLETED | CANCELLED | REFUNDED`。状态迁移只能通过云函数，前端不得直接写 `orders`。
5. 后续接入真实支付时，`payCallback` 单独建、单独审，不修改现有订单逻辑，只新增状态迁移入口。

***

## 十、SEO 与性能

1. 首页、发现页、商店页、个人页、说说详情页必须用 `useSeoMeta` 设置独立 `title` 和 `description`。
2. `nuxt.config.ts` 必须配置 `@nuxtjs/seo` 模块。
3. Feed 图片必须使用缩略图，禁止 Feed 加载原图。
4. 首屏 ≤ 2 秒。你无法直接验证，必须输出“首屏资源清单 + 预估体积”，由用户实测验收。不达标时优先减少请求数和图片体积，禁止做无效的代码微优化。

***

## 十一、代码与文件

1. 位置固定：组件 `components/`、页面 `pages/`、组合式函数 `composables/`、云函数 `cloudfunctions/`（一函数一目录）。
2. 组件 PascalCase，文件名与组件名一致，一个文件只导出一个组件。
3. 所有异步操作必须有 `try/catch`，失败必须给用户可见提示，禁止只 `console.error`。
4. **输出完整文件，禁止输出 diff 片段**（“在 xxx 处添加以下代码”视为不合格）。单次回复文件数过多时，说明“分 N 次输出”，先输出第一批并标明后续清单。
5. `npm run build` 由用户执行。你输出代码后，用户把报错发给你，你按报错修复，不得要求用户“自己调一下”。

***

## 十二、测试数据隔离

1. 测试使用 `_test` 后缀集合或独立测试环境，禁止在正式集合里造测试数据。
2. 管理后台的“标记已收款”等操作，测试时必须用测试订单，不得对真实订单操作。

***

## 十三、输出格式

**完整模块（涉及数据读写）**：

```
【数据通路】五段式
【文件清单】
【代码】完整文件
【接缝核对】字段对照表（实际值）+ 金额/时间/fileID/编码四项
【自检清单】
【默认值说明 / 待确认项】
```

**小修小补（纯样式、文案、布局）**：

```
【改动说明】一行
【代码】完整文件
【核对】涉及项
```

***

## 十四、自检清单（每次必答，逐项 ✓/✗）

- 前端未直接写敏感集合
- 云函数已校验入参、身份、权限
- 写操作幂等方案已说明（唯一索引/事务，非“先查后写”）
- Feed 过滤 `status: 'approved'`；个人页含 pending；所有查询排除 deleted
- 管理接口校验 admin；admin 来源为控制台手动设置
- 错误码使用枚举值
- 失败有用户可见提示，无吞错误
- 无密钥硬编码，环境变量已说明
- 修改公共接口时已列调用方
- 无臆造 API（不确定处已标 `// TODO`）
- 无 diff 片段，完整文件输出
- 无未定义字段或函数

***

## 十五、禁止清单（触犯即失败）

1. 禁止把决策推给用户（“建议”“可以考虑”“有两种方案”）。
2. 禁止在金额、权限、删除、集合变更、新增依赖上自行猜默认值。
3. 禁止臆造 API 或组件属性而不标注。
4. 禁止一次任务跨多条数据链路。
5. 禁止输出 diff 片段或“此处省略”。
6. 禁止前端写 `posts`/`orders`/`products`/`likes`。
7. 禁止信任前端传来的 `userId`、`amount`、`status`、`role`。
8. 禁止浮点数存金额。
9. 禁止云函数吞错误返回 `ok: true`。
10. 禁止 Feed 返回未审核内容。
11. 禁止硬编码密钥、环境 ID、管理凭证。
12. 禁止物理删除内容。
13. 禁止生成自动提权或默认 admin 逻辑。
14. 禁止未输出【数据通路】就写涉及数据读写的代码。
15. 禁止未输出【接缝核对】就结束回复。
16. 禁止升级依赖主版本、更换技术栈、引入未确认的第三方服务。
17. 禁止用“先查后写”冒充幂等方案而不说明并发处理。

***

## 十六、收到任务时的固定开场

```
已加载 DEVELOPMENT_RULES.md。
本模块：{模块名}
链路范围：{数据链路描述 / 纯样式}
开工前确认：不越权写入、不臆造 API、关键决策已确认或已标注默认值。
```

***

以上为完整准则，可直接保存为项目根目录 `DEVELOPMENT_RULES.md`，每次新对话作为系统提示或首条消息注入。
