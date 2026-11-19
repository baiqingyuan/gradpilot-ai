# 配置与运维

## 数据库与管理员

1. 新建 Supabase 测试项目，启用 Data API。
2. 按文件名顺序执行 `supabase/migrations/` 中的 SQL。已有数据库只执行尚未应用的迁移，避免重复初始化。
3. 将项目 URL 和 anon／publishable key 填入 `.env.local` 或部署平台的 `SUPABASE_URL`、`SUPABASE_ANON_KEY`。
4. 在 Supabase Auth 创建用户，由可信管理员将该用户 UUID 加入 `public.admins.user_id`，随后访问 `/admin` 登录。

`supabase/first_setup.sql` 是早期初始化辅助脚本，不代替后续迁移。`supabase/seed.sql` 为演示数据；`supabase/official_seed.sql` 是早期官网试点数据，使用前须复核时效，重复导入可能产生重复记录。

管理员身份由服务端和 RLS 校验。生产环境需使用普通用户、管理员分别验证访问权限；模拟测试不能证明线上 RLS 配置正确。

## AI 顾问

服务端配置 `DEEPSEEK_API_KEY`，按需设置 `DEEPSEEK_MODEL`。当前接口要求管理员登录，提问内容会发送给 DeepSeek。学习背景不会自动附加到提问中。回答仅作一般规划参考；公开开放前仍需完善用户认证、限流与配额。API 使用可能产生费用。

## 官网监测与师资更新

在 GitHub 仓库 Settings → Secrets and variables → Actions 中配置：

| 类型 | 名称 | 用途 |
| --- | --- | --- |
| Secret | `MONITOR_SUPABASE_URL` | 监测任务使用的 Supabase URL |
| Secret | `MONITOR_SUPABASE_SECRET_KEY` | 采集任务专用高权限密钥 |
| Variable | `ENABLE_SUPERVISOR_REFRESH=true` | 启用已适配的师资目录更新 |
| Variable | `ENABLE_SOURCE_DISCOVERY=true` | 可选，启用待核验公告发现；先应用 candidates 迁移 |

不要把高权限密钥配置为 `NEXT_PUBLIC_*` 或写入前端代码。任务脚本内使用 `SUPABASE_SECRET_KEY`，由工作流映射上述 Secret。

工作流位于 `.github/workflows/`：

- `Official source monitor`：按配置检查固定官网页面变化，并写入监测记录；不会自动发布招生数据。
- 各校 faculty／directory refresh：按各自配置采集教师目录，并写入 `official_supervisor_snapshots`。

港大师资任务每周检查计算机科学及人工智能与数据科学两个学部，两个目录校验通过后一起写入。港大已有 8 个申请与学费页面纳入轮查，每天检查其中一个，结果可在管理员后台查阅。 港中文的计算机系师资目录每周检查，13 个项目来源页面每天轮查其中一个。 港城大的计算机科学系与数据科学系师资目录通过校验后同时刷新，8 个院系项目页轮查。返回验证页或标题不匹配时，监测保留上次有效基线。 港理工每周刷新两个院系的师资名单和研究领域关联，另轮查授课型和研究型的申请、学费共四个官方页面。 港浸会轮查教务处总表及两个研究型页面。授课型总表只比较已收录项目的学制、学费与申请日期；缺行、格式变更或重复记录矛盾会保留上次有效基线。教师资料采用官网人工核验。 岭南的每周师资更新会核对学院名单中的三个学术栏目，以及研究生院公布的个人研究兴趣。招生监测轮查总表、研究型申请和费用，以及部分独立项目的轮次与学费页面。

香港教育大学轮查研究生院和应用政策研究及教育未来学院的五个页面。数学与资讯科技学系师资暂用标注日期的人工核验资料。

修改配置后先手动运行对应任务，检查任务日志、数据库采集时间及前台载入来源。定时配置和绿色任务状态本身不足以证明数据已经刷新；未配置凭据的任务可能跳过请求。计划时间以工作流中的 UTC cron 为准，GitHub 调度可能延迟。

公开监测状态依赖 `202611100007`、`202611100008`、`202611100009` 相关迁移；API 会尝试新版函数，缺失时回退旧版。新版来源尚无记录或迁移未应用时，不应显示为检测成功。

## 常见检查

| 现象 | 优先检查 |
| --- | --- |
| 仅显示随网站发布快照 | Supabase 配置、迁移、RLS，以及数据库是否有更新的有效快照 |
| 更新资料被拒绝 | 官网结构、来源链接、分页、数量、时间或重复记录是否异常 |
| 自动更新未执行 | Actions 是否启用、Secret／Variable 是否齐全、最近任务日志 |
| 来源检测状态缺失 | 对应公开状态迁移是否应用，监测任务是否实际写入记录 |
| AI 不可用 | 管理员会话、服务端密钥、模型配置和供应商服务状态 |

停用采集时禁用相关工作流；如密钥泄露，立即在供应商处撤销并替换。

## Python 服务占位

安装 `service/requirements.txt` 后，可运行 `uvicorn service.main:app`。`GET /health` 返回状态，`POST /sources/{source_id}/checks` 返回 501。现有采集由独立脚本执行，尚未接入这个 FastAPI 接口；`COLLECTOR_URL` 目前不影响前台。
