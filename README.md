# GradPilot AI

中文升学信息聚合与规划网站，面向计算机、人工智能、网络安全和大模型方向。覆盖内地推免和统考，以及港澳、海外的硕博项目。

[访问网站](https://gradpilot-ai-five.vercel.app)

## 先看哪一份文档

| 想做的事 | 看这里 |
| --- | --- |
| 了解数据从哪来、哪所学校已接入、哪些只有目录入口、怎么新增或更新 | [数据与采集规范](docs/DATA.md) |
| 配置数据库、管理员、定时采集和排障 | [配置与运维](docs/OPERATIONS.md) |
| 在本机把网站跑起来 | 下面的「快速开始」 |

## 网站现在能做什么

- 搜索院校、项目和导师，可以筛选、收藏和比较项目。
- 项目卡片上的中文名只显示规范校名。搜索仍使用全套别名，例如「墨大」「UniMelb」。
- 展示官网来源、核验时间、覆盖范围。超过时限的师资或项目会提示复核，这只说明资料年龄，不说明官网已经改版。
- 师资目录如果没有自动名单，页面会标成「只有目录入口 / 待核实」。
- 首页「查找官网招生信息」只检索已经打开官网核对过的项目入口，不是全部已收录项目。其他项目在「项目探索」里搜。
- 可以设置学习背景、看成长规划和信息雷达，管理员可以登录后台。DeepSeek 顾问仅供管理员使用。

院校目录收录一所学校，不代表该校的项目和导师已经收全。教师名录也不等于当年招生名单。

## 快速开始

需要 Node.js 20+ 和 pnpm。

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

打开 `http://localhost:3000`。不填数据库凭据也可以浏览随站发布的资料快照。要使用数据库和管理员登录，配置 `SUPABASE_URL`、`SUPABASE_ANON_KEY`，并按[运维指南](docs/OPERATIONS.md)初始化数据库。

## 验证

```bash
pnpm test
pnpm exec tsc --noEmit
pnpm build
python3 -m unittest discover -s tests -p 'test_*.py'
```

`pnpm start` 用来预览构建结果。

## 使用边界

- 不提供录取概率。费用、截止时间、方向和名额如果官网没有写明，标为待核实，不推断。
- 遇到 403、412 或验证页时不绕过访问限制，只保留目录入口。
- 学习背景、收藏和成长任务暂不同步到其他设备。
- FastAPI 只是接口占位。现有采集由 `service/` 里的独立脚本执行。
- 真实密钥只放在本地环境文件、部署平台或 GitHub Actions Secrets 里，不提交到仓库。

## 技术栈

Next.js、TypeScript、Tailwind CSS、Supabase PostgreSQL。Python 采集脚本在 `service/`，数据快照在 `data/`，院校目录生成脚本在 `scripts/`。

部署仍使用现有站点。本文档不涉及更换域名或托管平台。
