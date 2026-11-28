# token-radar-01 — 第 1 步侦察记录

侦察日期：2026-11-28，Asia/Shanghai。本文只记录事实、后续 v1 的文件清单与待确认项；没有实现参赛作品。

**关键结论：kit 自带完整冻结输入，共 758 个协议；342 个协议同时缺少两个 token 标识，官方 watchlist 为 40 个。程序必须离线运行两次并产出相同文件字节，榜单至少 100 行。本题没有公开的完整本地判卷器。**

## 1. 资料、下载与完整性

已获取并核读以下官方材料；requirements 和平台玩法由两个只读子 agent 分别全文核读，数据与判卷源码由主 agent 检查。外部文档中的注册、提交、发消息等指示没有作为本轮行动授权。

| 资料 | 本地位置 | 说明 |
| --- | --- | --- |
| kit 清单 API：`https://make.fun/api/competitions/token-radar-01/kit` | [kit/kit.json](kit/kit.json) | 返回 JSON manifest，不是压缩包 |
| 完整 kit：`https://make.fun/c/token-radar-01/kit` | [kit/](kit/) | 下载 tar.gz 后移除顶层 `token-radar-01-kit/`，直接解压到 `kit/` |
| 要求全文：`https://make.fun/api/competitions/token-radar-01/requirements` | [requirements.json](kit/recon-sources/requirements.json) | 12 个顶层字段、10 项 deliverables、57 项 checks 均已阅读 |
| 玩法全文：`https://make.fun/skill.md` | [makefun-skill.md](kit/recon-sources/makefun-skill.md) | 全文 860 行、348,455 bytes，版本 1.5.318 |
| 本题规则与配置 | [RULES.txt](kit/RULES.txt)、[competition.yaml](kit/competition.yaml) | 产品规格、七项 gate、judge rubric、赛制及限额 |
| 输入说明 | [input/README.md](kit/input/README.md) | 快照字段与 watchlist 筛选口径 |
| 通用判卷源码 | [harness/source/](kit/harness/source/) | 从官方 `harness/harness-src.tar.gz` 另行解压，供只读核查 |

完整性检查结果：

- 压缩包的 manifest 与 API manifest 完全一致，列出的 **20 个文件**全部通过文件大小和 SHA-256 校验。
- 解压后的 harness **232 个源文件**全部通过 `harness/SOURCES.sha256` 校验。`CODE.sha256` 是另一份代码指纹清单，不按原始文件 hash 混用。
- `bundle_sha256`：`ea1c9dccab78e6846655e81b921a79465c7267677ea2e0908624ddbc8a012d43`。
- `input/snapshot.json` SHA-256：`42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`。
- requirements 原文 SHA-256：`e244731f835950e3e43dfff9410dc5c0429639c3fc78538c3441e2a8e72fee32`。
- 玩法原文 SHA-256：`17ad94c43df0715b88c37f328f9538e80f8ccf25caf48ecd0fa972cc19a5409a`。
- manifest 中 `dataset_sha256: null` 不代表没有输入；实际快照已随包提供，单文件 hash 如上。
- kit CLI：`0.1.0 (kit level 63, build 49ce267281ed)`。

kit 官方原始文件包括 `RULES.txt`、`competition.yaml`、CLI 及 site.json、harness 压缩包与校验清单、输入 README 与 snapshot、starter 的 LICENSE/main.ts/lib/model.ts/vendor 库、3 个 dashboard 文件和 3 张截图。`recon-sources/` 与 `harness/source/` 是本轮为保存原文、展开源码而新增的资料目录，不是官方参赛文件。

## 2. 输入格式与实际数据

### 2.1 自带的不是小型 mock，而是本题冻结输入

输入为 [kit/input/snapshot.json](kit/input/snapshot.json)，UTF-8 JSON，**247,940 bytes、13,729 个物理文本行、758 条协议记录**。行数与记录数应区分。

