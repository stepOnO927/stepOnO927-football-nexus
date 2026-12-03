# UPDATE VI · AUTHENTICITY — 工作状态（给后续会话看的交接文件）

分支：`claude/authenticity`（不要直接推 main；完成后开 PR，用户合并）。

## 资源获取方式（关键）
- 本地沙盒不能访问维基 / Commons。用 GitHub Actions 抓取：`.github/workflows/fetch-data.yml`，
  推送修改了 `scripts/fetch/run.json` 的提交即触发；结果由 bot 提交回本分支（之后要 `git pull --rebase`）。
- `run.json` 开关：history（维基赛季页 / 赛事名单 → data/history/raw.json.gz）、candidates（按 queries.json
  搜 Commons 缩略图到 tmp/candidates 供人工挑选；candKeys 限定 key）、download（scripts/fetch/images.json →
  assets/img/<cat>/<id>.jpg + credits.json）、people（data/history/photo_people.json → assets/img/people）。
- 用户电脑上的内置浏览器也能访问 Commons，可用来核对单张图片的描述 / 分类。
- `scripts/build_pics.js` 扫描 assets/img 生成 `src/data/pics.js`（NX.Pics）。

## 已完成
- run 1–4：235 个俱乐部赛季 + 62 个赛事国家队名单，16202 人（Wikidata 生日 / 中文名 / 照片文件名）。
- 候选图片 75 类已人工逐张看过，挑出 215 张写进 images.json（run 5 下载）。
- run 5：俱乐部赛季扩到 376 个请求；history.mjs 增加 Wikidata 站点链接数（知名度）和国籍。
- 早期 WIP：NEXUS OS 外壳、Air、Stay、Mail、Chat、媒体类 App 的初稿，旅行 / 银行流水 / 邮件 / 聊天模拟。

## 进展（续）
- run 5：215 张图片下载完成；俱乐部赛季 350 个找到。run 6（国旗、球鞋、球员头像 3988 张）已触发。
- 新 App：commerce.js（FOOTLOOP/SUPPLY/ESTATE/SPONSOR）、people.js（MARKET/STAFF/通讯录）、web.js（浏览器/Tube/Reddit/Wiki/CareerLink/游戏/荣誉殿堂/设置/资源诊断）。
- staffwork.js：员工任务 → 聊天汇报 → 真实效果（对手分析进入 club.js 拦截加成）。
- 历史数据库：scripts/build_history.js → src/data/history_db.js；运行时 src/sim/history.js；选择界面 src/ui/history_select.js；国家队版本在 natnew。
- 存档 v4（save.js MIGRATIONS[3]），版本 0.5.0。

## 状态：已完成，见 docs/UPDATE_VI.md（以下为原计划）
1. 手机 UI 与每个 App 的视觉架构（逐个截图验收）。
2. 图片接入：航空、酒店、球鞋、采购、房地产。
3. 邮件、聊天、新闻、社交、银行、赞助、日历、地图、浏览器等。
4. 历史数据导入：raw.json.gz → 游戏球员 / 历史球队 / 国家队版本（游戏评分 ≠ 官方评分，来源标注）。
5. 历史战术与羁绊、历史球队选择界面（时间轴、对比）。
6. 全面试玩、性能、旧存档迁移（v3→v4）。

## 规则
- 不虚报；做不到的列为已知问题。旧存档必须兼容（新增内容融入，不重置）。
- 真实人物照片不得用于虚构新闻配图。真实品牌赞助一律标注“架空模拟”。
