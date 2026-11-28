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

dry-run 已发现 8 份原始 Codex 会话，3 个根会话、5 个子会话，父/子缺失均 0，8/8 自带 system prompt，配置指令文件 1 份。Codex 0.172.0，模型 gpt-6.1-sol，effort high；provider=openai 显式声明，原始日志不修改。正式 bundle 和 check 待执行。

## 第 4 步：提交

待执行。用户说明这是第一次提交；须以官方 quota 和回执核对。

## 仍存在的问题

- 注册、仓库发布、bundle 和正式提交尚未完成。
- 平台要求和额度以本次官方响应为准。
