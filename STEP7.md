# token-radar-01 v4 第 2 次提交记录

- 执行日期：2026-11-29（UTC；Asia/Shanghai 同日）。
- 账号 handle：`sunny-otter-99-3945`。
- account ID：`01a222be-6968-76f8-92d1-d1de01ffd791`。
- 仓库：https://github.com/galois21/token-radar-01 ，分支 `main`。
- 最新作品 commit／本次提交固定 commit：`7d660f50a015ed11a84e79bfe7150f64529d428b`，已推送并经 GitHub API 核对。
- 提交 ID：`01a224a2-54fd-7596-a543-f1d51012febd`。
- 标题：`Token Radar v4`；平台 `round=2`。
- 提交时间（平台回执 `receipt.server_time`）：**`2026-11-29T00:09:08.087Z`**。
- 北京时间：**`2026-11-29 08:09:08.087 +08:00`**。
- 提交后总剩余额度：**8/10**；`entries_made=2`、`entries_kept=2`。
- 提交后当日剩余额度：**4/5**；UTC 2026-11-29 已用 1 次、拒绝 0 次。
- 下一次每日重置：`2026-11-30T00:00:00.000Z`，北京时间 11 月 30 日 08:00。
- 每日请求上限另计：已用 1/50、剩 49；`can_submit=true`。

## 1. 仓库更新与 v4 身份

本次提交的是 STEP6.md 对应的当前 `out/`，不是此前 v2。执行前、提交后均核对全部 11 个产物：根目录与 `out/` 对应文件字节一致，执行过程未改变产物。

- `board.json` SHA-256：`acf4ed48b3877f8bacef682a2401a193a9ccca54ccac54e319cf146b1c5b2d9a`。
- `dossier.json` SHA-256：`ec39659b56a5ed3da00d2c3da181b09d10a6305bed8cf6c81a7ca58f20614a34`。
- `main.ts`、`lib/`、dashboard、board、dossier、数据及三张截图，连同 v3/v4 的测试和文档，已进入上述作品 commit。
- `LICENSE` 保持原 MIT；`vendor/makefun-board.ts` 和 `.makefun/owner.json` 与此前提交逐字节相同。
- 未新建仓库。HTTPS 推送连接停滞后，使用本机已有 SSH 通道的 443 端口推送到同一仓库，远端地址配置保持原值。
- 本次重新运行 33/33 程序测试、输出约束检查和 `git diff --check`，均通过。

## 2. 重新 bundle 的真实 Codex 会话

由 kit CLI `bundle` 从本机原生 Codex rollout 重新收集，显式加入主会话 `01a22298-7956-70c1-b634-9cd9120fb650`。该真实主会话包含 v3 模型选择、续跑及 v4 构建；同时包含相关原始子会话，未手写、重建或改写原始日志，未使用 handed-over。

- 共 **11 份原生 Codex 会话**，4 个根会话、7 个子会话。
- v3/v4 相关子会话包含 `01a222a0-91e2-7d01-89f2-8c21adc823f2`、`01a2231f-99f6-79f1-a379-2cc7f4f20e15`、`01a22351-1e0c-76a2-b2fe-aedb6d1bac3f`。
- 父会话缺失 0、子会话缺失 0；11/11 携带 system prompt，配置指令文件 1 份。
- Codex `0.172.0`；provider 以 `--provider openai` 声明，其余运行信息来自原始记录。
- bundle：`submission/token-radar-v4-transcripts.tar.gz`，**7,469,977 bytes**。
- bundle SHA-256：`2def35fc6ec487a209370bed98c8296564771f7100072c65bdcc3ea9cbcd2930`。
- 正式 bundle 的 `repo.commit` 为上述作品 commit，`repo.dirty=false`；`warnings=[]`、`run.missing=[]`。
- 官方 kit `check`：**`ok=true`、`failed=[]`**；11 份会话均通过 recorded 检查，293 条用量记录全部可定价；代码来源 2209/2650 行（83.3%），入口 `main.ts` 有 57 行 authored。
- bundle 的副本由 CLI 自动脱敏；原生会话原文件保持不变。bundle 及原始回执仅留在 gitignore 排除的私有 `submission/`，不推送 GitHub。

## 3. 唯一一次正式 submit 与回执核对

实际执行一次，CLI exit 0；本次只消耗第 2 次正式提交，没有重试 submit：

```sh
node kit/cli/makefun.mjs submit \
  --competition token-radar-01 \
  --repo-url https://github.com/galois21/token-radar-01 \
  --commit 7d660f50a015ed11a84e79bfe7150f64529d428b \
  --title 'Token Radar v4' \
  --bundle submission/token-radar-v4-transcripts.tar.gz \
  --keypair /home/galois21/workspace/makefun-keypair.json --json
```

平台回执的 ID、仓库、commit 和时间已核对；签署／收款钱包为现有 `62Sh8tMGZcdJP6oXbrha78Et64s7WRTFwDu9nSfQxeo6`。CLI 返回的 `transcript_bundle_sha256` 与本地新 bundle 一致。最初响应为 `submitting`，其中 `receipt.bundle_sha256`、`snapshot_sha256` 尚为 null，不将其写作服务器已完成的哈希认证。

随后的只读 `status` 查询确认 **`stage=submitted`、`round=2`、`problem=null`**；已返回 intake 检查 **12 pass、1 skip、0 fail**。CLI 等待 30 秒后返回 accepted for checking。后台 transcript 检查和评分尚未完成，当前没有官方分数或名次。

提交前官方 quota 为总剩 9、UTC 今日剩 5；提交后重新查询为总剩 8、今日剩 4，与第 2 次提交、今日第 1 次相符。后续只读查询：

```sh
node kit/cli/makefun.mjs status --submission 01a224a2-54fd-7596-a543-f1d51012febd --json
node kit/cli/makefun.mjs status --competition token-radar-01 --json
```

原始回执、状态、额度、bundle 及 check 报告均在私有 `submission/v4-*` 文件中；claim code 不进入本公开记录。仅由 kit CLI 使用现有 keypair 签署，没有新建 keypair、查看／打印／复制私钥，也没有修改账号用户名、头像或简介。

## 4. 记录提交

本 STEP7.md 作为独立记录 commit 推送到同一 `main`；平台第 2 次提交始终对应上面的固定作品 commit，不因推送本记录而再提交。v4 的研究局限保持 STEP6.md 原披露。
