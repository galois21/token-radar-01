# token-radar-01 — 本地 v3 估值迭代实测

完成日期：2026-11-29，Asia/Shanghai。先读 STEP3.md、STEP4.md，继续中断前已经完成的七方法比较与 v3 预览；核对确认旧 out/ 还是 v2 后，重新生成最终 v3。STEP4 记录的外部提交仍是历史 v2，本轮没有提交或更新外部服务。

**选择 log-tvl-ols。相同 LOO119 / walk-forward57 的中位 APE 为 84.569357% / 79.289493%，中位倍数误差为 3.360932× / 2.844801×，两项均胜过全局中位数基线。29/29 程序测试、55/55 最终离线浏览器检查通过；两次无网络沙箱运行 0.802569 / 0.812039 秒，11 个文件全部字节一致。**

本地页面：[out/dashboard/index.html](out/dashboard/index.html)。产物：[board.json](out/board.json)、[dossier.json](out/dossier.json)。根目录的 board、universe、data、dossier、dashboard、screenshots 也已与最终 out/ 的全部 11 个文件逐字节对齐。没有修改生成后的官方格式 dossier。

## 1. 冻结实验与检验口径

实验家族、检验与选择规则在比较前写入 [docs/v3-plan.md](docs/v3-plan.md)。没有做超参数扫描，也没有隐藏输给基线的方法。

沿用 v2 的冻结输入 `as_of=2026-11-14`，快照 SHA-256：

`42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`

对照仍是 **119 个正市值、正 TVL、排除 CEX 的去重 token 代表**。同 token 取最大 TVL，slug 稳定解平；全部方法使用完全相同的代表、目标、原始市值和训练成员：

- **LOO**：119 折，每折目标 token 及其其它版本均不进入训练，用其余 118 个代表拟合。
- **Walk-forward 日期队列**：87 个有跟踪日期的代表中，30 个预热、57 个实际测试；32 个缺日期，仅排除于此项；未来日期为 0。每折只用日期严格较早的 30–86 个代表，同日记录不会互相训练。
- 每折重新拟合中位数、权重、回归、类别编码及连续特征的均值/标准差。预测目标的 mcap 被屏蔽；使用未截断的原始观测市值评分。
- 基线仍是训练集 `median(clamp(mcap/TVL, 0.05, 8)) × target TVL`。各方法美元输出均四舍五入并限制为 1–1e14。

中位 APE 为 `median(100 × abs(prediction − actual) / actual)`；中位倍数误差为 `exp(median(abs(ln(prediction / actual))))`；在 2× 内为预测处于实际市值一半至两倍范围的比例。前两项越低越好，第三项越高越好。

**这些留出样本已经被 v2 使用，本轮又用它们选择方法。它们是探索性比较，不是未参与选模的独立最终测试。所有特征和标签来自同一快照，日期队列检验仍不是真正历史回测。**

## 2. 实际尝试的七种方法

| 方法 | 具体做法 |
| --- | --- |
| 全局中位数基线 | 训练集 bounded mcap/TVL 全局中位数乘 TVL，不加其它因子。 |
| 冻结 v2 | 原 category 中位数、增长、跟踪成熟度、缺失数据乘数；系数不变。 |
| Category 中位数 | 同类至少 5 个 token 才使用类别 bounded-ratio 中位数，否则训练全局回退；去掉增长和年龄调整。 |
| TVL 加权中位数 | 以每个训练 token 的 TVL 为权重，累计权重首次达到一半时取对应 ratio 并限制至 0.05–8，再乘目标 TVL。恰好一半时取首次达到值，不平均相邻值。 |
| **log-tvl-ols** | 对原始 ln(mcap) 和 ln(TVL) 做带截距 OLS；训练折内中心化/标准化；标签不按 ratio 截断。 |
| Log TVL + category ridge | ln(mcap) 回归于标准化 ln(TVL) 和未缩放 category 指示变量；固定 λ=10，截距不惩罚；未见类别指示为全 0。 |
| Log TVL + category + features ridge | 上项再加入 bounded 7d log-growth、封顶跟踪年龄、年龄/增长缺失指示；连续特征均在训练折内标准化，λ 仍为 10。 |

特征 ridge 中，增长限制 −60%–120%，缺失按 0；年龄按快照日期计算并限制 0–1095 天后除以 1095，缺失按 0，并另设缺失指示。它们只是待比较特征，没有加入最终 OLS 点估值。

下表为实际程序结果，均为 LOO **n=119** / walk-forward **n=57**：

