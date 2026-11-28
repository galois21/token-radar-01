# token-radar-01 — 本地 v2 实测记录

完成日期：2026-11-28，Asia/Shanghai。已按要求先修 v1 证据和重跑权限，再补模型检验与成本 verdict，最后重跑测试和浏览器、重拍三张截图。所有操作限于本地项目。

**最终为 198 行候选、758/758 协议说明、40/40 watchlist；19/19 程序测试、53/53 离线浏览器检查通过；两次无网络沙箱运行分别 0.272293 / 0.212287 秒，11 个输出文件全部字节一致。检验显示估值误差较大，两种留出均未优于全局中位数基线。**

入口页面：[out/dashboard/index.html](out/dashboard/index.html)。正式格式的本地产物为 [out/dossier.json](out/dossier.json)，生成后未修改其内容。

## 1. v1 两个问题及修复证据

实际重跑原 `tools/verify-sandbox.py`，在 `shutil.rmtree(out)` 删除 `2-detail.png` 时复现 `PermissionError: [Errno 13]`。根目录 `out/` 属于本机用户，但 Docker 生成的 `dashboard/`、`screenshots/` 属于 uid/gid 65534，权限 0755；本机用户不能删除其子文件。旧脚本先删除成功报告再清理目录，失败后因此留下 STEP2.md 引用不存在文件的问题。

修复方式：

- 保留宿主 `shutil.rmtree` 的正常路径；遇到权限错误，仅允许恢复项目固定的 `out/`、`verification/run2/` 两个输出目录。
- 恢复容器仅挂载当前输出目录，以同一 `65534:65534` 删除其中内容，然后宿主删除空目录。拒绝输出根路径为软链接；不借用 sudo、不改变运行用户或评分限制。
- 清理和执行都使用已缓存的固定 digest 镜像、`--pull never`、`--network none`、只读根文件系统、`cap-drop ALL`、`no-new-privileges`。失败时仍会清除旧 PASS 报告，避免把旧报告冒充本次成功。
- 随即重跑 v1 成功：**0.218811 / 0.230168 秒，10 文件完全一致**。保存为 [v1-repair-sandbox.json](verification/v1-repair-sandbox.json)、[v1-repair-output-sha256.txt](verification/v1-repair-output-sha256.txt)。这是模型改动前的真实修复验证。

STEP2.md 已补核注：原数字是 v1 历史记录，固定证据指向上述修复存档；原有 [sandbox.json](verification/sandbox.json) 和 [output-sha256.txt](verification/output-sha256.txt) 现在均真实存在，并记录最终 v2 的最近成功运行。

## 2. 估值留出检验：方法与实际数字

`lib/valuation.ts` 保留 v1 的估值公式、去重、类别门槛与固定系数；`lib/model.ts` 继续生成排名。新增 `lib/validation.ts`，不按留出结果调参，不将检验误差包装成准确率。

对照仍为 **119 个去重 token 代表记录**：正市值、正 TVL、排除 CEX，同 token 取最大 TVL，slug 稳定解平。校准比值限制在 0.05–8；**评分使用未截断的原始观测市值**。每折重新校准，预测时屏蔽目标市值；同一 token 的其它版本不进入训练。

- **Leave-one-out**：每次移除一个 token 代表，用其余 **118** 个训练，合计 **119** 个留出预测。
- **Walk-forward**：按代表记录的 `listed_at` 升序扩展训练集；训练记录日期必须严格早于测试记录，同一天的记录不会相互训练。固定要求至少 **30** 个较早对照。119 个中 **87** 个有日期、**32** 个缺日期，后者仅排除于 walk-forward；无未来日期。87 个中 **30** 个用于预热，**57** 个实际测试，训练规模为 **30–86**。
- **基线**：同一折训练集的全局中位数 mcap/TVL × 目标 TVL，不使用类别、增长、成熟度或缺失调整。两种模型使用相同训练集合、目标和美元范围限制。

