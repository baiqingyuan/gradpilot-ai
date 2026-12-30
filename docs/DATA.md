# 数据与采集规范

这份文档说明网站的数据从哪里来、每所学校接到哪一份快照和脚本、哪些学校只有目录入口，以及以后怎样新增或更新。规范边界与原来一致：不推断录取概率，没写明的字段标为待核实，不绕过访问限制。

## 数据分四层

| 资料 | 放在哪里 | 页面怎么用 |
| --- | --- | --- |
| 院校目录 | `public/data/`，由 `scripts/assemble-catalog.mjs` 打包 | 院校搜索。目录只说明这所机构在名单里，不证明它有研究生招生资格 |
| 项目 | `data/verified-programs.json`，以及北师大、南大、上交、哈工大的目录 JSON；接口在 `app/api/programs/route.ts` | 项目探索。人工核验项目和官网目录提取项目分开标注 |
| 师资快照 | `data/` 里带来源地址和采集时间的 JSON；接口在 `app/api/supervisors/route.ts` | 导师页和院校详情。数据库里有通过校验的更新时用数据库，否则用随站快照 |
| 人工入口 | `lib/faculty-directories.ts`、`lib/institution-insights.ts`、`lib/people.ts`、`lib/radar.ts`、`app/api/official-lookup/route.ts` | 官网链接、少量人工核验教师、信息雷达。链接不是已经采集完成的名单 |

来源说明的总表在 `lib/coverage.ts`。复核记录在 `data/source-reviews.json`，只说明当时核对过哪些字段。

院校目录使用教育部 2026 年普通高校名单，以及历史 985／211 参考资料。海外目录使用 ROR v2.15 教育类机构数据。ROR 按 CC0 提供，里面可能有院系等非独立大学机构。原始来源和版本写在目录生成脚本和页面来源链接里。

前台聚焦计算机、人工智能、网络安全、大模型和相关交叉领域。用关键词筛选时，名称里看不出关联的项目可能被漏掉。仓库里保留完整的原始招生快照，页面上的条数可以少于原始条目数。

院校搜索的覆盖筛选按当前能加载的项目和师资统计。校名优先精确匹配；能够唯一识别的别名也可以匹配。同一别名被多所学校共用时，不把记录归到其中任何一所。详情区分人工核验项目、官网目录提取项目和其他已发布项目。师资按目录记录计数，同一个人可能出现在多个目录里。项目或师资读失败时，覆盖状态显示待确认。

## 规范边界

新增或更新来源时遵守下面这些边界。

1. 先确认学校官网、院系、适用年份和资料类型。本科、硕士、博士要分开，推免和统考要分开。
2. 检查 robots 和访问条件。使用固定 HTTPS 地址、限制响应大小，并保留请求间隔。验证失败或遇到访问限制时停止，不绕过。
3. 逐站适配页面。核对分页、总数、姓名、研究方向和官网链接。格式异常时停止发布。
4. 官网没有写明的费用、截止时间、方向和招生名额标为待核实。不推断录取概率。简介摘要不作研究方向。职称和导师身份保留官网原文，不能据此推断当年招生。
5. 新的解析规则要有边界测试。快照写上来源和采集时间，并更新 `lib/coverage.ts` 和对应工作流。
6. 发布前在本地验证构建、接口和必要的页面交互。自动任务是否真的跑过，要看任务日志和数据库记录，不看计划时间。

采集字段只保留公开学术资料。现有教师适配器不保存目录中的邮箱、电话等联系信息。教师名录、职称分类和研究方向都不等于当年的导师资格或招生名额。科研方向只提取明确标注的科学内容；带链接或联系信息的段落不作为方向。官网筛选属性里已经发现的职称或系名异常，保留待核实说明，不自动改写。

## 命名和检索

海外校名的中文名和简称写在 `lib/program.ts` 的 `schoolChineseAliases` 里。规范中文名放在最前面。

- 项目卡片、项目详情和院校页只显示这段规范中文名，例如「墨尔本大学」。
- 搜索仍使用整串别名。搜「墨大」或「UniMelb」仍然能找到墨尔本大学。
- 导师页的学校筛选也显示规范中文名，筛选项的值仍是原来的校名，避免把两所学校并成一所。

「The University of X」和「University of X」只在两边都已经列入这张表时才视为同一所学校。没列入的学校保持原名，不自动翻译。

## 招生目录快照

这些文件是官网目录的静态提取，不是实时名单。

| 学校 | 快照 | 解析脚本 | 内容 |
| --- | --- | --- | --- |
| 北京师范大学 | `data/bnu-masters-2027.json` | `scripts/parse_bnu_2027.py` | 2027 年硕士专业目录 |
| 南京大学 | `data/nju-masters-2027.json` | `scripts/parse_nju_admissions.py` | 2027 年硕士专业 |
| 上海交通大学 | `data/sjtu-masters-2027-recommend.json` | `scripts/parse_sjtu_recommend.py` | 2027 年校本部推免目录，不代表统考资格 |
| 哈尔滨工业大学 | `data/hit-masters-2027-exam.json` | `scripts/parse_hit_admissions.py` | 2027 年统考目录，不代表推免资格 |

其余已核验项目在 `data/verified-programs.json`，由人工维护。首页官网查询不读取这个文件，它用单独的 `data/official-lookup.json`。