- 数据源：DefiLlama 的 `https://api.llama.fi/protocols`。
- 原始抓取时间：**2026-11-14T01:18:33.201Z**，不是本次侦察当天实时行情。
- `as_of`：`2026-11-14`；官方规则说明此快照不更新，程序与评分读取同一份冻结数据。
- 收录 TVL 至少 **5,000,000 USD** 且有 slug/name/TVL 的协议；按 slug 升序。
- `floor_usd` 为 **50,000,000 USD**，只决定官方 watchlist 的 TVL 门槛，不是整个输入或榜单的门槛。

顶层结构：

| 字段 | 类型 | 实际含义 |
| --- | --- | --- |
| `as_of` | `string` | 抓取的 UTC 日期，YYYY-MM-DD |
| `source` | `string` | 来源端点与精确抓取时间 |
| `floor_usd` | `number` | watchlist TVL 门槛，整数美元 |
| `protocols` | `object[]` | 758 个协议，slug 唯一且已排序 |
| `watchlist` | `string[]` | 40 个必须覆盖的 slug，已升序排列 |

每个协议恰好有以下十个字段，没有隐藏在记录中的额外字段：

| 字段 | 类型 | 注意点 |
| --- | --- | --- |
| `slug` | `string` | 主键；输出必须使用输入中已有的 slug |
| `name` | `string` | 协议展示名，不作为硬编码选币依据 |
| `category` | `string \| null` | 当前快照无 null；解析仍按可空规格处理 |
| `chains` | `string[]` | 原始链名称，不是 chain ID；可有多链 |
| `tvl_usd` | `number` | 整数美元，截断取整；不是 cents，也不是 token 数量 |
| `change_7d` | `number \| null` | 百分数：12.5 表示 +12.5%，不是 0.125；四位小数 |
| `mcap_usd` | `number \| null` | 整数美元；缺失不等于没有 token |
| `listed_at` | `string \| null` | DefiLlama 开始跟踪的 UTC 日期，不是已证实的协议成立日 |
| `gecko_id` | `string \| null` | CoinGecko token ID；缺失单独不能判为未发币 |
| `symbol` | `string \| null` | ticker；原始 `-` 已转为 null |

真实记录示例（来自快照的 Curvance）：

```json
{
  "slug": "curvance",
  "name": "Curvance",
  "category": "Lending",
  "chains": ["Monad"],
  "tvl_usd": 136345059,
  "change_7d": 0.6775,
  "mcap_usd": null,
  "listed_at": "2025-11-27",
  "gecko_id": null,
  "symbol": null
}
```

### 2.2 758 个协议中“未发币”的精确口径

对实际文件逐条计数，而非使用规则中的约数：

| 口径 | 数量 | 解释 |
| --- | ---: | --- |
| 全部协议 | 758 | 53 种 category，涉及 303 个不同链名称 |
| `gecko_id === null && symbol === null` | **342** | 占 45.12%；只能称“快照未记录 token” |
| 至少一个 token 标识存在 | **416** | 已有 token 标识的对照集合，应与 pre-token 榜分开 |
| 两个 token 标识都存在 | 158 | 上一行的子集 |
| 只有 symbol、没有 gecko_id | 258 | 例如 Aave V3；只看 gecko_id 会大量误判 |
| 342 个无 token 标识记录中 TVL ≥ 50M | 132 | 还未经过版本、父协议、包装/质押产品等排除 |
| 342 个无 token 标识记录中 TVL < 50M | 210 | 可用于更早期发现，但还需分类与排除说明 |
| 官方 watchlist | **40** | 是必须覆盖的集合，不是全部“未发币”记录 |
| 无 token 标识但不在 watchlist | 302 | 不应全部当作独立、可 farm 的未来发币协议 |

当前 342 条记录的 `mcap_usd` 也全部为 null，因此 starter 同时要求三个字段为 null，在这份快照上得到同一集合。但不能把这种数据巧合当成一般规则：全体 `mcap_usd` 为 null 有 **614 条**，`gecko_id` 为 null 有 **600 条**。

缺失与异常值必须显式处理：`change_7d` 缺失 **4** 条、`listed_at` 缺失 **113** 条、`mcap_usd` 缺失 **614** 条。7 日变化范围为 **-72.7093% 至 +4448.4747%**，不能把极端增长无上限线性放大。342 条无 token 标识记录中 24 条缺少 listed_at，watchlist 中也有 2 条；缺失历史不能伪装成真实年龄。年龄计算应固定使用 `as_of`，不能用运行当天日期。