| 留出方式 | n | 模型中位 APE | 模型中位倍数误差 | 模型在 2× 内 | 基线中位 APE | 基线中位倍数误差 | 基线在 2× 内 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Leave-one-out | 119 | **91.990020%** | **5.194012×** | 21.848739% | 88.303971% | 4.936757× | 30.252101% |
| Walk-forward 日期队列 | 57 | **86.571060%** | **5.015647×** | 29.824561% | 84.667754% | 5.001435× | 31.578947% |

指标定义：

- 中位 APE = `median(100 × abs(prediction − actual) / actual)`，越低越好。
- 中位倍数误差 = `exp(median(abs(ln(prediction / actual))))`，最优为 1×。
- 在 2× 内 = 原始市值的一半至两倍范围内的预测占比。

**实测结论：完整 v1 公式在两项留出中均未优于基线，不能声称 v2 提高了预测精度。** v2 增强的是可检验性与披露：默认榜单展示误差及弱于基线的结论，Model & coverage 展示完整对比和局限。原排名、分类和点估值维持；例如 Curvance 仍为 rank 46、$13,796,933。

所有逐折原始市值、预测、基线预测、训练数量和训练 slug 都保存在 [board.json](out/board.json) 的 `model.validation`，另存 [valuation.json](verification/valuation.json)。摘要数字由程序生成进 `out/dashboard/evidence.js`，连同页面代码进入官方 dossier 的 `text`，不是仅放在 judge 不读取的数据文件中。测试和最终检查均核对 dossier 内摘要与完整数据一致。

**Walk-forward 的边界必须明确：这只有一个 2026-11-14 快照，所有市值、TVL 和 7 日变化都是同一时点的数据。上述是按跟踪日期排序的队列留出压力检验，不能构成真正历史 walk-forward 回测，也不能证明时间外预测能力。** 页面、数据和 dossier 均保留此说明；未伪造历史行情或发行日期。

## 3. Farm 的每小时成本 verdict

198 个候选均新增 `economics`，并在 `farm_steps` 添加成本决策；详情页在估值公式前显示费用/资金成本、计入时间后的每小时成本，以及 28 天盈亏平衡奖励。69 个有条件试用、45 个先研究、84 个仅观察的分类不变，**198/198 均为 `defer-unverified-reward`，`budget.executable=false`**。

以下是可重算的**规划情景**，没有实时报价或奖励事实：

| 项目 | 有条件试用（69 条） | 研究/观察（129 条） |
| --- | ---: | ---: |
| 复核期 | 28 天 | 28 天 |
| 可复用本金上限 | $100，全部存在损失风险 | $0 |
| 总手续费上限 | $15 | $0 |
| 主动操作时间 | **120–145 分钟** | **75–90 分钟** |
| 假设时间单价 | $20/小时 | $20/小时 |
| 假设资金年化机会成本 | 5% | 5%，但本金为 $0 |
| 28 天资金机会成本 | $0.383561644 | $0 |
| 手续费上限 + 资金机会成本 | $15.383561644 | $0 |
| **每小时费用 + 资金成本** | **$6.37–$7.69/小时** | **$0/小时** |
| **计入时间的每小时成本** | **$26.37–$27.69/小时** | **$20/小时** |
| **28 天盈亏平衡奖励** | **$55.38–$63.72** | **$25–$30** |
| 实际奖励 / 净收益每小时 | 均为 null，未知 | 均为 null，未知 |

主动时间拆解：试用为核验 20–30 分钟 + 试用入场 20–30 + 5 次费用检查各 5 分钟 + 4 次周复核各 10 分钟 + 退出 15–20；研究/观察为核验 20–30 + 准入研究 15–20 + 4 次周复核各 10，最终决策计入复核。等待退出的日历时间没有混入主动工时。