院校总目录由这几个脚本生成，再由 `scripts/assemble-catalog.mjs` 打进 `public/data/`：

- `scripts/build_moe_catalog.py`：内地本科院校名单
- `scripts/build_catalog.py`：ROR 教育类机构
- `scripts/localize_catalog.mjs`：给目录补中文名

## 已接入的师资

下表是随站快照、采集脚本和工作流的对应关系。快照日期是文件里的 `retrieved_at`，不是本次文档编写时重新采集的时间。工作流是否最近成功，要看 GitHub Actions 和数据库，不看这张表。

人工核验的快照在接口里标记为 reviewed，复核提醒按 45 天计算。其余自动快照按 8 天计算。

| 学校 | 快照 | 脚本 | 工作流 | 备注 |
| --- | --- | --- | --- | --- |
| 悉尼大学 | `data/sydney-cs-faculty.json` | 无自动师资脚本 | 招生页在 `official-monitor.yml` | 人工核验子集，2026-11-23 |
| 墨尔本大学 | `data/unimelb-cis-faculty.json` | 无自动师资脚本 | 无师资刷新 | 人工核验子集，2026-11-23 |
| 新加坡科技设计大学 | `data/sutd-istd-faculty.json` | `service/sutd_faculty.py` | `sutd-faculty-refresh.yml` | 2026-11-23 |
| 新加坡管理大学 | `data/smu-scis-faculty.json` | `service/smu_faculty.py` | `smu-faculty-refresh.yml` | 2026-11-23 |
| 新加坡国立大学 | `data/nus-computing-faculty.json` | `service/nus_faculty.py` | `nus-faculty-refresh.yml` | 2026-11-23 |
| 南洋理工大学 | `data/ntu-ccds-faculty.json` | `service/ntu_faculty.py` | `ntu-faculty-refresh.yml` | 2026-11-23 |
| 澳门理工大学 | `data/mpu-fas-faculty.json` | `service/mpu_faculty.py` | `mpu-faculty-refresh.yml` | 2026-11-19 |
| 澳门城市大学 | `data/cityum-fds-faculty.json` | `service/cityu_macau_faculty.py` | `cityu-macau-faculty-refresh.yml` | 2026-11-19 |
| 澳门科技大学 | `data/must-cse-faculty.json`、`data/must-cse-supervisors.json` | `service/must_faculty.py` | `must-faculty-refresh.yml` | 教研团队和学位导师分开。工程科学系那一页没有单独快照 |
| 澳门大学 | `data/um-csc-faculty.json`、`data/um-aix-faculty.json`、`data/um-cs-phd-supervisors.json` | `service/macau_faculty.py` | `macau-faculty-refresh.yml` | 博士潜在导师表是人工核验 |
| 香港教育大学 | `data/eduhk-mit-faculty.json` | 无自动师资脚本 | 无师资刷新 | 人工核验，2026-11-19 |
| 岭南大学 | `data/lingnan-sds-faculty.json` | `service/lingnan_faculty.py` | `lingnan-faculty-refresh.yml` | 2026-11-19 |
| 香港理工大学 | `data/polyu-comp-faculty.json`、`data/polyu-dsai-faculty.json` | `service/polyu_faculty.py` | `polyu-faculty-refresh.yml` | 两个学系 |
| 香港城市大学 | `data/cityu-cs-faculty.json`、`data/cityu-ds-faculty.json` | `service/cityu_faculty.py` | `cityu-faculty-refresh.yml` | 两个学系 |
| 香港中文大学 | `data/cuhk-cse-faculty.json` | `service/cuhk_faculty.py` | `cuhk-faculty-refresh.yml` | 2026-11-18 |
| 香港大学 | `data/hku-cds-cs.json`、`data/hku-cds-ai.json` | `service/hku_faculty.py` | `hku-faculty-refresh.yml` | 计算机科学、人工智能与数据科学两个学部 |
| 香港科技大学 | `data/hkust-cse-regular.json` | `service/hkust_faculty.py` | `hkust-faculty-refresh.yml` | 只含 Regular 栏目 |
| 南方科技大学 | `data/sustech-cse-full-time.json` | `service/sustech_faculty.py` | `sustech-faculty-refresh.yml` | 2026-11-15 |
| 西北工业大学 | `data/npu-1515-faculty.json` 等六个系所文件 | `service/npu_faculty.py` | `npu-faculty-refresh.yml` | 按官网树编号分文件 |
| 北京理工大学 | `data/bit-cs-doctors.json`、`data/bit-cs-masters.json` | `service/bit_faculty.py` | `bit-faculty-refresh.yml` | 博导栏目和硕导栏目分开 |
| 中南大学 | `data/csu-computing-directory.json` | `service/csu_faculty.py` | `csu-faculty-refresh.yml` | 研究方向待核实 |
| 西安交通大学 | `data/xjtu-cs-homepages.json` | `service/xjtu_faculty.py` | `xjtu-faculty-refresh.yml` | 2026-11-15 |
| 武汉大学 | `data/whu-cs-faculty.json` | `service/whu_faculty.py` | `whu-faculty-refresh.yml` | 2026-11-15 |
| 大连理工大学 | `data/dlut-cs-roster.json` | `service/dlut_faculty.py` | `dlut-faculty-refresh.yml` | 2026-11-13 |
| 东南大学 | `data/seu-faculty-by-research.json` | `service/seu_faculty.py` | `seu-faculty-refresh.yml` | 2026-11-13 |
| 吉林大学 | `data/jlu-cs-tenure-track.json` | `service/jlu_faculty.py` | `jlu-faculty-refresh.yml` | 只含准聘长聘栏目 |
| 厦门大学 | `data/xmu-cs-js.json`、`xmu-cs-fjs.json`、`xmu-cs-zljs.json` | `service/xmu_faculty.py` | `xmu-faculty-refresh.yml` | 按职称分文件 |
| 山东大学 | `data/sdu-cs-js.json` 等五个职称文件 | `service/sdu_faculty.py` | `sdu-faculty-refresh.yml` | 2026-11-10 |
| 华中科技大学 | `data/hust-cs-highlights.json` | `service/hust_faculty.py` | `hust-highlights-refresh.yml` | 只含首页学者风采 |
| 北京航空航天大学 | `data/buaa-cs-faculty.json` | `service/buaa_faculty.py` | `buaa-faculty-refresh.yml` | 2026-11-10 |
| 南开大学 | `data/nankai-cs-professors.json`、`data/nankai-cs-associate.json` | `service/nankai_faculty.py` | `nankai-faculty-refresh.yml`、`nankai-associate-refresh.yml` | 教授和副教授分开 |
| 华东师范大学 | `data/ecnu-cs-faculty.json` | `service/ecnu_faculty.py` | `ecnu-faculty-refresh.yml` | 2026-11-10 |
| 哈尔滨工业大学 | `data/hit-cs-faculty.json`、`hit-software-faculty.json`、`hit-cyber-faculty.json`、`hit-ai-faculty.json`、`hit-lab-faculty.json` | `service/hit_faculty.py` | `hit-faculty-refresh.yml` | 前台加载这五个单位。`data/hit-editor-faculty.json` 在仓库里，聚焦视图不展示编辑部，接口没有加载它 |
| 上海大学 | `data/shu-cs-faculty.json` | `service/shu_faculty.py` | `shu-faculty-refresh.yml` | 2026-11-10 |
| 四川大学 | `data/scu-ai-faculty.json` | `service/scu_faculty.py` | `scu-faculty-refresh.yml` | 只含人工智能学院教授栏目。`lib/people.ts` 另有少量人工记录，2026-12-30 又核验了人工智能学院个人页 |
| 南京大学 | `data/nju-cs-professors.json`、`data/nju-cs-associate-list.json` | `service/nju_faculty.py` | `nju-faculty-refresh.yml`、`nju-associate-refresh.yml` | 师资队伍总入口没有单独快照，见下表 |
| 中国科学技术大学 | `data/ustc-cs-professors.json`、`data/ustc-cs-associate-professors.json` | `service/ustc_faculty.py` | `ustc-faculty-refresh.yml`、`ustc-associate-refresh.yml` | 教授地址见下一节 |
| 牛津大学 | `data/oxford-cs-faculty.json` | `service/oxford_faculty.py` | `oxford-faculty-refresh.yml` | 2026-11-07。另有高级计算机科学硕士的人工项目 |
| 剑桥大学 | `data/cambridge-cs-faculty.json` | `service/cambridge_faculty.py` | `cambridge-faculty-refresh.yml` | 有教师目录。2026-12-14 另核对了 MPhil 与 PhD 招生页 |
| 北京大学 | 随站没有快照 | `service/mentor_catalog.py` | `mentor-refresh.yml` | 只有数据库里通过校验的更新才会出现名单。`lib/people.ts` 另有少量人工记录，2026-12-30 又核验了计算机学院个人页 |

