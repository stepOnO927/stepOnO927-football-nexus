import asyncio
from pathlib import Path
from playwright.async_api import async_playwright,expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await b.new_page(viewport={"width":900,"height":620})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8")
            start=html.index("NX.PUBLIC_AUTH = "); finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture))
            await page.goto(url)
            await page.evaluate("()=>NX.UI.go('natnew')")
            grid=page.locator(".country-card-list")
            assert await grid.evaluate("(x)=>x.scrollHeight>x.clientHeight")
            await grid.hover(); await page.mouse.wheel(0,1800);await page.wait_for_timeout(200)
            assert await grid.evaluate("(x)=>x.scrollTop>0")
            await page.locator(".country-search").fill("SOL");await page.locator(".country-search").press("Tab")
            await expect(page.locator(".country-card-list .panel")).to_have_count(1)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'country-browser',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;document.querySelector('#app').replaceChildren(NX.ClassicUI.national(w));}""")
            selector=page.locator('[aria-label="申请国家队"]')
            await expect(selector.locator("option")).to_have_count(61)
            await selector.focus();await selector.press("End")
            assert await selector.input_value()==await selector.locator("option").last.get_attribute("value")
            await page.locator('[aria-label="搜索国家"]').fill("CHN")
            await expect(selector.locator("option")).to_have_count(1);await selector.select_option("CHN")
            for site in ["reddit","bay","maps","career","rmc"]:
                await page.evaluate("(s)=>NX.Universe.browser(w,s)",site)
                await expect(page.locator(".web-body h2")).to_be_visible()
                if site=="reddit":
                    await page.get_by_text("▲ 赞同",exact=True).first.click()
                    await page.locator(".web-body textarea").first.fill("测试评论")
                    await page.get_by_text("发表评论",exact=True).first.click()
                    await expect(page.get_by_text("测试评论",exact=False)).to_be_visible()
                await page.get_by_text("✕ 关闭",exact=True).last.click()
            assert not errors,errors
            print("Country scroll, keyboard navigation, search and interactive websites passed.")
        finally: await b.close()
if __name__=="__main__": asyncio.run(main())
