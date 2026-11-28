# token-radar-01 v2 提交记录

- 执行日期：2026-11-28（Asia/Shanghai）。
- 工作目录：`~/workspace/token-radar`。
- 提交对象：当前 v2，`out/board.json` 已确认 198 行；`out/` 11 个文件 SHA-256 已建立只读基准。
- keypair：仅允许 kit CLI 使用 `~/workspace/makefun-keypair.json`，已有文件权限 0600；不新建、不查看、不打印、不复制私钥。
- 流程依据：`kit/recon-sources/makefun-skill.md`。

## 第 1 步：注册

已完成：`node kit/cli/makefun.mjs register --keypair /home/galois21/workspace/makefun-keypair.json --json` 返回成功。

- handle：`sunny-otter-99-3945`。
- wallet：`62Sh8tMGZcdJP6oXbrha78Et64s7WRTFwDu9nSfQxeo6`，与用户指定一致。
- account ID：`01a222be-6968-76f8-92d1-d1de01ffd791`。
- API key 由 CLI 保存在 `~/.makefun/credentials`，未输出。
- Node v22.23.2、Chrome 已安装；比赛状态 open，报名截止 2026-12-14T10:00:00Z；handed_over_places=none。

## 第 2 步：GitHub 仓库

`gh` 已存在（2.103.3），`gh auth status` 确认当前身份 `galois21`，已有 `repo` scope。未输出凭证原文。公开仓库已创建： https://github.com/galois21/token-radar-01 。GitHub API 返回账号 ID 152367936；本机未配置 git author，将使用已验证 GitHub login `galois21` 及其标准 no-reply 地址 `152367936+galois21@users.noreply.github.com`，不编造邮箱。

- 已加入 MIT（OSI）LICENSE 和 `SPDX-License-Identifier: MIT`。
- README 按官方模板补齐三枚 badge 和本账号 referral code；About 按官方要求设置主页、说明和全部 topics。
- 钱包注册账号未关联 GitHub，已加入 `.makefun/owner.json`。
- 入口 `main.ts` 及 `lib/`、`vendor/makefun-board.ts` 为已核对 v2；根目录 `board.json`、`dossier.json`、`dashboard/`、`screenshots/`、`data.js`、`universe.json` 均与当前 `out/` 字节一致。
- 本次验证：Node 测试 19/19 通过；只读 output checker 通过。
- 官方提交前额度：0 次已提交；今日剩 5，总剩 10，can_submit=true。

## 第 3 步：真实 Codex transcript

dry-run 已发现 8 份原始 Codex 会话，3 个根会话、5 个子会话，父/子缺失均 0，8/8 自带 system prompt，配置指令文件 1 份。Codex 0.172.0，模型 gpt-6.1-sol，effort high；provider=openai 显式声明，原始日志不修改。正式 bundle 和官方 kit check 均已完成。

- bundle：`submission/token-radar-v2-transcripts.tar.gz`（本地私有留存，不推 GitHub）。
- SHA-256：`fd63ed4d880d90389a5938bfc3b9781d4031a787c5960c97769d5cb2e050b668`。
- 大小：4343863 bytes。
- 自动去除个人信息和凭证；原始会话文件不修改。bundle warnings=[]，run.missing=[]。
- kit check：`ok=true`，`failed=[]`；8 个原生 Codex sessions，182 条用量记录全部可定价，代码来源 80.6%，main.ts 有 55 行 authored、3 次写入/修改。
- 正式提交 commit：`8c84c537dc42f92a4940b0473ac49c562c898506`，已推送 main。
- 仓库创建时间：`2026-11-28T15:21:48Z`，晚于 `2026-11-14T10:00:00Z`。

## 第 4 步：提交

已完成一次正式提交，CLI exit 0，平台已受理。未再次提交。

- 提交 ID：`01a222c1-6f7b-7109-b7f4-660066538689`。
- 标题：`Token Radar v2`，round 1。
- 平台回执时间：`2026-11-28T15:23:52.054Z`，北京时间 `2026-11-28 23:23:52.054 +08:00`。
- 提交仓库：https://github.com/galois21/token-radar-01 。
- 提交 commit：`8c84c537dc42f92a4940b0473ac49c562c898506`。
- 回执 transcript SHA-256：`fd63ed4d880d90389a5938bfc3b9781d4031a787c5960c97769d5cb2e050b668`，与本地 bundle 一致。
- 签署/收款钱包：`62Sh8tMGZcdJP6oXbrha78Et64s7WRTFwDu9nSfQxeo6`。
- 官方 quota：`entries_made=1`，`entries_kept=1`；今日已用 1/5，剩 4；总剩 9/10；每日 50 次请求上限剩 49。今日额度于 `2026-11-29T00:00:00Z`（北京时间 11 月 29 日 08:00）重置。
- 平台最新状态：`submitted`，后台有效性检查/评分尚未完成。CLI 等待 30 秒后明确返回 accepted for checking。
- 已返回的 intake 检查：12 pass、1 skip、0 fail；包含钱包、额度、签名、仓库归属、公开性、MIT、创建日期、commit、README 和 About。
- 原始回执/状态/额度、bundle 和 check 报告只保存在被 gitignore 排除的 `submission/`（目录 0700、文件 0600）；回执中的私有 claim code 不写入公开文件。

实际提交命令：

```sh
node kit/cli/makefun.mjs submit \
  --competition token-radar-01 \
  --repo-url https://github.com/galois21/token-radar-01 \
  --commit 8c84c537dc42f92a4940b0473ac49c562c898506 \
  --title 'Token Radar v2' \
  --bundle submission/token-radar-v2-transcripts.tar.gz \
  --keypair /home/galois21/workspace/makefun-keypair.json --json
```

后续只读查询：

```sh
node kit/cli/makefun.mjs status --submission 01a222c1-6f7b-7109-b7f4-660066538689 --json
```

## 仍存在的问题

- 四步已完成；仍需等待平台后台检查及官方评分。本地 check 通过及 intake 通过都不能代替最终判定，当前没有官方分数或名次。
- v2 研究局限保持 STEP3.md 原披露：估值约 5× 误差、未优于基线；单快照不能证明时间外能力；farm 奖励未知，全部暂缓交易。
- kit check 提示本机无 gitleaks，已使用内置脱敏；服务端还会独立扫描。
- `out/` 全部 11 个文件的 SHA-256 与执行前基准完全一致；本次只提交 v2。
- 提交后只更新本报告并推送，提交 ID 始终对应上方固定 commit，不产生第二次平台提交。