## 只有目录入口 / 待核实

这些链接出现在导师页和院校详情里，并标成「只有目录入口 / 待核实」。没有对应的自动名单。访问被拒绝或出现验证页时，保持这个状态，不绕过限制，也不补写教师姓名。

| 学校 | 入口 | 上次检查 | 原因 | 项目那边有什么 |
| --- | --- | --- | --- | --- |
| 北京邮电大学 | `https://scs.bupt.edu.cn/` | 2026-12-22 | 再次访问仍返回 HTTP 412 | 没有已收录项目 |
| 重庆大学 | `https://cs.cqu.edu.cn/szdw/bdsd.htm` | 2026-12-22 | 再次访问仍返回 HTTP 412 | 没有已收录项目 |
| 中山大学 | `https://cse.sysu.edu.cn/faculty` | 2026-12-22 | 访问规则文件返回 HTTP 403，未继续请求师资页 | 已有计算机学院推免项目，师资名单未接入 |
| 电子科技大学 | `https://www.scse.uestc.edu.cn/` | 2026-12-22 | 返回 HTTP 202，正文是脚本验证页，未绕过 | 研招目录和通知栏目另有入口，教师名单未接入 |
| 西安电子科技大学 | `https://cs.xidian.edu.cn/szdw/dsjs.htm` | 2026-12-22 | 读取访问规则时连接被关闭，未继续请求师资页 | 没有已收录项目 |
| 香港浸会大学 | `https://scholars.hkbu.edu.hk/en/organisations/department-of-computer-science/persons/` | 2026-11-19 | 自动请求没有得到有效目录 | 已有项目。站内部分个人资料是人工核验，不是完整名单 |
| 浙江大学 | 计算机学院 2026 年 1 月导师信息表 PDF | 2026-11-10 | 只保留 PDF 入口，未提取名单 | 没有随站教师快照 |
| 复旦大学 | `https://cs.fudan.edu.cn/50021/list.htm` | 2026-11-07 | 官网标注为存档，未接入自动名单 | 没有随站教师快照 |
| 南京大学 | `https://cs.nju.edu.cn/1651/listm.htm` | 2026-11-07 | 这个总入口没有单独快照 | 教授目录和副教授栏目已有快照 |
| 澳门科技大学 | 工程科学系学位导师页 | 2026-11-19 | 这一页没有单独快照 | 学院教研团队和学位导师已有快照 |