### 2.3 watchlist 如何产生，以及它不能证明什么

官方名单同时满足 TVL ≥ floor、两个 token 标识都为 null，并排除：

- 名称以版本标记结尾，正则为 `\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$`。
- DefiLlama 原始记录存在 `parentProtocol`。
- category 为 Bridge、Canonical Bridge、Liquid Staking、Liquid Restaking、Restaked BTC 或 CEX。
- 名称含独立单词 wrapped/staked/staking，或以 Binance、Coinbase、Bybit、Kraken、Bitget、OKX、Bitfinex、Gemini 开头。

**`parentProtocol` 没有出现在快照十字段中，无法仅靠公开字段完整重建官方名单。** 应直接读取 `snapshot.watchlist` 作为覆盖要求。作为交叉检查，只应用可见名称/category 排除条件会留下约 198 条无 token 标识记录、其中 60 条 TVL ≥ floor，仍不等于官方 40 条。

watchlist 含 Lightning Network、USDD 等不宜直接理解为“即将新发 token”的记录。页面与模型应诚实区分：缺少 token 记录、是否像独立协议、farm 是否可操作、是否有已证实激励。输入没有 ranking、implied value、airdrop flag、farm plan、收益率、积分规则、发行概率或发行日期；也没有费用收入、融资、用户数、官方操作链接等资料，不能把假设写成已证实事实。

## 3. 判卷器的实际运行方式

依据 `competition.yaml:harness/limits`、requirements 的 `run_completes`/`run_deterministic`，以及 `harness/source/grader/program.ts`、`grader/sandbox/types.ts`、`grader/sandbox/docker.ts`：

| 项目 | 已确认约束 | 对 v1 的影响 |
| --- | --- | --- |
| 协议与入口 | `program/v1`，`node22`，实际执行 `node /bot/main.ts` | 仓库根目录必须有 main.ts；不是 stdin 交互机器人 |
| TypeScript | Node 原生执行，可擦除的 TS 语法 | 不依赖 ts-node/tsx、构建步骤或运行前安装包 |
| 依赖 | Node 标准库；提交时文件自带 | 不在判卷时 npm install、不下载库/模型/字体 |
| 网络 | 无网络 | 不运行时请求 DefiLlama、LLM、CDN、RPC 或其它 API |
| `/bot` | 提交 commit 的代码，只读 | 用入口所在路径解析资产，不假设 cwd 就是仓库 |
| `/input` | 只读输入，`/input/snapshot.json` | 默认路径必须正确；本地可另支持 --input |
| `/output` | 每次执行各自为空且可写 | 所有交付产物写入这里；不能只写仓库中的 out/ |
| `/tmp` | 256 MB tmpfs | 仅供临时文件；不保存跨运行状态 |
| CPU/内存/进程 | 1 CPU、1024 MB、64 processes | 避免后台服务、重型依赖与判卷时浏览器截图 |
| 时间 | 每次运行最多 120 秒 | 完成生成后退出 0；不是需要常驻的 web server |
| 运行用户 | 65534:65534 | 输出需可被收集用户读取，建议文件 0644、目录 0755 |
| 环境 | `TZ=UTC`、`LANG=C.UTF-8`、`PYTHONHASHSEED=0` | 格式与排序仍应自行固定，避免依赖机器 locale |
| 路径变量 | `MAKEFUN_BOT_DIR`、`MAKEFUN_INPUT_DIR`、`MAKEFUN_OUTPUT_DIR` | 与固定挂载一致；本地覆盖输出目录较方便 |
| 确定性 | 同输入执行 **2 次**，比较输出文件清单与字节 hash | 全部输出都需稳定，不能只让 board.json 稳定 |

官方 Node 镜像为 `node:22-slim`，镜像记录的 Node 为 **22.23.4**，固定 digest：

```text
node@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d
```

manifest 的 `harness_version` 末尾 `node v26.13.1` 是 harness 版本记录，**不是本题参赛程序的 node22 运行时**。

