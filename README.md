# GradPilot AI

中文升学信息聚合与规划网站，聚焦计算机、人工智能、网络安全与大模型领域，支持内地推免与统考、港澳及海外硕博项目探索。

[访问网站](https://gradpilot-ai-five.vercel.app)

## 核心功能

- 院校、项目与导师搜索，支持筛选、收藏和项目比较。
- 展示官网来源、核验时间、覆盖范围与更新状态。
- 提供学习背景设置、成长规划、信息雷达和管理员后台。
- 可选接入 DeepSeek 顾问，目前仅供管理员登录后使用。

## 快速开始

需要 Node.js 20+ 和 pnpm。

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

打开 `http://localhost:3000`。无需凭据即可浏览随站发布的资料快照；数据库和管理员登录需配置 `SUPABASE_URL`、`SUPABASE_ANON_KEY`，并按[运维指南](docs/OPERATIONS.md)初始化数据库。

## 验证与部署

```bash
pnpm test
pnpm build
pnpm start
```

前端可通过 Vercel 导入仓库部署，选择 Next.js 和项目根目录，按需填写环境变量。真实密钥只存入本地环境文件或托管平台，禁止提交仓库；采集任务的高权限密钥仅存入 GitHub Actions Secrets。

## 使用边界

- 当前仅覆盖部分项目和教师；院校目录收录不代表该校资料完整。
- 官网采集与变化检测可能延迟，申请信息须核对适用年份及原始来源；教师名录不等于招生名单。
- 不提供录取概率。学习背景、收藏和成长任务暂无跨设备同步。
- FastAPI 仅为接口占位，现有采集由独立脚本执行。

## 开发与维护

技术栈：Next.js、TypeScript、Tailwind CSS、Supabase PostgreSQL、Python 采集脚本。

- [配置与运维](docs/OPERATIONS.md)：数据库、管理员、AI、定时任务与排障。
- [数据与采集规范](docs/DATA.md)：来源、覆盖范围与核验要求。
- [环境变量示例](.env.example) · [数据库迁移](supabase/migrations) · [自动任务](.github/workflows)