## 中国科大教授目录的两个地址

2026-12-14 打开了官网，并先看了 robots.txt。两个地址是同一「教授」栏目（栏目号 23235），标题都是「教授」，32 个人员标识和顺序一致：

| 地址 | 页面 | 分页 |
| --- | --- | --- |
| `https://cs.ustc.edu.cn/js_23235/listm1.htm` | 前台用的手机版 | 每页 14 人，共 3 页：`listm1.htm`、`listm2.htm`、`listm3.htm` |
| `https://cs.ustc.edu.cn/js_23235/list.psp` | 采集脚本和快照用的桌面版。`list.htm` 的第一页与它相同 | 加上 `list2.htm` 共 2 页、32 人 |

采集地址仍用 `list.psp`，不改成 `listm1.htm`。现场名单与 `data/ustc-cs-professors.json`（2026-11-07）一致，所以没有重写快照，也没有改采集时间。覆盖清单的日期仍是快照日期 2026-11-07。前台「入口检查」改为 2026-12-14，只表示这次核对了两个地址。

副教授目录在 2026-12-14 用采集脚本重新打开了 `https://cs.ustc.edu.cn/fjs_23239/list.htm` 和 `list2.htm`。现场 36 人，姓名、主页和研究方向与 `data/ustc-cs-associate-professors.json`（2026-11-07）一致，所以没有重写快照，采集时间保持不变。覆盖清单的日期仍是快照日期 2026-11-07。前台「入口检查」改为 2026-12-14，只表示这次核对过这两个地址。

## 剑桥大学招生项目

教师目录仍是 `data/cambridge-cs-faculty.json`，61 条，采集于 2026-11-10，含官网标注的荣休人员。这次没有重写这份快照。

2026-12-14 从计算机系首页 `https://www.cst.cam.ac.uk/` 进入招生栏目，并打开了下面两页。课程名称和学位按页面标题和正文记录。这两页没有写出学费金额，标为待核实。

| 项目 | 学位 | 链接 | 核验 |
| --- | --- | --- | --- |
| MPhil in Advanced Computer Science | 硕士 | `https://www.cst.cam.ac.uk/admissions/acs/` | 2026-12-14 |
| PhD in Computer Science | 博士 | `https://www.cst.cam.ac.uk/admissions/phd/` | 2026-12-14 |

导师页不再标「有教师目录，尚无招生项目」。

## 官网查询

首页查询读取 `data/official-lookup.json`，接口在 `app/api/official-lookup/route.ts`。点击查询不会访问官网。要追加一条，先打开官网，确认课程名称、学位和链接，再在这个 JSON 里加一行，并写下 `verifiedAt`。不能从旧快照推断。

牛津大学那条仍是 2026-11-06：这次 `robots.txt` 返回 HTTP 403，没有打开课程页。卡内基梅隆和新加坡国立的申请页在 2026-12-14 重新打开过。卡内基梅隆页面写明计算机科学硕士申请已于 2026-12-09 美国东部时间 15:00 关闭，并将于 2027 年秋季重新开放，对应 2028 年秋季入学；已关闭的一轮没有写明入学年份。其余新增链接都是 2026-12-14 打开后写入的，完整列表以 JSON 为准。

2026-12-14 又打开了一批已经收录、但之前不在这份查询里的官方页面。放进查询的名称都来自页面标题或正文标题，不是从旧快照推断的。南开大学、广州大学、华北电力大学是学院推免通知或办法。北京师范大学、南京大学、哈尔滨工业大学、上海交通大学是硕士招生目录或推免目录，不是单一专业。新加坡管理大学放进查询的是页面标题「Master of Science in Computing」。伊利诺伊大学厄巴纳香槟分校放进查询的是「M.S. Program」和「Master of Computer Science in Urbana-Champaign」；前者页面正文写明该硕士含 28 个课程学分和 4 个论文学分，并可计入计算机科学博士，页面标题本身没有写「Computer Science」。澳门理工大学内地研究生课程页的「资讯科技范畴」列出了 6 个学位课程名称，查询里各记一条，链接都是这一页。