计算为 `资金机会成本 = 本金 × 0.05 × 28 / 365`；`每小时费用+资金成本 = (手续费上限 + 资金机会成本) / 主动小时`；`盈亏平衡奖励 = 手续费上限 + 资金机会成本 + 主动小时 × 20`。小时区间和奖励区间分别按对应分母/工时计算，不能将二者的同侧端点直接相乘。

资金机会成本不是现金支出，页面因此标为 fees + capital。本金不是手续费；本金损失、税、真实存款收益、额外维护动作及退出等待未定价。这些类别共享假设，快照不能支持伪造逐协议实时 gas 或用户奖励。缺乏奖励和准入证据，因此成本 verdict 为先核验、暂缓交易，不能把协议总市值折算成个人空投收益。

## 4. 最终程序与沙箱实测

| 检查 | 最终结果 |
| --- | --- |
| Node 程序测试 | **19/19 通过，0 失败、0 跳过** |
| 榜单 / 全量 ledger | **198 / 758**；198 + 416 已有 token 参考 + 144 排除产品 = 758；slug 恰好出现一次 |
| Watchlist / 早期候选 | **40/40 / 138** |
| 运行环境 | 官方固定 `node@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d` |
| 网络与依赖 | Docker `NetworkMode=none`，不拉镜像、不下载依赖，Node 标准库 |
| 实际限制 | 1 CPU、1 GiB 内存且无额外 swap、64 PID、只读根目录、256 MB /tmp、uid/gid 65534、无 capabilities |
| 挂载 | `/bot`、`/input` 只读；仅 `/output` 可写 |
| 第一次 / 第二次耗时 | **0.272293 / 0.212287 秒**，含 Docker 启动与程序执行；每次截止为 120 秒 |
| 退出与 OOM | 两次均 exit 0，均未 OOM；没有采集内存峰值，不把 1 GiB 限额当成用量 |
| nobody 目录重跑恢复 | 最终脚本再次成功清理 `out/` 和 `verification/run2/` 两处旧输出 |
| 确定性 | **11 个文件**的路径、长度、SHA-256 全相同 |
| 本地公开约束自查 | 七类约束及 dossier 官方重建字节一致通过；无官方 sealed scorer / AI judge 分数 |
| 官方输入及库完整性 | kit 清单 **20/20** 原文件 hash/大小保持一致；vendor 与 kit 原字节一致 |

测试新增了可手算的留出样例、目标 token 及同日队列泄漏检查、缺日期/小样本、全部真实折预测重算、反向输入的完整确定性、198 个成本公式核对，以及实际入口生成 dossier 后的数字包含检查。

输出 manifest SHA-256：`0aebcee938fab2dda68bac752d689d02c262d089e36d4322975dcd7edebc126e`。

证据：[程序测试](verification/tests.txt)、[sandbox 配置与两次运行](verification/sandbox.json)、[输出逐文件 SHA-256](verification/output-sha256.txt)、[公开约束自查](verification/gate.json)、[输入与 vendor 完整性](verification/integrity.json)。

## 5. 浏览器、截图与产物大小

最终直接打开 `file://.../out/dashboard/index.html`，浏览器上下文设置 offline。独立探测页的网络请求失败原因为 `net::ERR_INTERNET_DISCONNECTED`；实际作品页请求仅为本地 HTML、CSS、data.js、evidence.js、app.js，没有外部资源或页面异常。

**53/53 检查通过**，覆盖 v1 全部排序、搜索、分页、类别/链/早期/watchlist 过滤、详情、空状态、参考与排除视图、Escape 关闭与焦点返回，并新增检验数字与基线披露、成本明细、观察计划成本、单快照说明、390px 窄屏成本块和详情横向边界检查。

三张均重新用真实 Chrome 的 `page.screenshot` 生成 **1440×900 原生 viewport PNG**，没有合成、拼接、缩放或后处理；原图与最终输出截图字节一致，且三张 hash 均与 v1 不同：

