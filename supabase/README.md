# Football Nexus 邮箱与云存档配置

1. 使用单独的 Supabase 项目，在 SQL Editor 执行 [football_nexus_saves.sql](football_nexus_saves.sql)，再运行会回滚的 [verify_isolation.sql](verify_isolation.sql) 检查跨账号读写隔离。
2. 在 Authentication 中启用 Email 和新用户注册。保留邮箱确认。将 **Confirm signup** 和 **Magic Link** 两份邮件模板改为显示验证码，例如 `<p>Football Nexus 验证码：{{ .Token }}</p>`。游戏接受 6–10 位数字。
3. 在 Authentication 的 SMTP 设置配置自己的邮件服务和发件人。Supabase 默认发信仅适合项目团队测试，无法向普通玩家发信。根据邮件服务的限制设置速率，两个实际邮箱分别测试注册、退出和再次登录。
4. 在 GitHub 仓库的 Actions Variables 中设置 `NEXUS_SUPABASE_URL`（HTTPS 项目 URL，无尾部斜杠）和 `NEXUS_SUPABASE_PUBLISHABLE_KEY`（`sb_publishable_` 开头）。公开发信与测试通过后，将 Actions Variable `NEXUS_PUBLIC_EMAIL_SIGNIN` 设为 `1` 并重新运行 Pages 发布。未启用时，网页版继续使用浏览器存档。在启用状态下，缺少配置会中止构建。
5. 部署后，用账号 A 新建生涯，在第二个浏览器使用账号 A 续玩。再用账号 B 确认看不到账号 A 的存档。用原账号读取生涯后断网，继续并保存，然后联网验证同步。两台设备同时编辑同一档时，检查原档和同步冲突副本都在。

服务端使用账号 ID 作为行归属。同一存档 ID 可以存在于不同账号中。浏览器仅持有公开 key 和玩家自己的会话。会话、断网副本和本地待同步记录不会由 Service Worker 缓存，页面缓存只存静态页面。