| 方法 | LOO 中位 APE | LOO 中位倍数 | LOO 在 2× 内 | WF 中位 APE | WF 中位倍数 | WF 在 2× 内 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 全局中位数基线 | 88.303971% | 4.936757× | 30.252101% | 84.667754% | 5.001435× | 31.578947% |
| 冻结 v2 | 91.990020% | 5.194012× | 21.848739% | 86.571060% | 5.015647× | 29.824561% |
| Category 中位数 | 90.499075% | 4.936757× | 24.369748% | 85.091257% | 5.001435× | 29.824561% |
| TVL 加权中位数 | 89.567159% | 6.416784× | 18.487395% | 94.251231% | 6.425250× | 14.035088% |
| **log-tvl-ols（选用）** | **84.569357%** | **3.360932×** | **32.773109%** | **79.289493%** | **2.844801×** | **36.842105%** |
| Log TVL + category ridge | 83.956049% | 3.559755× | 33.613445% | 79.200769% | 2.765319× | 38.596491% |
| Log TVL + category + features ridge | 85.151994% | 3.587345× | 31.932773% | 83.221210% | 3.622106× | 29.824561% |

完整七方法逐折预测、训练成员和指标：[verification/experiments-v3.json](verification/experiments-v3.json)。复现命令为 `node tools/compare-estimators.ts`。没有失败折被删除，没有按方法另换更有利的样本。

## 3. 为什么选 log-tvl-ols

预先固定的规则：首先要求 **两项检验的中位 APE 和中位倍数误差均严格优于基线**；再在合格方法中选两项中位倍数误差之和最小者，若相同按方法 ID 解平。没有合格者则退回基线。

三个回归方法满足第一关。OLS 的倍数误差合计为 **6.205733**，类别 ridge 为 **6.325074**，额外特征 ridge 为 **7.209451**，因此选 OLS。**类别 ridge 的两项 APE、两项 2× 内比例及 WF 倍数误差实际上更好；不能声称 OLS 赢了所有指标。** 这里执行的是事先记录的综合倍数误差规则。

OLS 相比基线，LOO / WF 中位 APE 分别下降 **3.734614 / 5.378261 个百分点**；相比 v2 分别下降 **7.420663 / 7.281567 个百分点**。倍数误差从基线的 4.936757× / 5.001435× 降为 3.360932× / 2.844801×，但仍然很大。

最终用全部 119 个对照拟合：

```text
ln(cap) = 7.78813207431582 + 0.47207595427668414 × ln(TVL)
implied_value_usd = clamp(round(exp(ln(cap))), 1, 1e14)
```

`lib/estimators.ts` 提供共享拟合器；`lib/comparison.ts` 固定最终 ID 为 `log-tvl-ols`，记录比较与选择规则；`lib/model.ts` 的候选估值和验证使用同一预测器。**完整样本系数不被用于留出预测，每一折都单独拟合。** v2 公式与默认旧验证接口保留，供历史对照与手算测试。

排序规则仍为 `implied_value_usd` 降序、slug 解平。点估值改变会改变具体名次；**由于最终模型只有 TVL 且斜率为正，排序实际等同 TVL 排序，美元取整并列时以 slug 解平**，没有额外的 category、增长或年龄排名信号。例如 Curvance 从 v2 rank 46 / $13,796,933 变为 **rank 30 / $16,692,079**。

原 ±35%/±55% 情景宽度保留 v2 的类别样本量和数据齐全程度规则，围绕新点估值计算。它们没有经过误差校准，不能当作置信区间，也不能用这些远窄于留出误差的范围暗示精确性。

## 4. Farm、成本和覆盖核对

`lib/farm.ts`、`lib/snapshot.ts` 与 v2 原字节一致。冻结 v2 字段摘要保存在 [tests/fixtures/v2-invariants.json](tests/fixtures/v2-invariants.json)，测试比较全部 **198 条候选的分类、资格、预算、economics、plan、farm_steps**，以及 **758 条记录的完整分类/资格字段**，全部一致。该测试无需依赖被忽略的 verification 历史存档。

