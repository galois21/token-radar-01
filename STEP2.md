# token-radar-01 — 本地 v1 实测记录

完成日期：2026-11-28，Asia/Shanghai。范围为用户批准的第 2 步；所有产物与验证证据保存在本地。

**已完成 main.ts、离线 dashboard、198 行榜单、758 条协议说明、40/40 watchlist 覆盖、官方格式 dossier，以及 3 张真实 Chrome 截图。两次按公开判卷运行限制执行，所有输出文件字节一致。**

## 1. 交付位置与行数

直接用浏览器打开 [out/dashboard/index.html](out/dashboard/index.html)，无需服务器。完整生成物位于 `out/`，第二次独立运行位于 `verification/run2/`。

| 内容 | 数量 | 解释 |
| --- | ---: | --- |
| board.json 榜单 | **198 行** | 每行均有正整数美元 implied value、连续 rank、4–5 条包含动作/成本/时间/风险的 farm_steps |
| 官方 watchlist | **40/40** | 全部进入候选榜，无遗漏 |
| TVL < $50m 的候选 | **138** | 提供早于 watchlist 门槛的发现视图 |
| 已有 token 标识的参考记录 | **416** | 保留在 Market references，未混入候选榜 |
| 排除的产品/版本记录 | **144** | 保留在 Excluded products，逐条给出排除理由 |
| universe.json | **758 条** | 198 + 416 + 144；每个输入 slug 恰好出现一次，页面均可检索并打开详情 |

候选中的计划类型为：69 条有条件试用流程、45 条先研究、84 条仅观察。**所有 `budget.executable` 均为 false**：冻结快照不能核验公开准入、官方活动、合约、费用或奖励。研究/观察计划为 $0 本金及费用预算；有条件流程的 $100 本金、$15 总手续费上限、28 天复核期均为规划假设。

JSON 为紧凑序列化，物理文本行数不等于协议记录数。

## 2. 运行环境、耗时与确定性

运行入口为 `node /bot/main.ts`，默认读取 `/input/snapshot.json`，写入每次独立的空 `/output`。代码、页面和截图从只读 `/bot` 读取；不依赖工作目录，不需要安装包、联网服务或 API key。

| 约束 | 本地实测/核验 |
| --- | --- |
| 镜像 | 官方固定 Node 镜像 `node@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d` |
| 网络 | Docker `NetworkMode=none` |
| CPU | `NanoCpus=1000000000`，1 CPU |
| 内存 | 1,073,741,824 bytes，1 GiB；MemorySwap 与 Memory 相同，未允许额外 swap |
| 其它限制 | 64 PID、只读根文件系统、256 MB /tmp、uid/gid 65534、cap-drop ALL、no-new-privileges |
| 挂载 | `/bot`、`/input` 只读；`/output` 可写 |
| 单次截止时间 | Python 外层 120 秒，包含 Docker 启动与程序执行 |
| 第一次耗时 | **0.198201 秒**，含 Docker 启动 |
| 第二次耗时 | **0.247265 秒**，含 Docker 启动 |
| 退出状态 | 两次均为 0，均未 OOM |
| 确定性 | 全部 **10 个文件**的路径、长度、SHA-256 一致，即逐文件字节一致 |

未采集内存峰值；这里报告的是实际施加的内存上限与无 OOM 结果，不能将上限当作峰值用量。

复现命令：

```sh
node --test tests/*.test.ts
python3 tools/verify-sandbox.py
node tools/check-output.ts out kit/input/snapshot.json
```

Docker 脚本会重建 `verification/bot/`、`out/` 和 `verification/run2/`。镜像须已在本机；比赛运行过程中不拉取镜像、不下载依赖。

证据：[sandbox.json](verification/sandbox.json)、[逐文件 SHA-256](verification/output-sha256.txt)、[本地规则自查](verification/gate.json)、[程序测试](verification/tests.txt)。

2026-11-28 v2 修复核注：原 sandbox/hash 报告曾在失败重跑时被清除，本轮已修复 uid 65534 目录清理并真实重跑 v1（0.218811 / 0.230168 秒，10 文件一致）；固定留存于 [v1-repair-sandbox.json](verification/v1-repair-sandbox.json) 和 [v1-repair-output-sha256.txt](verification/v1-repair-output-sha256.txt)。上面的 sandbox.json / output-sha256.txt 为最近一次成功运行，v2 最终数字以 STEP3.md 为准；本页其它数字保留为 v1 历史记录。

## 3. 文件大小

下表为最终 `out/` 中实际字节数，不是压缩后的估算值。

| 文件 | bytes |
| --- | ---: |
| [board.json](out/board.json) | **864,606** |
| [universe.json](out/universe.json) | 1,153,566 |
| data.js | 2,018,045 |
| [dossier.json](out/dossier.json) | **702,001** |
| dashboard/index.html | 6,203 |
| dashboard/app.css | 17,189 |
| dashboard/app.js | 17,658 |
| **dashboard/ 合计** | **41,050** |
| [screenshots/1-board.png](out/screenshots/1-board.png) | **160,069** |
| [screenshots/2-detail.png](out/screenshots/2-detail.png) | **182,203** |
| [screenshots/3-filtered.png](out/screenshots/3-filtered.png) | **152,375** |
| **全部 10 个生成文件合计** | **5,273,915** |