下面这些页面这次仍没有放进查询。斯坦福大学硕士栏目的标题是「Academics | Master's Program」，正文没有写明单一学位名称。普渡大学打开的是「Master's Program」，同一页包含论文和非论文安排。伊利诺伊大学的申请截止日期页、加利福尼亚大学洛杉矶分校的研究生申请要求页，标题都没有写明单一学位。得克萨斯大学奥斯汀分校的申请页标题是「Apply to Graduate Computer Science Programs」，研究生学位页标题是「Professional Degrees」和「Research Degrees」，都不是单一学位。新加坡管理大学商业信息技术硕士页返回的是没有可读标题的访问校验页，计算学院的同名地址又跳回该页，没有绕过。墨尔本大学、莫纳什大学和中山大学招生页的访问规则文件返回 HTTP 403。东南大学招生目录的访问规则返回 HTTP 302，没有继续请求正文。香港教育大学的 TLS 握手因旧式重协商被拒绝。北京交通大学的证书校验失败。南京大学目录页第一次握手超时，重试后打开，已按上面的目录标题写入。

康奈尔大学放进查询的是页面标题「Master's in Computer Science」，链接是 `https://www.cs.cornell.edu/masters-engineering-computer-science`。多伦多大学放进查询的是页面标题里的 MScAC。

2026-12-15 又打开了一批国内推免或招生目录，以及港新授课型硕士页。写进查询的名称用的是当天页面标题或正文标题。清华大学正文标题是「清华大学2027年硕士研究生招生专业目录_推荐免试」。北京大学是「北京大学计算机学院2027年研究生招生指南」。复旦大学是「复旦大学计算与智能创新学院2027年推免生招生选拔（第三轮）工作通知」。武汉大学有两页：「计算机学院2027年接收优秀应届本科毕业生免试攻读研究生工作实施细则」和「计算机学院关于接收2027年推免生预报名的通知」。华中科技大学是「计算机科学与技术学院2027年推荐免试攻读硕士研究生工作方案及加分细则」，这是学院自己的推免方案。电子科技大学正文标题是「电子科技大学2027年招收攻读硕士学位研究生专业目录」。北京航空航天大学是「北航计算机学院接收推荐免试攻读2027年研究生（含博士）工作方案」。同济大学是「同济大学2027年接收推荐免试研究生（含直接攻博）预报名通知」。四川大学页面标题是「硕士接收推免生专业目录」，页内标题是「推免（硕士/直博生）专业目录查询」，查询里用页面标题。香港中文大学是「Master of Science in Artificial Intelligence」。香港城市大学是「Master of Science in Artificial Intelligence」。香港理工大学新增「Master of Science in Cybersecurity」和「Master of Science in Agentic AI Systems」。新加坡国立大学正文标题是「Master of Computing in Artificial Intelligence」。南洋理工大学是「Master of Science in Data Science (MSDS)」和「Master of Computing In Applied AI (MCAAI)」。完整列表以 JSON 为准，核验日期都是 2026-12-15。

下面这些页面这次没有写入。中山大学计算机学院推免页的访问规则返回 HTTP 403，没有继续打开正文。浙江大学计算机学院读取访问规则时 TLS 连接中断，没有继续打开首页。西安电子科技大学计算机学院读取访问规则时连接被关闭，没有继续打开。北京邮电大学计算机学院首页返回 HTTP 412；`yz.bupt.edu.cn` 无法解析。厦门大学计算机系硕士生栏目能打开，标题是「硕士生」，可见条目是 2018 至 2020 年的复试和拟录取通知，没有 2027 年推免或招生目录。香港大学人工智能硕士申请页的标题只是 Admissions，跟进后的项目地址没有可读标题。香港科技大学大数据科技和资讯科技两页的标题都是 Program & Course Catalog，没有正文标题；描述元数据里有学位全称，页面主体由脚本渲染，这次不把元数据当成已核对标题。华中科技大学研究生教育栏目里看到的接收通知是 2023 年的。四川大学教务处推免栏目能打开，里面是 2014 至 2018 年的历史通知。复旦招生栏目里的复试名单和拟录取名单没有写入。

2026-12-22 重新打开了查询里当时能访问的官方页面。能打开且标题仍可读的条目，核验日期改为 2026-12-22。牛津大学、伦敦大学学院机器学习硕士、多伦多大学 MScAC 的访问规则或页面返回 HTTP 403，没有打开正文，日期保持原样。电子科技大学研招目录的访问规则页像验证页，没有继续打开。卡内基梅隆招生页再次写明计算机科学硕士申请已于 2026-12-09 美国东部时间 15:00 关闭，并将于 2027 年秋季重新开放，对应 2028 年秋季入学。斯坦福大学截止日期页标题是「Graduate Application Deadlines」，硕士申请截止日期仍是 2026年12月8日，入学季度写秋季，表格没有写入学年份。新加坡国立大学计算硕士申请页写明 2027 年 8 月入学、2027年1月31日截止。普渡大学申请步骤页写明 2027 年秋季截止 2026年12月1日。

这次新写入查询的名称都来自当天打开的页面标题或正文标题。斯坦福大学是「Graduate Application Deadlines」。北京交通大学是「计算机科学与技术学院2027年接收推荐免试硕士研究生（含直博生）预报名的通知」。帝国理工学院是「Artificial Intelligence MSc」。新加坡国立大学博士申请页正文标题是「PhD (by Research): Application Information」。普渡大学是「Application Steps and Process」。香港科技大学大数据科技页的 HTML 标题仍是「Program & Course Catalog」，正文标题是「Master of Science Program in Big Data Technology」，查询里用正文标题。