- **198 行**，全部正整数美元估值、连续名次、降序排列。
- **758/758**：198 候选 + 416 已有 token 参考 + 144 排除，每条唯一且保留原因。
- **Watchlist 40/40**；早期 TVL < $50m 候选 **138**。
- 有条件试用 **69**、研究 **45**、观察 **84**，均与 v2 一致。
- **198/198** 仍为 `defer-unverified-reward`，预算不可直接执行；奖励和净收益/小时均为 null。
- 有条件试用仍为 $100 本金上限、$15 手续费上限、28 天、120–145 主动分钟、假设 $20/小时和 5% APR；费用+资金成本 **$6.37–$7.69/小时**，含时间 **$26.37–$27.69/小时**，盈亏平衡奖励 **$55.38–$63.72**。
- 研究/观察仍为零交易预算、75–90 分钟，含时间成本 **$20/小时**，盈亏平衡奖励 **$25–$30**。这些是规划假设，未核实奖励、准入、gas 或个人分配。

## 5. 测试、独立审查与最终无网络运行

**29/29 Node 测试通过，0 失败、0 跳过**。覆盖原约束、手算验证、幂律回归、TVL 加权中位数、缺失/未知类别、七模型同折检查、目标及同日/未来标签变更泄漏检查、全部活跃模型折独立重算、反向输入确定性、198 个成本公式、全部 v2 不变字段以及 dossier 实际数字包含检查。

独立只读审查核实了七组数字、划分和选模规则，并指出两个问题，均已修正：

1. 完全相同 TVL 的训练集可能因均值浮点残差形成伪非零标准化列，导致 OLS 报奇异矩阵。用 10 个 TVL=100 的样本实际复现失败；常数列现在以其精确值中心化。新增零斜率/几何平均市值断言，修复后通过。冻结快照的七组指标不变。
2. 最初不变性测试依赖被 gitignore 排除的 v2 存档，已改为本地源码树内可携带的小型哈希 fixture。

最终运行 `python3 tools/verify-sandbox.py`，使用已缓存固定镜像，不拉取镜像或下载依赖：

| 项目 | 实测 |
| --- | --- |
| 模型版本 | **log-cap-v3**，out/ 已替换旧 v2 |
| 镜像 | `node@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d` |
| 网络 / 权限 | 实际 inspect 为 `NetworkMode=none`；只读根目录、uid/gid 65534、无 capabilities、no-new-privileges |
| 限制 | 1 CPU、1 GiB 内存且无额外 swap、64 PID、256 MB /tmp、120 秒截止 |
| 挂载 | /bot 和 /input 只读，仅 /output 可写 |
| 第一次 / 第二次耗时 | **0.802569 / 0.812039 秒**，包含 Docker 启动 |
| 退出 / OOM | 两次 exit 0，均未 OOM；未测内存峰值 |
| nobody 旧目录清理 | out/、verification/run2/ 均以原生产 uid 在无网络隔离容器中恢复清理成功 |
| 确定性 | **11/11** 文件的路径、长度和 SHA-256 完全一致 |
| 公开约束自查 | 通过；官方库重建 dossier 字节一致，完整文本未截断；不等于官方评分 |
| 完整性 | kit **20/20** 文件和 vendor 原大小/hash 不变 |

输出 manifest SHA-256：`70056c436a028ecc147dc9d0374348ecdd38f13a4bc06ad3a9d21c8730f0caa9`。

证据：[tests.txt](verification/tests.txt)、[sandbox.json](verification/sandbox.json)、[output-sha256.txt](verification/output-sha256.txt)、[gate.json](verification/gate.json)、[integrity.json](verification/integrity.json)。v2 旧证据已在重新生成前保存在 `verification/v2-before-v3/`，STEP3 的历史数字不改写为本轮数字。

## 6. 离线浏览器、三张新截图和 dossier

使用本机已有 Playwright CLI 和 Chrome，未安装依赖。预览和最终 `file://.../out/dashboard/index.html` 均 **55/55 浏览器检查通过**。上下文 offline；独立探测页返回 `net::ERR_INTERNET_DISCONNECTED`，作品页仅请求本地 file 资源，0 外部请求、0 页面异常。

检查包括搜索、分页、六列双向排序、类别/链/早期/watchlist 过滤、空状态、所有分类、详情、Escape/焦点恢复、390px 窄屏、模型数字、七方法表、OLS 系数、选模偏差披露、未改变的成本块。最终检查直接打开 out/，不是仅检查预览。

三张均以真实浏览器 `page.screenshot` 重拍为 **1440×900 原生 viewport PNG**，逐张查看，无拼接、缩放或后处理；hash 均不同于 v2，并与最终 out/ 对应截图相同：

