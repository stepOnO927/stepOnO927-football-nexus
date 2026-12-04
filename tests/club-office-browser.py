"""Exercise the club phone and the news portal in Chromium."""
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright, expect


async def main():
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/index.html"
    async with async_playwright() as playwright:
        chrome = await playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        page = await chrome.new_page(viewport={"width": 1440, "height": 880})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        await page.route("https://thumb.wikimedia.org/**", lambda route: route.abort())
        # Test the playable browser/local-save path even when the build opts into public authentication.
        html = Path("dist/index.html").read_text(encoding="utf-8")
        start = html.index("NX.PUBLIC_AUTH = ")
        finish = html.index(";", start)
        fixture = html[:start] + 'NX.PUBLIC_AUTH = {"url":"","key":""}' + html[finish:]
        await page.route(url, lambda route: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=fixture))
        await page.goto(url)
        menu = page.locator(".menu-item").filter(has_text="俱乐部生涯")
        try:
            await expect(menu).to_be_visible(timeout=10000)
        except AssertionError as cause:
            raise AssertionError((await page.locator("body").inner_text(), errors)) from cause
        await menu.click()
        await page.get_by_role("button", name="生成世界 ▶").click()
        await expect(page.locator(".career")).to_be_visible(timeout=60000)

        await page.locator("#phone-btn").click()
        await page.locator(".phone .app").filter(has_text="TaoBao").click()
        await expect(page.locator(".tb-grid .tb-card")).to_have_count(42)
        await expect(page.locator(".tb-shop")).not_to_contain_text("[object HTMLElement]")
        await page.get_by_role("button", name="巅峰运动集团").click()
        await expect(page.locator(".tb-grid .tb-card")).to_have_count(6)
        await expect(page.locator(".tb-grid")).to_contain_text("地平线足球城")
        await page.get_by_role("button", name="✕ 关闭").click()

        await page.locator("#phone-btn").click()
        await page.locator(".phone .app").filter(has_text="浏览器").click()
        await expect(page.get_by_role("region", name="Nexus 新闻")).to_be_visible()
        await expect(page.locator(".nxn-card").first).to_be_visible()
        await page.get_by_role("button", name="TransferWiki").click()
        query = page.get_by_role("searchbox", name="搜索球员")
        player = await page.evaluate("Object.values(NX.UI.App.w.players).find(p => !p.retired).name")
        await query.fill(player)
        await expect(page.locator(".wiki-results")).to_contain_text(player)
        assert await query.evaluate("(el) => getComputedStyle(el).color") == "rgb(23, 33, 30)"
        await page.get_by_role("button", name="站内主页").click()
        await page.get_by_role("button", name="俱乐部智能助理").click()
        await page.get_by_role("button", name="引援预算").click()
        await expect(page.locator(".nxn-agent-history").first).to_contain_text("新增周薪空间")
        await page.get_by_role("button", name="✕ 关闭").click()

        await page.evaluate("""() => {
          const w = NX.UI.App.w;
          NX.Phone.open(w, 'theychat', 'player:' + w.clubs[w.userClub].squad[0]);
        }""")
        for msg in ["你好啊", "再见", "你妈的"]:
            await page.get_by_role("textbox", name="聊天消息").fill(msg)
            await page.get_by_role("button", name="发送").click()
        replies = await page.locator(".tc-line:not(.mine) .tc-bubble").all_inner_texts()
        assert len(set(replies[-3:])) == 3, replies
        await page.get_by_role("button", name="✕ 关闭").click()
        await page.evaluate("""() => {
          const w = NX.UI.App.w;
          w.inbox.unshift({id: 'test-unread-mail', type: 'info', title: '验收邮件', body: '请核对周五训练安排。', y: w.year, wk: w.week});
          NX.UI.go('career', {tab:'inbox', mailId:'test-unread-mail'});
        }""")
        await expect(page.get_by_text("验收邮件", exact=True)).to_be_visible()
        assert await page.evaluate("NX.UI.App.w.inbox[0].read === true && !NX.UI.App.w.inbox[0].done")
        await page.evaluate("""() => {
          Object.defineProperty(globalThis, 'LanguageModel', { configurable: true, value: {
            availability: async () => 'available',
            create: async () => ({
              prompt: async (message) => JSON.stringify({
                topic: 'general', tone: 'calm',
                response: JSON.parse(message).title ? '发件人请你核对周五的训练计划。建议回信确认时间。' : '教练，我理解你的意思。我想先坐下来把安排说清楚。'
              }),
              destroy() {}
            })
          }});
        }""")
        await page.get_by_role("button", name="AI 读信").click()
        await expect(page.get_by_role("status")).to_contain_text("建议回信确认时间")
        assert not errors, errors
        print("Chromium passed: TaoBao 42 cards and filter, newsroom, readable Wiki, assistant, three distinct chat replies.")
        await chrome.close()


asyncio.run(main())