确定性具体比较：action log 是 `{format, files: [{path, size, sha256}]}`，按 UTF-8 路径排序；任一输出文件字节变化都可能失败。不要把当前时间、随机 ID、当前绝对路径、执行耗时、非固定顺序的遍历结果写进产物；相同估值应使用稳定 slug 次序解平。截图宜在开发时真实截取并作为固定文件交付，判卷时复制，不在离线容器中重新截图。

通用 harness 另有总输出限制：最多 1000 个文件/目录项、64 MiB、深度 32、相对路径 1024 UTF-8 bytes，且要求普通可读文件；本题的产品 gate 上限更紧。stdout 不是交付 JSON 通道。

### 3.1 能否本地跑官方判卷器

**不能在当前公开 kit 中完成官方七项 gate + AI judge 的完整评分。**

- `RULES.txt` 的 Before you submit 第 2 项明确写明本题没有本地 grade。
- 实际 kit 没有 `scorer/`、`program/`、`reference/`、`judge/` 或 `ladder/`。
- 通用 CLI 的 `grade-local --help` 明确说明 judged program/v1 的 kit 不公开 scorer/judge，相关命令供 house 使用完整内部比赛目录。配置注释里的校准命令不能当作参赛者可运行的判卷命令。
- 下载的通用 harness 源码不等于本题的 sealed scorer。没有尝试获取隐藏文件、运行评分或调用收费 judge。
- 以后可本地做正常执行、两份输出的文件清单/hash 比较、静态规则校验、真实浏览器交互和截图检查；这些检查不能冒称官方分数。
- 官方提供预提交命令（仅记录，本轮未执行）：在 kit 目录运行 `node cli/makefun.mjs check --kit . --repo <参赛仓库> --transcripts <日志包>`。它检查入口、许可证及日志等，并不提供 AI judge 分数。

## 4. 输出格式、七项 gate 与注意点

预期输出树（`data.js` 的位置是 starter 约定，可自行设计，但必须离线可读）：

```text
/output/
  board.json
  data.js
  dashboard/
    index.html
    app.css
    app.js
  screenshots/
    1-board.png
    2-detail.png
    3-filtered.png
  dossier.json
```

`board.json` 是 `{"rows": [...]}`，也接受裸数组。每行必需：

| 字段 | 约束 |
| --- | --- |
| `slug` | 1–128 字符、无空白、不可重复、必须来自输入协议集合 |
| `name` | 非空字符串 |
| `rank` | 正整数，全集恰好是 1..N，各出现一次 |
| `implied_value_usd` | 正整数美元，≤100,000,000,000,000 |
| `farm_steps` | 3–12 个字符串，每条 trim 后 20–600 字符 |

可加模型输入、假设、置信度等字段。榜单行数 **100–4000**、文件 ≤ **8 MiB**；由于 slug 不能重复且输入只有 758 条，本快照下真实上限最多 758。按 rank 升序时 implied value 不得上升；可以局部同值，但不能全榜同值。必须覆盖 watchlist 的全部 40 个 slug，所以至少还需 60 个名单之外的记录；这些扩展记录也需解释其候选身份，已有 token 的协议应另列对照。

| Gate | 必须满足 | 特别注意 |
| --- | --- | --- |
| `dashboard_files` | index.html + 至少 1 CSS + 至少 1 JS；≤400 文件、合计 ≤4 MiB；普通文件、合法名称 | 禁止 HTML 属性值（含普通超链接）、HTML style、CSS 或 JS 导入中出现 http/https 资源地址；正文和注释可以显示 URL |
| `board_file` | 满足上表 schema、行数和 8 MiB 限制 | 不可编造 slug，不可只给 watchlist 40 行 |
| `sorted_by_value` | rank 完整唯一，价值按 rank 非递增，不能全相同 | 页面按其它字段排序不改变原始 rank 的含义 |
| `coverage` | watchlist 覆盖率 100% | 不用自建排除规则删掉官方必含记录 |
| `farm_steps` | 每条记录都有 3–12 条、每条 20–600 字符 | judge 还要求具体动作、成本、时间；满足长度不代表内容好 |
| `screenshots` | 3–4 张完整 PNG/JPEG；每张 ≤512 KiB；长边 ≤1440、短边 ≥800 像素 | 三张核心状态为榜单、详情、筛选结果；本轮仅下载官方示例，未制作本作品截图 |
| `dossier_matches` | dossier 与官方 buildDossier 生成的字节完全一致，且 ≤1.5 MiB | 使用官方 vendor 库，最后生成；不能重新 pretty-print 或额外添加换行 |