下面这些页面这次没有写入。墨尔本大学和莫纳什大学的访问规则返回 HTTP 403。浙江大学、北京理工大学、南方科技大学读取访问规则时 TLS 连接中断。西安交通大学计算机学院证书主机名不匹配。中山大学计算机学院推免页访问规则返回 HTTP 403。伦敦大学学院计算机科学硕士页返回 HTTP 403。香港大学人工智能硕士申请页标题仍只是 Admissions。加利福尼亚大学洛杉矶分校页标题是「Graduate Application Requirements」，得克萨斯大学奥斯汀分校页标题是「Apply to Graduate Computer Science Programs」，都不是单一学位。中国科大计算机学院首页能打开，但不是招生目录或单一项目页。北京邮电大学、重庆大学仍是 HTTP 412。电子科技大学计算机学院仍是 HTTP 202 验证页。西安电子科技大学读取访问规则时连接被关闭。

2026-12-22 又打开了一批学院首页、招生栏目和海外项目页。写进查询的名称用的是当天页面标题或正文标题。中国人民大学高瓴人工智能学院的学术型硕士、专业学位硕士和学术型博士栏目，当时列出的是 2026 年通知，没有写成 2027 年项目。华南理工大学计算机学院硕士招生栏目能打开，2027 年推免拟录取公示没有写专业名称，所以只进查询，不写成单一专业项目。山东大学计算机学院硕士研究生页写明学术型硕士和计算机技术专业型硕士学位点，截止日期和费用待核实，已写入项目。佐治亚理工学院计算机科学硕士页写明次年秋季入学截止 2 月 1 日，没有写年份。华盛顿大学 Allen School 写明目前没有独立全日制硕士，并列出全日制博士和非全日制 Professional Master's Program。洛桑联邦理工学院计算机科学硕士页写明英语授课和 120 ECTS。多伦多大学计算机科学 MSc 页写明 2027 年秋季申请已于 2026年12月1日关闭，国际申请者不被考虑该项目。不列颠哥伦比亚大学写明 MSc 和 PhD 申请 9 月 15 日开放、12 月 15 日截止，没有写年份。慕尼黑工业大学 Master Informatics 页写明冬季和夏季申请窗口，没有写年份，也没有写出学费金额。香港科技大学资讯科技硕士目录页正文标题是「Master of Science Program in Information Technology」。新加坡国立大学计算硕士计算机科学方向页再次核对，2027 年 8 月入学、2027年1月31日截止。完整列表以 JSON 为准。

下面这些页面这次没有写入项目或查询。东南大学 2027 年硕士目录的访问规则像验证页，没有继续打开。华东师范大学计算机学院返回 HTTP 412。西安交通大学计算机学院证书主机名仍不匹配。四川大学计算机学院返回 HTTP 202。香港中文大学原先的计算机科学硕士地址返回 404。苏黎世联邦理工学院打开的是硕士项目总览，不是单一学位页。东京大学计算机科学页是学部介绍，没有招生截止日期。KAIST 打开的是学部首页，没有单一学位名称。吉林大学研究生招生栏目能打开，但页面没有列出当年通知。大连理工大学招生信息栏目当时只有 2025 年夏令营通知。中南大学通知公告栏目能打开，但不是招生目录。

2026-12-25 再次打开了一批已有入口，以及清华推免目录的院系页、复旦第三轮通知附件。能打开且标题可读的查询条目，核验日期改为 2026-12-25。信息雷达里当时能打开的 12 个来源也改成这一天。

这次写入项目的，只用来自当天打开页面或附件的专业名称。武汉大学计算机学院实施细则列出计算机科学与技术、软件工程、智能科学与技术、计算机技术、电子信息，并区分硕士推免和直博。复旦大学计算与智能创新学院第三轮附件写明电子信息及四个人研究方向、计划招收人数，报名截止 2026年10月12日上午9:00；这是第三轮，不是全年目录。清华大学 2027 年推免目录里，计算机科学与技术系、软件学院、网络科学与网络空间研究院、交叉信息研究院分别列出了专业学位方向。人工智能学院该目录页显示暂无数据，没有写成项目。官网没写的截止日期和费用留待核实。

下面这些页面这次没有写成项目。北京大学计算机学院 2027 年研究生招生指南能打开，但正文没有列出专业代码或截止日期。华中科技大学和北京航空航天大学的通知正文写「见附件」，附件下载页要求验证码，没有绕过。同济大学预报名通知能打开标题，正文没有列出计算机相关专业。四川大学推免目录是查询页，没有直接列出专业。电子科技大学 2027 年目录页几乎只有标题。中国人民大学高瓴人工智能学院栏目仍是 2026 年通知。华南理工大学硕士招生栏目仍没有把 2027 年专业名称写成可收录项目。吉林大学研究生招生栏目仍显示 0 条。

2026-12-25 又打开了一批尚未写成项目的学院页。湖南大学计算机学院 2027 年推免预报名通知列出直博和硕士的信息与通信工程、计算机科学与技术、电子信息，以及电子信息下的计算机技术、软件工程、通信工程、人工智能、大数据技术与工程。通知写明具体专业以公布的 2027 年推免目录为准，没有把单一日期写成申请截止，费用待核实。厦门大学信息学院 2027 年港澳台研究生招生选拔办法列出计算机科学与技术系、人工智能系、软件工程系的硕士和博士专业；这是港澳台招生，不是内地推免目录。报名时间以教育部公布为准。同一学院的内地推免预报名通知能打开，但正文没有列出专业名称，只进查询。