1. [1-board.png](out/screenshots/1-board.png)：198 行总览、40/40、758/758、LOO 3.36× / WF 2.84×、选模与单快照局限。
2. [2-detail.png](out/screenshots/2-detail.png)：搜索并打开 Curvance，rank 30、$16.7m、119 对照、OLS 系数及原成本 verdict、farm 步骤。
3. [3-filtered.png](out/screenshots/3-filtered.png)：实际选择 Lending + early，**12 条 / 2 页**，展示第一页 7 条。

预览和最终 out/ 的 board、universe、data、四个 dashboard 文件，合计 **7 文件逐字节一致**；沙箱中复制的入口、库、页面、截图也与当前源码逐字节核对。来源证据：[provenance.json](verification/provenance.json)、[screenshots.json](verification/screenshots.json)、[browser.json](verification/browser.json)。

七方法摘要、选择规则、偏差说明、拟合系数和原成本摘要由程序写入 `dashboard/evidence.js`，经未修改的官方 `buildDossier` 进入 `dossier.json.text`。测试核对其与 board 和完整实验报告相符，没有只把数字写在 judge 不读取的旁文件中。全部活跃折在 board.model.validation；七方法完整折在 experiments-v3.json。

| 文件 | bytes |
| --- | ---: |
| board.json | 1,343,214 |
| universe.json | 1,373,858 |
| data.js | 2,716,955 |
| dashboard/index.html | 6,351 |
| dashboard/app.css | 18,865 |
| dashboard/app.js | 22,430 |
| dashboard/evidence.js | 9,066 |
| **dashboard 合计** | **56,712** |
| screenshots/1-board.png | 164,091 |
| screenshots/2-detail.png | 190,121 |
| screenshots/3-filtered.png | 154,256 |
| **dossier.json** | **736,783** |
| **全部 11 文件合计** | **6,735,990** |

Dossier 完整源码文本 **57,054 UTF-8 bytes**，低于 65,536，未截断；dossier 低于 1,572,864 bytes；dashboard 低于 4 MiB，三图各低于 512 KiB。

## 7. 复现与仍存在的问题

需本机已有固定 Docker 镜像、Chrome 和 Playwright CLI：

```sh
node tools/compare-estimators.ts
node --test tests/*.test.ts
node main.ts --input kit/input --output output/preview-v3 --preview
RADAR_BROWSER_SESSION=token-radar-v3 python3 tools/verify-browser.py output/preview-v3 --capture
python3 tools/verify-sandbox.py
node tools/check-output.ts out kit/input/snapshot.json
RADAR_BROWSER_SESSION=token-radar-v3-final python3 tools/verify-browser.py out
```

截图资产固定后，两次程序运行只复制同一份 PNG，因此输出一致；重新操作浏览器截图不保证跨 Chrome/字体版本的 PNG 字节一致。宿主直接跑入口时可另用 output/local-v3，out/ 仍由沙箱脚本管理。

尚未解决：

- **绝对精度仍低**：APE 约 79%–85%、倍数误差约 2.84–3.36×，多数预测不在 2× 内。相对基线改善不能解释为精确预测。
- **选模偏差**：七方法在已使用过的119/57留出上比较并选择，没有真正独立最终测试，也没有嵌套验证。进一步泛化需新数据或预先封存测试集。
- **没有历史序列**：所有 TVL/市值为同时点；listed_at 是开始跟踪日期，不是发币日期。日期队列不能证明时间外能力；32 个缺日期样本也可能引入偏差。
- **只有 TVL 信号**：OLS 使排名退化为 TVL 顺序，并压缩大 TVL 记录的估值；没有基于可靠证据的增长、类别或代币经济学优势。取 exp 没有额外做均值偏差校正，不应宣称估计的是算术平均市值。
- **未校准区间**：±35%/±55% 沿用情景假设，明显不能覆盖典型留出误差；不能当作预测置信区间。
- **实体与迁移偏差**：当前最大 TVL 代表、正市值筛选、存活者偏差、缺 parentProtocol 和 token 别名关系，限制已发币样本对未发币协议的外推。
- **Farm 奖励未知**：成本与步骤维持 v2 假设，198 个 verdict 都暂缓交易；没有验证真实准入、奖励、gas 或个人分配，没有链上操作。
- **无官方评分**：本地自查和浏览器通过不构成 sealed scorer/AI judge 的分数，也不能保证榜单名次。

本轮只读查看现有 Git 状态、修改本地文件和运行本地验证；未 git init、commit、push、创建仓库、注册账号、提交竞赛或调用外部服务；未访问钱包文件。v3 本地工作结束，停下等待下一步指令。
