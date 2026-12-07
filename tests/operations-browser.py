"""Browser acceptance for all new phone apps; preserves existing phone workflows."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await b.new_page(viewport={"width":1280,"height":800})
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8")
            start=html.index("NX.PUBLIC_AUTH = ")
            finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture))
            await page.goto(url)
            await page.evaluate("""() => { const w=NX.World.create({seed:'ops-browser',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;NX.Phone.open(w); }""")
            await expect(page.locator(".phone .app")).to_have_count(28)
            for label in ["NEXUS AIR","NEXUS STAY","NEXUS SUPPLY","NEXUS ESTATE","员工任务","通讯录","资源诊断"]:
                await page.locator(".phone .app").filter(has_text=label).first.click()
                await expect(page.locator(".phone h3").filter(has_text=label)).to_be_visible()
                await page.get_by_text("‹ 主屏幕",exact=True).click()
            assert not errors, errors
            print("28 apps and seven new workflows opened.")
        finally:
            await b.close()
if __name__=="__main__": asyncio.run(main())