下面这些页面这次没有写成项目。上海大学计算机学院复试安排写明接收专业以 2027 年硕士目录为准。东南大学计算机学院报名通知能打开标题，正文没有可读专业表。中国科学技术大学 2027 年推免办法写明专业见待公布目录；计算机学院科学营通知列出学院现有专业 0812 和 0854，但这是科学营通知，不是当年推免目录。麻省理工学院 EECS 研究生项目页能打开，正文没有单一学位的截止日期。浙江大学计算机学院、西安交通大学计算机学院、北京理工大学计算机学院读取访问规则时 TLS 中断或证书主机名不匹配。兰州大学信息科学与工程学院通知返回 HTTP 412。加州大学伯克利分校 EECS 的访问规则返回 HTTP 403。这些都没有绕过。

2026-12-30 又打开了一批覆盖偏薄的学院页和海外项目页。写入项目的，只用来自当天打开页面或附件的名称和字段。北京理工大学计算机学院 2027 年推免通知列出智能数字表演和软件工程，报名截止写明 9月19日中午12点，没有列出专业代码。中南大学计算机学院通知附件列出计算机科学与技术、低空技术与工程和电子信息，网上报名截止 2026年9月10日；低空技术与工程不在当前聚焦范围，没有写成项目。西北工业大学计算机学院 2027 年申请-考核博士实施方案列出计算机科学与技术、软件工程、计算机技术、人工智能等专业；邮寄日期没有写年份，没有填作申请截止。滑铁卢大学 MMath Computer Science 页列出分学期截止日期，没有写年份。苏黎世联邦理工学院计算机科学硕士页写明英语授课和 120 ECTS，申请日期页写明国际学士申请截止 2026年11月30日 11:59 CET。哥伦比亚大学计算机科学硕士招生页列出秋季优先截止 1月15日、最终截止 2月15日，没有写年份。帝国理工学院 Computing MSc 页写明 2027年10月入学、转换类背景要求和分轮截止日期。香港中文大学计算机科学理学硕士研究生院页再次核对，申请截止仍是 2027年1月31日。康奈尔大学计算机科学硕士项目页再次核对，仍写明接受 2027 年秋季申请。官网没写的费用继续标待核实。

下面这些页面这次没有写成项目。北京理工大学计算机学院页面在采集环境里读取时出现 TLS 中断，随后用同一 HTTPS 地址打开了正文。哈尔滨工业大学研招网 2027 年推免通知和计算学部 2027 年博士方案能打开，但没有列出计算学部当年推免专业名称。同济大学预报名通知仍只有标题和发布信息。华南理工大学硕士招生栏目仍没有列出 2027 年专业名称。天津大学、大连理工大学、南开大学已有项目页这次能打开，没有改写原记录。西安电子科技大学计算机学院读取访问规则时连接被关闭，没有继续当作已核验来源。北京邮电大学计算机学院返回 HTTP 412。多伦多大学 MScAC 的访问规则返回 HTTP 403。密歇根大学 CSE 招生页返回 HTTP 403 和验证页。香港科技大学原先猜测的计算机科学硕士目录地址返回 404。这些都没有绕过。

2026-12-30 又打开了一批覆盖偏薄的院校页。写入项目的，只用来自当天打开页面或附件的名称和字段。重庆大学研招网计算机学院、大数据与软件学院 2027 年硕士目录列出计算机科学与技术、计算机技术和软件工程，并区分推免与统考计划人数。东北大学 2027 年硕士目录列出计算机科学与工程学院的计算机科学与技术、计算机技术、人工智能、智能科学与技术，以及软件学院的软件工程。伦敦国王学院 Advanced Computing MSc 和 Artificial Intelligence MSc 费用页列出 2027/28 学费。代尔夫特理工大学计算机科学硕士页写明英语授课和 120 EC。纽约大学 MSCS 页列出学分和截止月份。加州大学圣地亚哥分校 CSE 招生页写明 Fall 2027 申请截止 2026年12月16日 11:59 PST。宾夕法尼亚大学 CIS MSE 招生页写明常规截止 2027年2月1日，面向 Fall 2027。布朗大学计算机科学硕士页列出春、秋季截止日期。官网没写的费用继续标待核实。南京大学 2027 年硕士目录附件当天重新打开，计算机相关专业仍由原目录快照提供，没有另写重复项目。

下面这些页面这次没有写成项目。浙江大学计算机学院和软件学院读取访问规则时 TLS 中断。东北大学计算机学院 `www` 主机证书主机名不匹配，不带 `www` 的地址打开的是邮件系统。重庆大学计算机学院首页返回 HTTP 412。电子科技大学计算机学院返回 HTTP 202 验证页。香港城市大学研究生院项目页返回访问校验页。吉林大学推免目录附件下载页要求验证码。南京大学计算机学院推免细则 PDF 没有列出专业名称。东南大学计算机学院报名通知 PDF 没有列出专业表。这些都没有绕过。信息雷达里当天能打开的来源，核验日期改为 2026-12-30。北京理工大学计算机学院这次读取访问规则时 TLS 中断，雷达日期保持上次记录。

