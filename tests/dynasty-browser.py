"""Real browser workflow for the dynasty dashboard and need-matched gift."""
import asyncio, shutil
from pathlib import Path
from playwright.async_api import async_playwright, expect

async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"),args=["--no-sandbox"])
        try:
            page=await browser.new_page(viewport={"width":1100,"height":720})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            await page.route("https://**/*",lambda r:r.abort())
            html=Path("dist/index.html").read_text(encoding="utf-8");start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture))
            await page.goto(url)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'dynasty-ui',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;NX.UI.Settings.theychatAI=false;NX.Empire.initProfile(w).wealth=10000;const c=w.clubs[w.userClub];window.pid=c.squad[0];const at=NX.Deals.stamp(w);NX.Dynasty.state(w).needs[pid]={club:c.id,type:'laundry',kinds:['滚筒洗衣机'],text:'家里洗衣机坏了',at,until:at+4,fulfilled:false};NX.UI.go('career',{tab:'dressing'});}""")
            await expect(page.get_by_text("王朝 · 智能教练",exact=True)).to_be_visible()
            await expect(page.get_by_text("队长与派系",exact=True)).to_be_visible()
            await expect(page.get_by_text("家里洗衣机坏了",exact=True)).to_be_visible()
            await page.get_by_role("button",name="打开 Obey",exact=True).click()
            await expect(page.locator(".obey-card")).to_have_count(421)
            await page.get_by_role("searchbox",name="搜索 Obey 商品").fill("滚筒洗衣机")
            await expect(page.locator(".obey-card")).to_have_count(3)
            await page.locator(".obey-card").first.get_by_role("button",name="购买").click()
            await page.get_by_text("我的物品",exact=True).click()
            await page.get_by_role("combobox",name="收礼人").select_option("player:"+await page.evaluate("pid"))
            await expect(page.get_by_text("正好满足当前需求 · 额外好感、忠诚和士气",exact=True)).to_be_visible()
            await page.get_by_role("button",name="赠送礼物",exact=True).click()
            assert await page.evaluate("()=>NX.Dynasty.state(w).needs[pid].fulfilled")
            assert await page.evaluate("()=>NX.Obey.state(w).gifts.length") == 1
            assert not errors,errors
            print("Dynasty dashboard, 421 listings, exact-need shopping and gift passed.")
        finally: await browser.close()

if __name__=="__main__": asyncio.run(main())
