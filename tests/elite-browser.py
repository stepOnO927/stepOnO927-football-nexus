"""Validate the elite club browser view and bundled AI portrait atlases."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await browser.new_page(viewport={"width":1100,"height":720})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8")
            start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture))
            await page.goto(url)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'elite-browser',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;NX.UI.App.leagueView='elite';NX.UI.go('career',{tab:'league'});}""")
            await expect(page.locator(".elite-club-card")).to_have_count(10)
            await expect(page.get_by_text("特洛伊",exact=True)).to_be_visible()
            await expect(page.get_by_text("拔卡汉尼拔",exact=True)).to_be_visible()
            await expect(page.get_by_text("沉睡期 1/2",exact=True)).to_be_visible()
            for card in await page.locator(".elite-club-card").all():
                await card.get_by_text("查看完整球员阵容",exact=True).click()
            assert await page.locator(".elite-club-card img").count()==280
            for letter in "ABCDEFG":
                assert Path("dist/assets/elite/portraits-"+letter+".png").is_file()
                assert await page.evaluate("""async(letter)=>{const r=await fetch('assets/elite/portraits-'+letter+'.png');return r.ok&&(await r.blob()).size>10000}""",letter)
            await page.locator(".elite-club-card img").first.scroll_into_view_if_needed()
            await page.wait_for_function("()=>document.querySelector('.elite-club-card img').naturalWidth>0")
            assert not errors,errors
            print("Elite club catalogue, 280 portrait elements, 7 bundled atlas files and UI image loading passed.")
        finally:await browser.close()
if __name__=="__main__":asyncio.run(main())