2026-12-30 又打开了一批计算机学院师资名录和个人主页，并补了覆盖偏薄的海外项目。人工核验导师只记录当天页面写明的姓名、院系或职称、研究方向和可打开的主页，核验日期都是 2026-12-30。新增记录覆盖清华大学、北京大学、四川大学人工智能学院、上海交通大学、苏黎世联邦理工学院、帝国理工学院、伦敦国王学院、加州大学圣地亚哥分校、纽约大学和卡内基梅隆大学。南京大学、中国科学技术大学、香港大学、香港中文大学和新加坡国立大学的师资目录当天能打开，站内已有随站快照，没有另写重复名单。苏黎世联邦理工学院个人页正文由脚本渲染，职称和方向取自当天打开的教授名录。伦敦国王学院 Martin Albrecht 的研究兴趣第三条在官网原文里就是 “Cryptography outside the tam”，按页面原文收录。

这次写入项目的，只用来自当天打开页面的名称和字段。曼彻斯特大学人工智能、网络安全和机器学习硕士列出 2027 年四轮申请节点和国际生学费 £41,400。爱丁堡大学 Computer Science MSc 写明 2027 年 9 月入学，两轮截止日期是 3 月 31 日和 5 月 31 日；费用页没有读出金额。新南威尔士大学信息技术硕士列出 2027 年指示性学费。得克萨斯大学奥斯汀分校校内计算机硕士写明论文和课程两种路径；在线硕士总学费 $10,000，秋季优先截止 March 15、最终截止 April 15。伊利诺伊大学厄巴纳香槟分校计算机科学博士截止日期页列出 December 15，没有写年份。佐治亚理工学院计算机科学博士页没有写申请截止日期；OMSCS 秋季截止 March 1、春季截止 August 15，没有写年份。华盛顿大学 Professional Master's Program 招生页列出三轮截止日期，没有写 GRE。

下面这些页面这次没有写成新项目或新导师。四川大学计算机学院首页返回 HTTP 202 验证页，没有绕过；人工智能学院个人页可以打开。爱丁堡大学 2027 年课程费用页没有读出学费金额。悉尼大学和南洋理工大学已有项目或师资快照，这次没有另补重复条目。

## 更新与时效

- 页面变化检测只提供复核线索。导航、脚本或其他无关变化也可能触发提示。
- 项目关键字段变更后，要核验再改资料。复核记录只说明所列字段的核对结果。
- 教师快照的来源、格式、时间或数量异常时，前台保留其他有效版本并提示。这些检查不能保证没有遗漏。
- 「已加载师资来源与时效」反映的是当前选用的数据，并区分网站快照、数据库快照和人工核验目录。它不证明最近的定时任务成功。
- 自动教师资料超过 8 天、人工教师资料超过 45 天会显示复核提醒。这描述的是资料年龄，不证明官网已经发生变化。
- 2026 年 11 月的自动快照会触发 8 天提醒。人工核验是否触发 45 天提醒，取决于该条记录自己的核验日期。2026-12-14 这次没有重写师资快照。中国科大教授名单与 2026-11-07 的快照一致，所以采集时间保持不变。

悉尼大学的授课型校级申请日历、学院费用区间和研究型 RTP 奖学金轮次分别标注。7 个官网来源按每天 2 个轮查，比较正文变化；师资是人工核验子集。

## 怎样新增一所学校

1. 写下学校官网、院系、学位、推免或统考，以及适用年份。
2. 检查 robots 和访问结果。如果返回 403、412 或验证页，只在 `lib/faculty-directories.ts` 增加一条 `listing: 'entry-only'` 的入口，在 `lib/coverage.ts` 写明原因，并更新上面的「只有目录入口」表。不要写采集脚本，不要填教师姓名。
3. 如果页面可以正常采集，再增加 `service/` 脚本、`tests/test_*.py`、`data/` 快照、`.github/workflows/` 工作流，以及 `app/api/supervisors/route.ts` 里的来源配置。快照必须带 `source_url` 和 `retrieved_at`。
4. 招生项目放进 `data/verified-programs.json`，或为整本目录单独写解析脚本和快照。官网没写的字段留空或标待核实。
5. 需要中文检索时，把规范中文名放在 `schoolChineseAliases` 的最前面，简称接在后面。不要为了页面好看删掉简称，搜索依赖整串文字。
6. 跑文末的本地检查。发布后核对线上结果。定时任务要另外看实际运行记录。

## 怎样更新一份已有数据

1. 找到上表里的脚本、快照和工作流，只改这一所学校。
2. 重新采集或人工核对后，一起改快照时间、`lib/coverage.ts` 的日期和 `lib/faculty-directories.ts` 的 `checked`。三处日期不要各写各的。
3. 页面结构变了就停止发布。先让测试在新页面上失败，再改解析。不要用猜测补上缺失字段。
4. 目录入口和脚本地址不一致时，两处都保留，并标待核实，直到打开官网确认。中国科大教授目录已在 2026-12-14 确认是同一栏目的手机版和桌面版，采集地址仍用 `list.psp`。
5. 不把密钥写进快照、脚本或文档。

当前覆盖仍不完整。新增学校和修复来源时更新本文件的表格，不要把过程记进 README。
