# GradPilot AI

中文升学信息聚合与规划网站，聚焦计算机、人工智能、网络安全、大模型及相关交叉领域，支持国内推免与海外硕士项目探索。

[访问网站](https://gradpilot-ai-five.vercel.app)

## 主要功能

- 按学校、国家／地区、专业方向和学习方式搜索项目，收藏并比较。
- 聚合部分院系的官方项目资料、教师目录和官网入口。
- 展示资料来源、采集／核验时间、覆盖范围及人工复核记录。
- 根据自填学习背景提供关键词排序和规划建议。
- 提供信息雷达、成长任务、管理员后台与可选 DeepSeek 顾问。

## 数据边界

院校目录、招生项目和教师资料的覆盖范围不同；收录学校不代表已收录该校全部专业和教师。具体范围以网站的“已收录范围”及“已加载师资来源与时效”为准。

招生资料由官网快照和人工核验记录组成。部分来源配置定时变化检测或师资更新，可能因网络、访问规则、页面改版或任务失败而延迟。页面变化仍需人工核验，未核实字段标为“待核实”。不提供录取概率，也不把教师名录视作当年招生名单。

学习背景、收藏和成长任务保存在当前浏览器；比较清单保存在页面会话中，尚无跨设备同步。

## 本地运行

需要 Node.js 20+ 和 pnpm。

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

打开 `http://localhost:3000`。无需凭据即可浏览随网站发布的项目和教师快照；配置 Supabase 后可读取数据库资料并使用管理员登录。

| 配置项 | 用途 |
| --- | --- |
| `SUPABASE_URL` | Supabase 项目 URL |
| `SUPABASE_ANON_KEY` | anon 或 publishable key |
| `DEEPSEEK_API_KEY` | 可选，服务端 AI 密钥 |
| `DEEPSEEK_MODEL` | 可选，模型名；默认值见 `.env.example` |

实际密钥只写入本地环境文件或托管平台的环境变量，不提交到仓库。采集任务所用的高权限密钥仅放在 GitHub Actions Secrets。

## 验证与部署

```bash
pnpm test
pnpm build
pnpm start
```

采集器测试：`python3 -m unittest discover -s tests -p 'test_*.py'`。管理员访问控制测试：构建后运行 `pnpm test:admin`，使用本地模拟服务，不代替真实 Supabase 验证。

当前前端部署于 Vercel。导入仓库时选择 **Next.js** 和项目根目录，按需设置上述环境变量，再部署。网站是否部署成功与采集任务是否执行成功需要分别核实。

## 维护入口

- [配置与运维](docs/OPERATIONS.md)：数据库初始化、管理员、AI、自动更新和故障检查。
- [数据与采集规范](docs/DATA.md)：来源、覆盖清单及新增院校的核验要求。
- [环境变量示例](.env.example) · [数据库迁移](supabase/migrations) · [采集任务配置](.github/workflows)

技术栈：Next.js、TypeScript、Tailwind CSS、Supabase PostgreSQL；界面包含源码形式的 shadcn 风格 Button。Python 脚本承担已适配来源的采集与检测，FastAPI 服务目前仅保留接口占位。
