"""Real browser smoke: new club development screens and worker week."""
import asyncio, shutil
from pathlib import Path
from playwright.async_api import async_playwright, expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"),args=["--no-sandbox"])
        try:
            page=await browser.new_page(viewport={"width":1100,"height":760})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            await page.route("https://**/*",lambda r:r.abort())
            html=Path("dist/index.html").read_text(encoding="utf-8");start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture))
            await page.goto(url)
            await expect(page.locator('.fn-front')).to_be_visible()
            for width,height in [(1440,850),(390,844)]:
                await page.set_viewport_size({"width":width,"height":height})
                await expect(page.locator('.fn-actions .menu-item')).to_be_in_viewport()
                assert await page.locator('.fn-front').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
                await page.screenshot(path=f'menu-{width}.jpg',type='jpeg',quality=80)
            await page.get_by_text('更多玩法',exact=False).first.click()
            await expect(page.locator('.fn-drawer')).to_be_visible()
            await page.get_by_text('✕ 关闭',exact=True).first.click()
            await page.set_viewport_size({"width":1366,"height":768})
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'repair-ui',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;NX.UI.go('career',{tab:'facilities'});}""")
            await expect(page.get_by_text("科研科技树",exact=True)).to_be_visible()
            await expect(page.get_by_text("园区管理 · 示意平面图",exact=True)).to_be_visible()
            await page.evaluate("()=>{if(!NX.Development.purchase(w,'network').ok)throw Error('research');NX.UI.go('career',{tab:'youth'});}")
            await expect(page.get_by_text("U19 青年发展联赛 · 5人制",exact=True)).to_be_visible()
            await expect(page.get_by_text("海外青训学院",exact=True)).to_be_visible()
            await page.evaluate("()=>NX.UI.go('career',{tab:'finance'})")
            await expect(page.get_by_text("财务公平审查（游戏简化规则）",exact=True)).to_be_visible()
            await page.evaluate("()=>NX.UI.go('career',{tab:'home'})")
            await expect(page.locator('.fn-queue')).to_be_visible()
            await page.locator('.fn-filter').fill('青训')
            await expect(page.locator('.side button.navi:visible')).to_have_count(1)
            await page.locator('.fn-filter').fill('')
            await page.screenshot(path='dashboard.jpg',type='jpeg',quality=80)
            await page.locator('.fn-queue button').last.click()
            await expect(page.get_by_text('董事会议',exact=False).first).to_be_visible()
            worker=await page.evaluate("""async()=>{const old=w.week;const r=await NX.SeasonWorker.run(w,'week');return {worked:!!r,old,now:w.week,user:w.clubs[w.userClub].id};}""")
            assert worker["worked"] and worker["now"]==worker["old"]+1,worker
            assert not errors,errors
            print("Research, campus, youth, finance screens and actual off-main-thread worker progression passed.")
        finally: await browser.close()
if __name__=="__main__": asyncio.run(main())