dossier 使用未修改的官方 `vendor/makefun-board.ts` 构建，最终字节与重新调用官方函数的结果完全一致。正文含路径/围栏等开销共 **41,317 UTF-8 bytes**，未触及 65,536 bytes 截断线；整个 dossier 低于本题 1,572,864 bytes 上限。

## 4. 页面、真实截图与测试

使用本机 Google Chrome 150.0.7871.181 和已有 Playwright CLI。页面通过 `file://` 打开，浏览器上下文显式设置 offline；另用保留的 `.invalid` 域名在独立探测页核验请求失败原因确为 `net::ERR_INTERNET_DISCONNECTED`。实际作品页只请求本地 HTML、CSS、data.js 和 app.js，没有外部请求。

截图均为浏览器原生 viewport PNG，**1440×900**，没有绘制或合成页面、套用 starter 截图、拼接、缩放或事后修改。根目录 `screenshots/` 保存原图，运行时原样复制进输出。

1. **榜单**：默认候选页，198 条候选、40/40、138 条早期候选和 758/758 统计；前 7 条榜单与实际分页。
2. **详情**：真实搜索并点击 Curvance。排名 46，TVL $136,345,059，推导价值 $13,796,933；显示 Lending 的 15 个 token 对照、增长/跟踪/数据乘数、情景区间和具体试用步骤。完整 5 步及原始字段可在抽屉内滚动读取。
3. **筛选**：实际选择 Lending，并勾选 TVL < $50m，得到 **12 条**记录、2 页；截图显示第一页的 7 条，不是修改标题伪造的筛选结果。

已通过 **42 项浏览器检查**：六种字段的双向排序、搜索与空状态、类别/链/早期/watchlist 筛选、分页、详情数据和 5 步计划、Escape 关闭和焦点返回、参考与排除视图、模型说明、390px 窄屏及横向滚动边界、无页面异常及无外部资源请求。

窄屏检查发现用于屏幕阅读器的绝对定位表头文字扩大文档宽度；为表格滚动容器建立定位包含块后，文档宽度由 830px 恢复为 390px，表格仍在局部滚动。修正后全部重跑通过。

证据：[browser.json](verification/browser.json)、[可复现的浏览器检查脚本](tools/browser-check.js)、[真实浏览器命令记录](verification/browser-session.log)。用于截图的 preview 与最终 `out/` 的 board/universe/data/dashboard 共 6 个文件逐字节相同；3 张原图与输出内截图也逐字节相同。

Node 测试 **11/11 通过**，覆盖分类、全量守恒、40 条覆盖、token 缺失口径、产品排除、估值与计划约束、条件准入、peer 去重、极端/缺失数据、输入顺序稳定性、非法输入及从任意 cwd 运行实际入口。

## 5. 模型与证据限制

使用冻结的 `2026-11-14` 快照，没有查询或假装实时更新 DefiLlama。输入 SHA-256 为 `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`，已写入数据产物。

估值使用正市值观测的 mcap/TVL 比值，以 token 标识去重、优先最大 TVL 记录、排除 CEX，共 **119 个对照**；全局中位数 **0.2459877056611089×**。同类别至少 5 个对照才使用类别中位数，否则退回全局。比值限制在 0.05–8，7 天增长限制在 −60%–120%，跟踪成熟度和缺失字段调整均显式输出；年龄固定基于 as_of。

这是条件于未来发行的**假设流通市值代理**，不是 FDV、发行概率、发行时间或个人空投价值。±35%/±55% 区间是情景假设，不是统计置信区间。排名不按协议名称硬编码。对照 token 的 symbol 仍可能重名，发行人与产品关系也可能不完整，不能把简单去重当作完整经济实体解析。

快照缺少 parentProtocol、官方入口、费用收入、活动规则和准入资料；未记录 token 不证明会发币或可 farm。v1 保留原始数据与分类理由，给出有条件的类别流程，并明确未核验事实。真实执行需后续独立核查，当前没有链上操作。

本地检查覆盖公开的七类 gate 约束：dashboard 文件、board schema、排序、coverage、farm_steps、截图、dossier 精确匹配。**这是自查，不是官方 sealed scorer 或 AI judge 的评分**；kit 没有提供完整本地评分器。

## 6. 停点

官方 kit 清单中的 **20 个原文件**大小与 SHA-256 均保持不变。官方 vendor hash 与 kit 完全相同：`9ca51b6e5cd84fe46cb0efa61e2ea99365a1fb0e21f2b75e6007f977f0dc326e`。

未提交、未初始化 Git、未 commit、未建 GitHub 仓库、账号、钱包或密钥，未上传产物。第 2 步结束，停下等待下一步指令。