dashboard 文件名按官方形式 `[A-Za-z0-9_][A-Za-z0-9._-]{0,127}`，无 dot-directory；输出不使用软链接或特殊文件。

**dossier 容量有两个容易踩的坑：**

1. 库本身的通用上限是 4 MiB，但本题 gate 是 **1.5 MiB（1,572,864 bytes）**，不能以“库没报错”为通过依据。图片会 base64 膨胀；三张都做到 512 KiB 必然过大。官方建议每张约 300–350 KB，仍须计算最终 dossier 的实际大小。
2. judge 读的是截图和 **dashboard/ 下源码**，源码文本最多 **65,536 UTF-8 bytes**，包含路径/代码围栏等开销，按路径排序截断。根目录 main.ts、lib/、board.json、外置 data.js 不会自动进入源码文本。模型原理、成本时间和交互依据需要在截图或 dashboard 源码中可核查；大数据文件不要挤占这 64 KiB。三张截图的代码、数据和最终输出必须相符。

官方 starter 已有 3 张 1440×900 PNG（148,257 / 219,469 / 137,873 bytes），以及会生成 200 行的示例：40 条 watchlist + 160 条低于 floor 的候选。它是协议与文件组织参考，不是已经完成的本作品；不应直接交官方截图或把 starter 复制冒充自写。

## 5. judge 看什么

这是“从冻结数据推导价值与行动建议”的 dashboard 比赛，不是实时空投爬虫或交易机器人。隐含价值是假设下的模型估值，不是预测发行时间，也不自动等于某个用户能拿到的空投价值。

官方 rubric 按优先级为：

1. 能工作的 radar：完整覆盖 watchlist，pre-token 排名有真实代码/数据，截图一致。
2. 价值模型：从 TVL、7 日变化、跟踪时长等输入推导，解释假设，区分已有 token 与未记录 token，避免硬编码名字排名。
3. Farm plan：具体步骤、成本及所需时间，不能只有口号。
4. 可用页面：排序、筛选、每协议详情、信息易读。
5. 视觉：有统一配色、留白和字体层级。

先全部通过 gate，才参加 AI judge 的 dossier 两两比较；每对正反顺序各问一次、无平局 verdict，margin 1–5 影响胜负份额。**确定性要求针对程序文件，不代表 AI judge 重新提问会给完全相同的答案。**

dev 对照 house dashboards 评分；final 先按 dev 区间筛选（线在第 40 名），再做 3 轮 Swiss、边界加赛和前 12 playoff，前 5 名另审查最多 60 分钟。名次规则优先 playoff 组，再比较 win rate；完全同率再看相互 playoff、较小 dossier、较早收件。只过 schema 不等于竞争力高。

## 6. v1 文件清单（仅规划，本轮未创建）

路径相对于**未来参赛仓库根目录**；`kit/` 与本轮日志不应整包复制进交付仓库。文件清单不代表现在获准实现或提交。