1. [榜单](out/screenshots/1-board.png)：198 条、40/40、758/758 和两项实测误差；第一页 7 条。
2. [详情](out/screenshots/2-detail.png)：实际搜索并打开 Curvance，rank 46、$13.8m、15 个 Lending peers；每小时费用/资金成本、计时成本、盈亏平衡奖励及 farm 操作均可见，其余步骤可滚动。
3. [筛选](out/screenshots/3-filtered.png)：实际选择 Lending + TVL < $50m，**12 条 / 2 页**，截图是第一页 7 条。

截图使用的 `output/preview-v2/` 与最终 `out/` 的 board、universe、data 和 4 个 dashboard 文件，合计 **7 个文件**逐字节一致。最终浏览器测试另对 `out/` 重跑，而不只测 preview。

| 文件 | 实际 bytes |
| --- | ---: |
| board.json | 1,351,557 |
| universe.json | 1,385,928 |
| data.js | 2,737,368 |
| dashboard/index.html | 6,351 |
| dashboard/app.css | 18,865 |
| dashboard/app.js | 21,438 |
| dashboard/evidence.js（运行时生成） | 5,544 |
| **dashboard 合计** | **52,198** |
| screenshots/1-board.png | 163,134 |
| screenshots/2-detail.png | 185,873 |
| screenshots/3-filtered.png | 154,855 |
| **dossier.json** | **725,866** |
| **全部 11 文件合计** | **6,756,779** |

官方 dossier 的完整源码文本为 **52,540 UTF-8 bytes**，未触及 65,536 截断线；dossier 小于 1,572,864 bytes。独立只读代码复核也复跑了测试与隔离副本沙箱，未发现可确认的训练泄漏、指标、清理越界或 dossier 一致性问题。

证据：[浏览器报告](verification/browser.json)、[浏览器原始输出](verification/browser-check.raw.txt)、[命令记录](verification/browser-session.log)、[截图状态记录](verification/screenshots.json)、[截图/preview/final 一致性](verification/provenance.json)。

## 6. 本地复现与仍存在的问题

在本机已有固定 Docker 镜像、Chrome、Playwright CLI 的前提下：

```sh
node --test tests/*.test.ts
node main.ts --input kit/input --output output/preview-v2 --preview
python3 tools/verify-browser.py output/preview-v2 --capture
python3 tools/verify-sandbox.py
node tools/check-output.ts out kit/input/snapshot.json
python3 tools/verify-browser.py out
```

需区分：重新截图可能因浏览器版本、字体、页面焦点等改变 PNG 字节；“两次输出一致”指两次运行使用同一份固定截图资产。运行程序只复制截图，不在评分容器内启动浏览器。`out/` 由沙箱脚本管理；需要本机用户直接执行入口时，可另用 `--output output/local-v2`。

尚未解决或无法由本次数据核验的事项：

- **估值误差约 5×，且完整模型未超过基线。** 不能据此确认候选的真实发行价值，±35%/±55% 仍只是情景假设，不是经过校准的置信区间。
- **没有历史序列。** 日期队列检验不等于真正时间外验证；`listed_at` 不是发币日，当前最大 TVL 代表选择也包含选择/存活偏差。32 个缺日期对照已明确排除于 walk-forward。
- **经济实体关系不完整。** 缺 parentProtocol；gecko_id/symbol 的别名、同名 ticker、发行人与产品关系仍可能造成对照偏差。198 候选不等于 198 个确认会发币或可 farm 的项目。
- **Farm 仍缺真实奖励与准入证据。** $/小时是明确假设下的成本门槛，没有净收益或个人分配预测；100% verdict 暂缓交易。没有链上操作。
- **没有官方评分。** 公开 kit 未提供 sealed scorer/AI judge；本地通过不能冒称榜单分数或保证竞赛名次。

本轮未提交、未注册或建账号、未创建 GitHub 仓库、未 git init/commit、未上传或发消息，未访问 `~/workspace/makefun-keypair.json`。本地 v2 结束，停下等待下一步指令。
