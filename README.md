# GradPilot AI · Sprint 1

面向四川大学计算机本科生的中文升学探索原型。未配置数据库时显示虚构演示；数据库可导入带官网来源的试点资料，但不保证实时。不提供录取概率。前端收藏与任务仅保存在当前浏览器，比较清单仅在当前页面会话中保留。

## 启动

需要 Node.js 20+ 和 pnpm：在项目目录执行 `pnpm install`、`pnpm dev`，打开 http://localhost:3000。`pnpm build` 执行生产构建，`pnpm test` 执行基础测试，构建后 `pnpm test:admin` 使用本地模拟服务验证管理员访问控制。无需配置凭据即可使用演示页面。

## 数据库和管理页面

在自己的 Supabase 项目中应用 `supabase/migrations` 与 `supabase/seed.sql`。复制 `.env.example` 为 `.env.local`，仅填写项目 URL 与可公开的 anon/publishable key，不要提交真实密钥。迁移与数据需要在自己的环境执行；配置数据库后前台读取已发布数据。

创建 Supabase 用户后，由可信数据库管理员通过 SQL 编辑器将该用户的 UUID 加入 `public.admins`。不要向浏览器或客户端提供 service role key。访问 `/admin` 以邮箱密码登录；服务端每次访问都向 Supabase 验证用户和管理员身份，再以用户令牌读取 RLS 保护的数据源。管理页面目前只读，尚无审核或采集操作。会话最长一小时，过期后重新登录；不保存刷新令牌。Supabase 未配置时后台拒绝访问。请在部署前使用独立测试项目和普通用户、管理员等身份验证 RLS 和会话行为。

## 官方信息服务

在 Python 虚拟环境安装 `service/requirements.txt`，然后执行 `uvicorn service.main:app`。`GET /health` 返回服务状态，`POST /sources/{source_id}/checks` 固定返回 501；不会抓取网页或发布数据。后续应先实现来源白名单、网络访问限制、版本记录、审核、失败重试和授权，再启用采集。

## 当前边界

官网自动更新尚未实现；不提供录取概率。shadcn 风格的 Button 已作为源码组件接入。数据库和管理员登录需要有 Supabase 测试环境才能端到端验证。真实信息投入使用前须核验来源和时效。

## 数据库与官网试点

前台的 `/api/programs` 使用服务端配置的 `SUPABASE_URL` 和 `SUPABASE_ANON_KEY` 读取 RLS 允许的已发布项目；点击“刷新数据库”重新读取数据库。未配置时使用虚构演示数据，连接失败会显示错误。执行两份迁移后，可人工核验并运行 `supabase/official_seed.sql` 导入 CMU MSCS 和 NUS MComp General Track 两条官网资料。该脚本只应执行一次：重复执行会产生重复记录。数据带申请周期、官网链接和 2026-11-06 人工核验日期，后续会过期；发布前应重新核对。

“刷新数据库”不等于抓取官网。目前没有定时任务、自动变更检测、采集审核或后台数据编辑，不能称为实时更新。配置 Supabase 后仍须在真实测试项目验证迁移、RLS 与数据内容。

## AI 顾问

可选设置 `DEEPSEEK_API_KEY` 和可选的 `DEEPSEEK_MODEL`，密钥仅在服务端使用。此原型限制管理员登录后使用，以减少公开滥用风险；输入的问题会发送给 DeepSeek，不应包含敏感个人数据。AI 仅提供一般规划，不接入实时来源，回答必须自行核验；此功能可能产生 API 费用。没有真实密钥时无法进行端到端验证。正式开放给其他用户之前需实现用户认证、限流、使用配额和监控。

## 官网变化检测（待配置）

`service/monitor.py` 只检查代码中列出的固定官方页面，先读取 robots.txt；不跟随重定向，无法验证访问规则时跳过。记录页面摘要，不下载保存全文。首次建立基线，后续报告可能的页面变化，变化可能来自日期、导航等无关内容，必须人工核验，绝不会自动发布招生信息。获取失败不覆盖成功基线。

在现有数据库中单独执行 `supabase/migrations/202611060004_monitor.sql` 一次；不要重复运行首次初始化脚本。GitHub Actions 的 `Official source monitor` 支持手动运行并配置每天 02:17 UTC（北京时间 10:17）执行，调度时间不保证精确且可能延迟。仅在 GitHub Actions 仓库 Secrets（不是 Vercel 公开变量，也不是前端）设置 `MONITOR_SUPABASE_URL` 和 `MONITOR_SUPABASE_SECRET_KEY`；运行账户拥有敏感数据库权限，请仅为可信私有仓库配置。未设置时任务不访问来源。管理员登录后可在后台查看最近 30 条记录；普通用户无法读取。删除或撤销密钥即可停用并应同时禁用工作流。服务商额度、网络、访问规则、调度延迟及页面结构变化可能导致漏检；这不是实时监测或官网变更的证明。

测试：`python3 -m unittest tests/test_monitor.py`。