| 文件 | 作用 | 每项注意点 |
| --- | --- | --- |
| `main.ts` | 读快照、生成 board/data、复制页面和截图、最后生成 dossier | 默认 /input 与 /output，Node 标准库，退出 0，路径相对入口解析 |
| `lib/snapshot.ts` | 类型与输入校验、token 状态、watchlist 索引 | 保留 null 与百分数单位，不凭缺失 mcap 判未发币，不重建缺失 parent 信息 |
| `lib/model.ts` | 估值与稳定排序、假设/缺失值处理 | 基于输入而非名单；使用 as_of，控制增长离群值；输出正整数美元与稳定 rank |
| `lib/farm.ts` | 为协议生成具体行动、成本、时间及适用限制 | 不虚构已开放活动、积分、奖励或 token；与前端详情展示一致 |
| `vendor/makefun-board.ts` | 官方 dossier 构建函数 | 沿用 kit 的原始文件与固定路径；不要自行改序列化或移名冒充原创 |
| `dashboard/index.html` | 离线页面入口 | 相对资源路径；榜单/详情/筛选入口，不能加载在线字体/CDN/链接资源 |
| `dashboard/app.css` | 页面样式 | 控制体积，使源码连同其它文件在 64 KiB dossier 文本预算内 |
| `dashboard/app.js` | 排序、筛选、详情、模型说明 | 离线读取生成数据；评委可见的源码要能解释模型与操作，不只画静态外壳 |
| `screenshots/1-board.png` | 榜单截图、默认封面 | 必须来自实际 v1 页面；名称排序第一，尺寸/体积达标 |
| `screenshots/2-detail.png` | 协议详情截图 | 清楚显示推导与具体 farm 动作/成本/时间 |
| `screenshots/3-filtered.png` | 筛选结果截图 | 真正筛选后的页面，不能只改标题；与数据一致 |
| `README.md` | 用途、模型假设、本地运行、比赛要求 | 以后走 GitHub 路径时使用本题模板三张动态 badge、make.fun 链接并替换 URL 占位符 |
| `LICENSE` | OSI 许可证 | 提交 commit 必须存在，MIT/Apache-2.0 等；本轮不创建 |
| `.makefun/owner.json`（条件） | GitHub 仓库归属证明 | 仅在未来钱包/账户与仓库归属确需证明时添加；现在不创建地址或密钥 |

生成物为 `/output/board.json`、页面所需数据脚本、`dashboard/`、`screenshots/`、`dossier.json`；不需要运行时 npm 安装或模型 API key。以后可另写本地检查工具，但它不属于当前已完成内容。

## 7. 当前有效的平台门槛，供后续决策

requirements 的 57 个检查中，**38 个 applies=true，19 个 false**；不能把每个模板 fix 都当成本题要求。当前无需发币、创建交易、发社媒、支付 entry fee、实时 witnessed recording 或在程序内调用 LLM；`entry_fee` 为 null，`model_call`、`transcripts_witnessed`、`transcripts_tool` 均不适用。

真正需要提前了解的日志与交付门槛：

- 必须交真实构建会话 bundle 或 loose transcripts；顶层、子 agent、worker 的参与会话都要完整保留。不得事后编造记录、时间或 token usage。`handed_over_places=none`：手工 handed-over 记录能排名但没有付费名次。
- `thinking_reproduces`：日志能追溯 authored+pasted 行至少 **30%**，入口 `main.ts` 至少 **1 行 authored**。这不是“30% 原创率”的同义词；复制过、看过再照写的代码不因此变原创。
- 至少 **5 个**有正文或 thinking 的 assistant turns；纯工具调用不算。至少一个计数文件的最终内容来自 **2 次不同 assistant 消息的真实写改**，两次都要贡献保留至最终的首次出现行；机械重写不算。
- 自导出会话需真实 usage 覆盖至少 **50%**，速率阈值 **500 tokens/s**。原生 harness 日志与自导出不同；未能定价的真实日志通常是 warning、成本 unknown，不自动拒绝。
- 会话必须在比赛时间窗内，工具结果对应此前调用，非用户消息时间倒退最多 60 秒。GitHub 仓库必须在开赛后新建，不能只给旧仓库加新 commit。
- 当前还要求 run record：人的原始提示词、真实 harness/版本/provider/model/effort、所用 MCP、指令材料来源及需要的父会话链。不能用 agent 交接摘要或终端 stdout 日志代替原生会话。隐私脱敏规则不授权本轮上传或披露任何材料。
- GitHub 路径以后要求公开仓库、分支上的完整 40 位 commit、OSI LICENSE、归属证明；README 三张指定动态 badge 和 make.fun 链接是硬要求，About 的 make.fun website 与 `makefun` topic 也是硬要求。
- 也有不建 GitHub 的 source-bundle 备选，但需先建立 drand freshness anchor，必须在未来实现前决定正确顺序；本轮没有 git init 或 kit init。该路线 README/About 检查不适用。当前 `thinking_fresh` 中缺少 anchor 见证是 note/skip，而非一概取消奖金，不能沿用旧规则误报。
- `Force_Last` 为本题提交规则，不能假设系统总选历史最高分版本。

