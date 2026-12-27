# FOOTBALL NEXUS · Genesis Update（第一阶段）开发报告

> 当前版本 **0.14.1**（存档格式 v4）。更新公告：游戏主菜单 → 更新公告。

> Build. Command. Conquer. —— 版本 `0.1.0-genesis`，存档格式 v1

## 一、游戏启动方式

- **直接游玩**：[打开 FOOTBALL NEXUS 网页](https://stepono927.github.io/stepOnO927-football-nexus/)，输入邮箱验证码登录。
- **账号与云存档**：同一个账号可以跨设备继续。首次登录和首次读取存档需要联网。已经读取过的生涯可在当前浏览器断网继续，之后自动同步。
- **升级自旧版**：登录前的浏览器存档仍留在原浏览器。旧存档没有账号归属，新版不会把它们自动绑定给登录者。
- **部署配置**：[邮箱与云存档](supabase/README.md)。
- **从源码构建**：`node build.js`（按 `build-order.json` 将源码打包为 `dist/index.html`，构建时逐个做语法检查）。
- **运行测试**：
  ```bash
  node tests/run.js                 # 逻辑层验收（约 2.5 分钟）
  node --expose-gc tests/perf.js 6  # 性能测试（6 个赛季）
  python3 tests/browser.py http://localhost:8765/index.html   # 浏览器端验收（需 Playwright + Chrome）
  ```

### 独立单文件版

**[下载离线版 · GitHub Actions](https://github.com/stepOnO927/stepOnO927-football-nexus/actions/workflows/pages.yml)**

登录 GitHub，选择对应分支和提交的成功运行，在摘要的 Artifacts 中下载 `football-nexus-offline`（保留 30 天）。解压 ZIP，用浏览器直接打开 `football-nexus.html`。请保留文件位置并使用同一浏览器配置继续游戏。`matchday-preview` 是网页版预览。

每次 PR、主分支推送或手动运行时，CI 会在 Chromium 和 WebKit 中断开网络访问，验证本地启动、七张头像图集、建档读档和手机比赛操作。通过后才上传单个 HTML，运行摘要提供下载链接和解压后 HTML 的 SHA-256 校验值。

在不含 Supabase 环境变量的工作目录执行 `NEXUS_REQUIRE_AUTH=0 node build.js --portable`。用浏览器直接打开 `local-build/football-nexus.html`，可新建本地生涯。需要 JavaScript 和 IndexedDB，手机文件预览器可能无法运行。七张原创头像图集随文件提供，在线图片在断网时沿用游戏的替代图。

单文件版单独使用本机存档库，不读取官网账号或同步到云端。复制 HTML 不会复制进度。清理浏览器数据可能导致进度丢失。官网构建与单文件构建使用不同的输出目录。

```sh
python3 tests/portable.py
MATCH_PORTABLE=1 python3 tests/mobile-match-touch.py
MATCH_BROWSER=webkit python3 tests/portable.py
MATCH_BROWSER=webkit MATCH_PORTABLE=1 python3 tests/mobile-match-touch.py
```

## 0.10.1 · The World Repairs

- 后台比赛真实出场时间、换人、红牌、伤病及战术倾向；不足规模的欧洲地区联赛合并为明确标注的跨国地区赛制，旧赛季不重写。
- 青年发展联赛（U19五人制）、海外学院、科研科技树、财政公平审查、全场实际轨迹、模拟球迷社区。赛季推进支持 Worker，失败回退主线程。
- 正式发布产物由 `node build.js` 生成，`dist/` 不再提交旧构建，Pages 自动构建并发布。真实云存档仍需活动的 Supabase 项目和 SMTP 验收；未启用配置时继续使用浏览器存档。
- [修复与验收范围](docs/REPAIR_0101.md)。

## 0.6.3 · Complete World
- 降低自动犯规和停赛频率；真实市场新增132名球员（新经典生涯）；80家历史赛季档案俱乐部和70家国脚历史混编俱乐部。
- 手机新增采购、地产、航空、酒店、员工任务、通讯录和资源诊断；手机支持锁屏、搜索和最近应用。经典国家队可选择历史名单。
- 保留旧存档及32队欧冠；旧分支只做兼容移植，不整体覆盖。
- [迁移与验收说明](docs/COMPLETE_WORLD_063.md)。

## Theychat AI 与邮件

### 本机真实对话验收（Node 22+）

先启动 Ollama，运行 `ollama list` 确认本地模型标签。在仓库根目录执行以下 PowerShell 命令。

```powershell
$env:NEXUS_LOCAL_MODEL = 'qwen3:4b'
node tests/theychat-local.js
```

脚本用临时生涯向受伤球员提问、追问，再切换到主教练。它检查实际生成的 token、两周伤期、上下文、联系人隔离和最终入聊内容。只有 `LIVE PASS` 表示三轮通过。请结合逐轮耗时和对白人工复核回答是否自然、切题。连接失败、缺少模型或被规则回复替换时会以非零状态退出。脚本不会下载模型或修改存档。

- `node tests/theychat-local.js --fixture` 仅用固定回复检查流程，CI 不运行本机模型。
- `node tests/local-ai-model.js` 另测四封邮件和单轮聊天。
- Node 测试不覆盖浏览器权限。官网还需在 AI 引擎中选中同一模型，发消息并追问，两次均确认显示对应的 Ollama 模型名和「生成回复」。


- 进入俱乐部手机的 Theychat，打开「AI 引擎」。浏览器若提供支持中文的设备端模型，可以点「准备浏览器 AI」。
- 如使用本机 Ollama，先安装任意支持聊天的 Ollama 模型（旧配置默认 `qwen3:4b`）。让 Ollama 允许官网来源 `https://stepono927.github.io` 后，再在游戏中打开「AI 引擎」，刷新已安装模型并选择，或手动填写准确的模型标签。选择会自动启用 Ollama 并保存在当前浏览器。聊天会优先请求本机服务。
- 对话界面会显示实际使用的引擎。邮件里的「AI 读信」能总结条款和起草回信。已读和处理标记分开保存。

## 离线游玩

- 网页版：联网登录并读一次要离线玩的生涯，点「离线游玩」，等到显示「离线缓存已就绪」。之后断网仍可用同一浏览器打开原网址继续该存档。清理网站数据后需重新缓存。
- 训练、比赛、经营、游戏内购物和基础 Theychat 在本地运行。断网时，网图使用游戏的示意图，在线版本检查暂停。
- 浏览器离线缓存使用 HTTPS 或本地主机。自行托管时同时发布 `dist/index.html` 与 `dist/sw.js`。

## 0.5.0 UPDATE VI：历史球队与比赛控制（2026-12-03）

- 巴萨提供梦二、2009 和 MSN 三套开局。另加入曼城三冠王、2019–20 利物浦、2013–14 马竞和 2015–16 莱斯特城阵容。
- 球场支持鼠标和触控画线传球及直塞。站立抢断按距离、角度和失位状态判断。双方 AI 考虑更多传球落点、短名单两步前瞻和空间控制。
- 洲际冠军联赛为游戏内简化欧战，包含小组积分和淘汰赛。新建世界可选择西班牙联赛体系（14 队双循环，真实历史球队和原创球队混编）。已有生涯在下个赛季生成洲际赛事。
- 独立点球大战支持手动主罚与对 AI 的手动扑救，可在主菜单直接进入。
- Footloop 新增 18 个原创商品，提供按球员和场地选鞋。原有球鞋实物照片与署名继续可用。
- 专项回归：`node tests/update-vi.js`。

## 0.4.0 UPDATE V：THE FOOTBALL UNIVERSE（2026-12-03）

报告与已知问题：[`docs/UPDATE_V.md`](docs/UPDATE_V.md)

* **FOOTLOOP** 球鞋购物 App（16 页）：真实品牌真实型号 + 12 个原创品牌 + 奇葩商品；下单扣款→配送→入库→穿戴；装备加成只在比赛中临时生效、脱下即恢复，鞋底/场地/天气/耐久/特殊效果进入比赛引擎；不能叠加。商品图为标注过的示意图，不使用未经核实的真实照片。
* **NATIONAL LEGACY** 国家队生涯（独立存档）：61 个国家/地区、按资格征召、青年国家队、双重国籍、世界杯/洲际杯/欧国联等国际赛事（架空简化赛制）、14 项发展建设、支持机构任务与国家事件。
* 个人生涯与足球集团（个人财富与俱乐部资金分开）、特殊拍卖、人物关系网络、年度颁奖典礼、技能进化、11 个虚拟网站、12 款小游戏。
* 存档格式 v3（自动备份 + 迁移，只添加不修改）。

## 0.3.0 HOTFIX：转会市场革命 + 存档版本系统（2026-12-03）

报告：[`docs/MARKET_HOTFIX.md`](docs/MARKET_HOTFIX.md)　存档兼容规范（强制）：[`docs/SAVE_COMPAT.md`](docs/SAVE_COMPAT.md)

* 找到市场缺好球员的真实原因：世界里 90+ 只有约 24 人、95+ 只有 2 人；“声望+25<评分”硬性拒签让低级别球会签不到任何 45 分以上的球员；没有市场事件；免签不花钱、工资也不检查。
* 可接触人才池按 1/3/8/28/40/20% 补足且各位置均衡；动态市场（弃将、清仓、求转会、租借分担工资、经纪人推荐、青训、传奇谢幕、窗口特价、机会事件）；12 个市场分类、12 种排序、只看“预算内且愿意”；紧急引援；可解释的要价与加盟意愿。
* 原创 85+ 球星有专属技能/动机/履历；新增 41 个已核对来源的真实年代版本。
* 存档格式 v2：读取旧存档自动备份→迁移→校验（资金/阵容/合同/进度/历史不变，否则拒绝迁移并保留原档），可从备份恢复；新版本提示（保存并立即更新 / 稍后），带版本参数加载绕过缓存；更新公告与版本历史；部署前用旧版本生成的真实存档跑兼容测试。
* NEXUS 手机（8 个 App）+ 灵动岛通知；客场交通与酒店（影响体能/士气/支出）。

## 第五轮更新：TOTAL CONTROL + 裁判重做 + FUN FIRST 基础版（2026-12-02）

完整报告：[`docs/TOTAL_CONTROL.md`](docs/TOTAL_CONTROL.md)

* 裁判有用了：6 项属性，漏判/误判/有利原则/补牌/DOGSO/战术犯规/手球/边裁漏判越位，现代规则下 VAR 可以取消进球、改判点球；比赛内"🟨 裁判"面板逐条显示判罚原因。
* 全面操控：花式动作（22 个，按星级）、14 种射门方式、3 种传球方式、加速/慢速带球、护球、无球跑位指令（可撤销）、主动技能目标选择、防守与犯规动作、门将站位/出击/指挥防线、对手射门前的"关键扑救"方向选择、开球全队跑位、17 个战术体系 + 14 项临时指令。AI 用同一套动作接口。
* 新增 44 个现代真实球员（罗德里、亚马尔、佩德里、贝林厄姆、维尼修斯、萨卡、帕尔默……），均附来源。原创球员按新星/巅峰/老将分层，自由球员 420 → 520。
* FUN FIRST：训练 S+150%…D70%，自动训练 80–110%；难度预设（休闲/标准/挑战/硬核/沙盒）可在生涯中随时切换或单项调整。
* 未做：THE LIVING WORLD 与 NEXUS LIFE（手机系统、邮件谈判、酒店航班、赞助任务等）属于下一阶段。
* 测试：专项 15/15，浏览器试玩 12/12（截图 `docs/shots/`），100 场指标正常。

## 第三轮更新：比赛智能 + 门将智能重构（2026-12-02，引擎 v2）

完整报告：[`docs/MATCH_ENGINE_V2.md`](docs/MATCH_ENGINE_V2.md)（旧引擎问题分析：[`docs/MATCH_ENGINE_ANALYSIS.md`](docs/MATCH_ENGINE_ANALYSIS.md)，基线标签 `engine-v1-baseline`）。

* 四层 AI：球队战略 → 战术小组 → 球员行为计划（承诺/取消条件）→ 连续移动执行；22 名球员在每个行动消耗的真实秒数内同时移动（无球静止率 97% → 约 33%）。
* 空间控制图（到达时间模型）、球员行为画像（含真实球员风格）、提前量传球、足球飞行时间与按时间计算的拦截、效用传球模型、两步前瞻难度（不加属性）。
* 独立门将系统：动态站位、17 态状态机、轨迹扑救（反应→覆盖→手控）、出击、传中/角球、出球循环防护、点球判断；新增 8 个差异化门将技能与 5 个门将年代版本（未核对）。
* 新工具：比赛内 **🔍 检查器**（空间/压迫/危险/传球线路/防守职责/门将站位图层，冻结/单步/慢放/快放/按种子重播，点击任意球员看行为原因与决策评分）；主菜单 **比赛实验室**（16 个战术场景 + 20 个门将场景，可选真实门将）。
* 规则变化：射门消耗 2 AP（原 3 AP）。
* 第四轮补完：转移球（场景 10/10）、难度经 200 场对抗校准（困难/传奇稳定强于休闲）、门将参数去两极化、防守抱团与重叠、定位球战术站位、实验室拖拽编辑站位、跑动公里数、186/186 真实年代版本核对来源。
* 仍未解决：快速模拟比 v1 慢约 3 倍；普通与休闲、传奇与普通之间差异仍在噪声边缘；版本标签需手动创建。详见报告第 9 节。

## 第二轮更新（2026-12-01）

- **引擎平衡**：新增“级别归一”（低级别联赛同样保持合理节奏）与“比赛日状态”（每队每场 ±5 的随机状态，产生冷门）；按距离重标定射门转化（远射 xG≈0.02，6 米≈0.5）；削弱防守反应的压制力；低位密集防守获得拦截/封堵/抢断加成；高位防线转身回追变慢；反击战术保留前场出球点；禁区密集时射门受干扰。调参常量集中在 `NX.TUNE`，基准脚本 `tests/balance.js`。
- **幕后交易与纪律系统**：贿赂原创裁判、违规接触球员、私下接触管理人员、泄露转会传闻、隐藏违规奖金、对管理层施压；裁判可接受/拒绝/举报；风险值与媒体曝光；纪律委员会 8 级处罚（警告→罚款→转会禁令→扣分→管理人员禁赛→赞助解约→取消冠军→强制降级）；守规赛季奖励（声誉、赞助、签约吸引力）。灰色行为只能针对原创人物，AI 违规新闻只出现在原创俱乐部。
- **训练小游戏补齐到 10 种**。
- **真实阵容核对**：117 个年代版本已核对并附来源链接。
- **工程**：GitHub Actions 工作流（构建 → 验收测试 → 部署 GitHub Pages）。

## 二、功能完成清单（对照“第一阶段开发目标” 25 项）

| # | 目标 | 状态 | 说明 |
|---|---|---|---|
| 1 | 未来科技风主菜单 | ✅ | 10 个入口全部可用；全息战术球场动画、数据流粒子、扫描线、按钮悬停/点击/禁用/加载状态 |
| 2 | 新建世界 + 随机种子 | ✅ | 7 种开局：真实豪门接管 / 白手起家 / 随机 / 落魄豪门 / 资本帝国 / 青训奇迹 / 自定义沙盒。全部 RNG 可复现（已测试） |
| 3 | ≥1,500 原创球员 | ✅ | 每个世界约 1,557 名职业球员 + 约 336 名青训球员；20 个地区各自的命名规则（中/日/韩姓名顺序、巴西昵称、西语复姓、冰岛父名等） |
| 4 | ≥150 经过核对的真实年代版本 | ⚠️ 进行中 | 数据库 **181 个年代版本 / 161 名球员**（全部 ≥1995 赛季）。其中 **117 个**（8 家俱乐部的年代阵容）已与维基百科对应赛季页面的阵容名单逐一核对并标注来源；国米 2010、利物浦 2005 与 36 个额外传奇版本仍标“待核对”。数值始终是游戏设计值 |
| 5 | ≥40 原创俱乐部 | ✅ | 46 家，自动生成名称、队徽、球衣色、主场、财政、声望、球迷、文化、风格、宿敌 |
| 6 | ≥10 可接管真实俱乐部 | ✅ | 巴萨09、皇马17、米兰07、曼联08、阿森纳04、拜仁13、国米10、切尔西12、利物浦05、尤文15（每家一个年代版本） |
| 7 | ≥200 原创管理人员 | ✅ | 约 920 名原创 + 10 名真实主教练；15 个职位均接入真实效果 |
| 8 | 动态六边形属性图 | ✅ | 严格读取子属性均值；门将使用专用六维与专用评分公式；点击展开子属性；双人雷达叠加对比 |
| 9 | 稳定的原创头像系统 | ✅（程序化） | 基于种子的 SVG 人像（肤色/发型/脸型/五官/胡须/表情/年龄白发/球衣色），同一人永远稳定。**未接入 AI 图像生成**，已预留 `NX.Avatar.provider` 接口。真实球员使用明确标注的替代头像，不使用照片 |
| 10 | 搜索/筛选/对比 | ✅ | 国籍、年龄、位置、价格、潜力、评分、技能、性格筛选；排序；分页（每页 20-24 张） |
| 11 | ≥60 种有实际效果的技能机制 | ✅ | 112 个技能定义：24 真实独家 + 66 原创机制 + 16 普通特性 + 6 羁绊技能；全部由引擎在计算成功率时读取（逐个测试） |
| 12 | 完整 11v11 回合制比赛 | ✅ | 2D 俯视球场、22 名独立球员、AP 行动点、防守反应点、防守阶段、预估成功率与干扰提示 |
| 13 | 基础足球规则 | ✅ | 进球、越位、界外球、角球、球门球、任意球（含直接射门与人墙）、点球、黄红牌、犯规、5 人换人、伤病、补时、加时、点球大战 |
| 14 | 比赛 AI 与防守反应 | ✅ | 期望价值决策 + 射门前瞻；比分/时间调整战术；换人与体力管理；针对玩家常用套路调整；五档难度只改变决策质量 |
| 15 | 阵容编辑器 | ✅ | 拖拽首发/替补/换位、9 种阵型 + 自定义阵型、5 项战术滑块、7 个历史模板、保存/载入战术、队长与定位球手 |
| 16 | 自由市场与合同谈判 | ✅ | 转会费、工资、签约奖金、年限、解约金、出场承诺、进球/冠军奖金、二次转会分成；8 类拒签原因；租借；续约；解约 |
| 17 | 球员竞拍 | ✅ | 公开竞拍 / 密封报价 / 盲拍；5 种专场；三档知识挑战；本地多人热座；AI 考虑预算、阵容需求、羁绊、后续拍品、对手 |
| 18 | 基础管理人员市场 | ✅ | 招聘、解雇、续约、挖角（付违约金）；AI 也会挖你的人；退役球员会转型为教练/球探 |
| 19 | 基础青训系统 | ✅ | 年度招募、潜力区间由球探决定、隐藏天赋、玻璃人/晚熟等特质、提拔/放走、19 岁强制处理 |
| 20 | ≥6 种可玩训练小游戏 | ✅ | 10 种（总纲全部项目）：精准射门、传球网络、障碍盘带、极速冲刺、防守大师、门将反应、点球心理战、任意球大师、身体训练、战术解谜（3 关均经程序验证可解）；S+~D 评级、连击、纪录、难度、自动训练；每周 3 次上限 + 收益衰减 + 疲劳 + 潜力上限 |
| 21 | 历史与动态羁绊 | ✅ | 12 组历史羁绊（MSN、BBC、哈白布等）；原创球员长期成功配合后形成“默契搭档”，解锁撞墙配合 |
| 22 | 基础俱乐部财政 | ✅ | 门票/转播/赞助/商品/奖金/转会收入；工资/维护/青训/球探/利息支出；周报与赛季报表；5 种可升级设施 |
| 23 | 完整可推进的联赛赛季 | ✅ | 4 级联赛（每级 14 队双循环 26 轮）、NEXUS 杯淘汰赛、两个转会窗、升降级、颁奖、老化、退役、新人生成，可无限赛季 |
| 24 | 动态新闻 | ✅ | NEXUS NEWS 全部来自存档内真实事件；5 家媒体风格；6 类有选择后果的随机事件 |

## 三、尚未完成功能清单（如实列出）

- **真实球员资料核对**：已核对 117/181，尚差国米 2010、利物浦 2005 和额外传奇版本；“≥150 个经过核对”的目标暂未达成。真实俱乐部每家只提供 1 个年代。
- **AI 人脸生成**：未接入任何图像生成服务（当前环境不可用），仅程序化头像 + 替换接口。
- **头像随年龄变化**：仅在 34 岁以上出现白发、32 岁以上皱纹，变化较简单。
- 科技树、酒店/博物馆/停车场等可重复建设商业设施、可视化园区地图：未实现（现为 5 种设施分级卡片）。
- 洲际赛事、国家队、跨洲足球集团、俱乐部收购：未实现。
- 管理人员职位只实现了 15 个（总经理、技术总监、区域球探、康复专家、心理顾问、法务主管、球场主管尚未加入——未实现的职位没有放进游戏，避免出现无效果的职位）。
- 管理人员独家技能：只有 5 种（传控网络/心理博弈/青年导师/更衣室大师/高压引擎）。
- 青年联赛以成长模拟代替真实比赛；海外青训学院未实现。
- 比赛动画为 2D 圆点 + 轨迹 + 特效，没有球员肢体动作；进球回放只回放进球所在回合。
- 世界规模为“可运行的缩小版”（56 俱乐部 / 4 联赛 / 40 裁判），未达长期目标规模。
- 背景世界模拟在主线程分批执行（带进度条，不冻结界面），尚未迁移到 Web Worker。
- 未使用 TypeScript：采用无构建依赖的 ES2020 模块化 JavaScript，以便单文件交付（可后续迁移）。

## 四、技术架构说明

```
src/
  core/   rng.js(可复现随机数) model.js(属性/评分/稀有度/身价) skills.js(技能系统+比赛几何) avatar.js(头像/队徽) worldgen.js(世界生成)
  data/   names.js(20个地区命名规则) realdb.js(真实年代版本/真实俱乐部/历史羁绊)
  engine/ formations.js(阵型战术) match.js(比赛计算引擎，纯逻辑) ai.js(AI决策)
  sim/    club.js(管理层/阵容/财政/成长/训练/青训) season.js(赛程/积分/杯赛/赛季结算/随机事件) market.js(转会/谈判/挖人/AI转会) auction.js(拍卖) news.js save.js(IndexedDB/校验/迁移)
  ui/     core.js player.js menu.js career.js lineup.js matchview.js(Canvas渲染器) training.js(小游戏) auctionview.js main.js style.css
tests/    run.js(逻辑验收) browser.py(浏览器验收) perf.js(性能) fixtures.js load.js
```

- **逻辑与渲染解耦**：`engine/match.js` 不触碰 DOM，只输出状态、事件日志与动画指令队列（`S.anim`）；`ui/matchview.js` 的渲染器把指令转为时间线播放。动画不影响结果（关闭动画结果相同）。
- **快速模拟与完整比赛共用同一引擎**：一键模拟、关键回合接管、观战、AI 对 AI 背景比赛全部调用同一套 `Match.act/defAct` 与成功率计算，背景比赛只是用更少候选方案的 AI（`S.fast`）。
- **技能真实生效**：技能 = 触发条件 + 数值效果 + 范围 + 反制；引擎在每次计算传球/射门/盘带/抢断/扑救时调用 `Skills.mod()`。
- **确定性**：世界与比赛的随机数状态写入存档，相同种子 + 相同版本生成相同世界（含推进后）。
- **存档**：JSON 序列化 + 校验和，存入 IndexedDB（不依赖单一 LocalStorage 项）；`MIGRATIONS` 表负责跨版本迁移。

## 五、实际测试结果

### 逻辑层（`node tests/run.js`：18 组，全部通过）
- ✅ 01 相同种子生成一致世界 哈希 5e5f27d4 (3183ms)
- ✅ 02 雷达图与真实属性一致 600 名球员 × 6 项主属性校验通过 (22ms)
- ✅ 03 不存在重复球员身份 2055 名球员，161 名真实球员（每人唯一版本） (4ms)
- ✅ 04 不存在 1995 年以前的真实球员版本 181 个年代版本，最早 1997 赛季 (0ms)
- ✅ 05 所有独家技能都影响比赛 112 个技能逐一验证；引擎读取 25 类属性键；同阵容80场：有技能净胜球 31（xG 1.24）vs 无技能 2（xG 0.77） (6443ms)
- ✅ 06 比赛能够正常结束（含加时与点球） 160 场全部正常结束，其中 16 场进入点球大战 (5386ms)
- ✅ 07 AI 能完成合理攻防 场均传球 78、射门 12.2、抢断 15.7、进球 1.79；135 场出现 AI 战术调整；70 级对 76 级（中立场）取胜 12/80，改用低位防反取胜 8/80 (5209ms)
- ✅ 08 不存在无限行动点漏洞 单回合最多 6 次行动；AP 不足射门被拒；连续带球成本 1→2→3 (33ms)
- ✅ 09 竞拍不会导致负数预算、能正常结束 40 场拍卖（含密封报价）全部结束，共处理 2621 件拍品，非法出价全部被拒 (153ms)
- ✅ 10 转会不会重复扣款 重复交易/资金不足/负数转会费/重复出售均被拦截 (38ms)
- ✅ 11 青训球员能够正常晋升 晋升成功；球探90评估区间宽 6，球探30 区间宽 22 (0ms)
- ✅ 12 训练小游戏成绩真正影响成长，且无法一天练成99 S+成绩经验 2.64 vs D成绩 0.51；连续尝试100次仅允许 3 次，总评 53→53 (43ms)
- ✅ 13 球员能够正常退役 30 名高龄球员全部退役；世界中由退役球员转型的管理人员共 30 人 (78ms)
- ✅ 14/15/16 完整赛季：AI 自主转会、积分榜与比赛记录一致 4 个联赛各 26 轮全部完成并与记录一致；AI 转会 11 笔；冠军 巴塞罗那；联赛总进球 936 (27451ms)
- ✅ 18 大型数据库查询不造成卡顿（逻辑层） 2055 名球员数据库，单次筛选+排序+分页 0.9ms，每页仅返回 20 条 (20ms)
- ✅ 20 连续模拟多个赛季后经济与人才系统合理 4 个赛季后：在役球员 2709，顶级联赛平均首发实力 82.1，世界前50中原创球员 15 人，资金<-€20M 的俱乐部 0 家，耗时 89s (89141ms)
- ✅ 21 幕后交易与纪律系统：风险、调查、处罚、守规奖励 风险值 20；赛季内裁定 1 起案件；判罚倾向下对手黄牌 29 vs 正常 17（60场）；守规赛季声誉 67→69

### 浏览器端（`tests/browser.py`：13 项，全部通过）
- ✅ 主菜单 10 个入口均可进入且无运行错误
- ✅ 百科页面全部可用
- ✅ 新建足球世界并写入 IndexedDB：0.4s
- ✅ 生涯模式 14 个页面均可打开
- ✅ 大型球员市场分页渲染（每页≤24张）：当前页 20 行，翻页平均 149ms
- ✅ 球员卡与雷达图子属性展开
- ✅ 训练小游戏可玩并结算评级：评级 D
- ✅ 推进一周（全世界比赛模拟，非阻塞进度条）：0.6s
- ✅ 存档读取恢复（继续生涯）：2026 赛季 · 第 1 周
- ✅ 比赛中显示预估成功率并执行玩家行动：预估成功率 98%（若对手反应：97%） · 消耗 1 AP
- ✅ 比赛可完成并显示技术统计
- ✅ 传奇拍卖可进行出价/放弃：玩家操作 6 次
- ✅ 全程无 JavaScript 运行错误

> 第 19 项“无效按钮及死循环”由浏览器测试覆盖：10 个主菜单入口、14 个生涯页面、百科标签、比赛、训练、拍卖、存档读写全程无 JavaScript 错误；另用脚本完整操作了一场人类淘汰赛（经过半场休息、加时直至结束）。

## 六、数据库规模统计（种子 `stats`，巴萨开局）

| 项目 | 数量 |
|---|---|
| 原创职业球员（不含青训） | 1557 |
| 原创青训球员 | 336 |
| 真实年代版本（数据库） | 181（161 名球员，全部 ≥1995 赛季，待核对） |
| 世界中真实球员（每人唯一版本） | 161 |
| 俱乐部 | 56（真实 10 / 原创 46） |
| 管理人员 | 930（其中真实主教练 10），15 个职位 |
| 原创裁判 | 40 |
| 联赛 | 4 级 + NEXUS 杯 |
| 自由球员（开局） | 430 |
| 技能定义 | 112（真实独家 24 / 原创机制 66 / 普通特性 16 / 羁绊 6） |
| 历史羁绊 | 12 |
| 命名地区 | 20 |
| 阵型 / 战术模板 | 9 + 自定义 / 7 |
| 稀有度分布 | 普通 1270 · 精英 635 · 大师 129 · 世界级 18 · 传奇 2 |
| 评分≥80 且拥有独家技能 | 149/149 |
| 源码 | 25 个模块，约 5,200 行 |

## 七、性能测试结果

| 指标 | 结果（Node 22，云端容器） |
|---|---|
| 生成一个完整世界 | 100 ms（浏览器约 0.4 s） |
| 单场比赛模拟（背景快速 AI） | 40 ms |
| 单场比赛模拟（完整 AI） | 53 ms |
| 推进一周（全世界约 28–31 场比赛 + 成长/财政/转会） | 平均 1012 ms，最大 2056 ms（浏览器 2–4 s，分批执行带进度条） |
| 一个完整赛季 | 约 25–30 s |
| 球员市场查询（2,000+ 球员，筛选+排序+分页） | 1–2 ms；浏览器翻页约 140 ms（每页仅渲染 20 张） |
| 页面切换渲染（浏览器内实测） | 一线队 48 ms、设施 61 ms、市场 40 ms、联赛 8 ms |

连续 6 个赛季内存与存档体积：

| 赛季 | 堆内存 | 存档 | 球员记录 | 在役球员 |
|---|---|---|---|---|
| 1 | 16 MB | 3.51 MB | 2342 | 2226 |
| 2 | 18 MB | 4.12 MB | 2582 | 2399 |
| 3 | 20 MB | 4.51 MB | 2719 | 2574 |
| 4 | 21 MB | 4.95 MB | 2912 | 2717 |
| 5 | 22 MB | 5.39 MB | 3096 | 2704 |
| 6 | 23 MB | 5.78 MB | 3240 | 2701 |

在役球员在第 4 赛季后稳定在约 2,700 人，堆内存每季仅增长约 1–2 MB（主要是历史档案），未发现明显内存泄漏。低配置模式可在设置中开启（关闭粒子、扫描线、动画与过渡）。

## 八、已知 BUG 与问题

1. **射门次数仍偏少**：第二轮平衡后场均进球约 1.8–2.2（完整赛季实测 2.57），但场均射门只有 10–12 次（现实约 25 次），转化率偏高。
2. **低位防反仍略弱**：评分差 6 时，均衡体系弱队胜率约 13–16%，低位防反约 7–8%，快速反击约 11–16%。高位防线已不再是“万能解”。
3. 首轮对位的自动排阵不考虑左右脚/惯用边（例如梅西可能被排在左边锋）。
4. 推进一周时会在主线程模拟约 30 场比赛（浏览器约 2–4 秒，有进度条且分批让出主线程），低配设备会更慢。
5. 存档体积随赛季增长（首季约 3.5MB，见性能表）；已通过清理退役两年以上的非传奇球员控制增长。
6. 训练次数以“每周 3 次”实现（游戏时间单位是周），而不是总纲字面上的“每日”。
7. 管理层雷达图标签字号较小；部分队伍颜色过深时在比赛面板中会被替换为浅色文字。
8. 拍卖密封模式多玩家热座时，需要玩家自行回避屏幕（无遮挡切换界面）。
9. 在部分嵌入式预览环境中 IndexedDB 可能不可用：游戏仍可运行，但会提示存档失败。

## 九、下一阶段扩展建议

1. **数据核对**：与权威来源逐条核对真实阵容（球员、赛季、俱乐部），再扩充每家俱乐部的多个年代版本，核对后才去掉“待核对”标签。
2. **引擎平衡**：以 AI 对 AI 数万场比赛为基准，调整射门价值与低位防守收益，把场均进球调到约 2.5，评分差 6 时弱队胜率提到 20% 左右。
3. **纪律与幕后交易系统**：裁判廉洁度/举报、纪律委员会、罚款/扣分/转会禁令，以及守规经营的奖励。
4. **Web Worker 背景模拟**与按需加载，支持更大世界规模（300+ 俱乐部、30+ 联赛）。
5. **科技树与园区地图**、更多管理人员职位与技能、洲际赛事。
6. **AI 头像服务接入**（通过 `NX.Avatar.provider`）+ 本地缓存。
7. 更丰富的比赛动画（球员动作帧、完整回放录像）、战术解谜与任意球小游戏。
8. TypeScript 迁移与模块化构建（esbuild）。


### 0.8.1 · European Heritage & Obey Festival
- European groups contain at least 20 real clubs where the expanded top-five league pool permits it. Prior sporting results determine qualification first; the lowest-ranked fictional direct qualifiers may be replaced by the best-ranked real reserves to meet the 20-seat quota. The player club retains earned qualification. Sparse legacy worlds add named historical clubs at a new, unplayed season (simulated squads); completed fixtures and save history remain intact.
- Obey: 121 virtual catalogue entries, including cars, houses, private aircraft, fragrance and lifestyle goods, with labelled product/category photos and fallbacks. Seven holiday weeks follow the simulated August-to-July calendar, actual sale prices are booked to personal wealth; no real commerce or club-fund charges.

### 0.8.2 · European Football Heritage
163 historical Champions League group/league-phase identities, 1992/93–2026/27, plus the prior archive of 150 clubs (including Crystal Palace). 77 additional identities use simulated squads, not fictional historical records. European playoff qualification includes additional associations. All European career match entry points are fast simulation only. Older saves import missing identities before any new season, never erase completed match results.

### 0.8.3 · Elite AI clubs
Six fictional elite AI clubs feature original symbolic SVG crests, distinct formations, tactical preferences and autonomous recruiting strategies. Each starts with 23 fictional senior and five fictional academy players (168 unique assigned AI-generated headshots from four 7×7 sprite atlases, 196 total). The portraits are synthetic and bundled locally; future signings retain assigned faces. The English elite enters through the second tier rather than displacing existing real top-flight clubs. Other elites compete in appropriate regional leagues. Old in-progress seasons remain unchanged until rollover.

### 0.8.4 · Arcadian legends
Nine elite AI clubs now compete, with 294 generated portraits. Arcadia has a 97-rated loyal Troy (head coach), a 96-rated Barka Hannibal (scout), and elite striker Odysseus. The three new clubs have original crests and differentiated tactics. An explicit long-term staff profile prevents automatic dismissal of Troy for short losing streaks. Versioned migration preserves existing personnel records and matches.

### 0.8.5 · The Sleeping Club
Hogwarts Football XI is a fictional football crossover using character names only, original football attributes, a new symbolic crest, and synthetic portraits rather than copied film/game imagery. Hela is a guest character. The club starts with two complete dormant seasons, then its actual football attributes, staff and tactical strategy awaken at the start of the third season. Results continue to be generated by the match engine. Named academy players are preserved by the themed recruitment policy.

### 0.8.6 · Natural conversations
A shared final-dialogue boundary rejects tagged or unmarked model analysis before chat, mail, interview content or save persistence. Prior anomalous generated text is replaced with an explicit recovery notice on restore, leaving player messages and business decisions intact. Named football facts and recent actual conversation turns are supplied to the model; short name prompts can be answered without false echo rejection. Everyday topics also have meaningful offline fallback.