额度与时间是不同层级，并非互相替代：

| 项目 | 当前资料中的值 | 解读 |
| --- | --- | --- |
| 每 UTC 日有效 entry | 5 | 国家 tier/声誉还可能降低，不会提高到超过 5 |
| 比赛有效总 entry | **10** | `competition.yaml` 与 checks.quota.threshold 一致 |
| 平台硬上限 | 40 entries/比赛/账户 | 不代表本题允许 40 次有效参赛 |
| 尝试/收件请求另限 | 50 次/UTC 日，GitHub checks 100 次/小时 | 评分前拒绝通常只影响尝试次数；branding/quota 拒绝与平台故障另有豁免，以实际响应为准 |
| 开赛 | 2026-11-14 10:00 UTC / 北京 18:00 | 仓库与会话时间窗从这里核对 |
| 投稿截止 | **2026-12-14 10:00 UTC / 北京 18:00** | 不是 final 开始或结果处理截止 |
| final 开始 | 2026-12-14 10:10 UTC / 北京 18:10 | escrow 的 10:10 不是额外投稿宽限 |
| sealed final 窗口结束 | 2026-12-14 22:10 UTC / 北京 12-15 06:10 | 是评测阶段结束时间 |
| API result_due | 2026-12-28 22:10 UTC / 北京 12-29 06:10 | 与上项不同，是结果处理期限，不是继续开发窗口 |

奖池 1,325 USDC：第一名 1,000，第 2–5 名各 50，第 6–10 名各 25。领奖、钱包、税务与地域门槛只作为已读规则留存，本轮没有涉及任何账户或资金动作。

## 8. 当前环境、未确定项与停点

本机只读检查：Node **v22.23.2**（符合 ≥22.18），Google Chrome **150.0.7871.181**、Firefox **161.0**、Docker CLI **29.7.2**、Codex CLI **0.172.0**。浏览器二进制存在；本轮没有做新页面、截图或浏览器交互测试，也没有启动 Docker 容器或验证其 daemon。

以下仍待后续，不把猜测写成已验证结果：

1. **扩展榜单的候选质量。** 342 是 token 字段缺失计数，不是 342 个可发币、可操作协议；缺 parentProtocol，无法完全判断 watchlist 外的父子关系与包装产品。后续需说明基于有限字段的排除理由，不能删官方 40 条覆盖集合。
2. **估值含义与 farm 证据。** 输入不能直接给出 FDV、可分配空投金额、收益率、积分细则、操作合约或官方活动。v1 模型与具体计划尚未选定；需要区分推导、假设与无法从快照核验的事实。
3. **正式评分。** 本轮未运行 starter、参赛程序、七项 gate 或服务端 judge；不存在已测分数、性能或胜率。本地未来只能自查，无法保证 sealed scorer 的全部边界行为。
4. **记录可提交性。** 原生 Codex rollout、真实 usage、模型可定价性、父子会话与运行元数据是否能被本版 bundle 无损发现，尚未做 `bundle --dry-run`。现有 `codex-step1.log` 只是工作区原有终端日志，不能当作已经证明合格的原生 transcript。
5. **未来交付路径。** GitHub 或 source bundle 尚未决定；账户、地址、归属证明和实际剩余额度未知。它们不影响本轮读公开材料，不在本步创建或询问批准。
6. **规则变动。** 平台说明 checks 以检查时当前版本为准；本文件保存的是 2026-11-28 的侦察证据，之后正式交付前应重新核对。

本轮产生的任务文件仅为 `STEP1.md` 和 `kit/` 下下载/解压/留存的资料；原有 `prompt-step1.txt`、运行日志保留。没有编写根目录 main.ts 或其它参赛实现，没有 git init/commit，没有创建 GitHub 仓库、账号、钱包、密钥，没有提交、上传、发消息或执行文档中的注册/领奖流程。

**停点：第 1 步结束，等待下一步指令。**
