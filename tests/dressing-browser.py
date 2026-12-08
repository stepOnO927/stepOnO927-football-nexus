import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await b.new_page(viewport={"width":1100,"height":720})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8");start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture));await page.goto(url)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'dressing-ui-080',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;NX.UI.Settings.theychatAI=false;NX.Empire.initProfile(w).wealth=10000;NX.UI.go('career',{tab:'dressing'});}""")
            await page.get_by_text("召开小组会议",exact=True).first.click()
            await page.evaluate("()=>NX.UI.go('career',{tab:'press'})")
            await page.get_by_text("半人工 · 三个观点+自由回答",exact=True).click()
            await page.get_by_text("支持球员",exact=True).wait_for()
            assert await page.get_by_text("第四选项 · 自己回答",exact=True).count()==1
            await page.get_by_text("支持球员",exact=True).click()
            await page.wait_for_function("()=>NX.Dressing.state(w).press.active.index===1")
            await page.evaluate("()=>{NX.Dressing.state(w).press.active=null;w.week++;NX.UI.go('career',{tab:'press'});}")
            await page.get_by_text("全自动",exact=True).click()
            await page.wait_for_function("()=>NX.Dressing.state(w).press.active.done",timeout=30000)
            await page.evaluate("()=>NX.Phone.open(w,'obey')")
            assert await page.get_by_text("YSL 自由之水 Libre EDP",exact=True).count()==1
            await page.locator(".obey-card").filter(has_text="卡诗 Nutritive").get_by_text("购买",exact=True).click()
            await page.get_by_text("我的物品",exact=True).click()
            await page.get_by_text("使用 / 佩戴",exact=True).click()
            await page.get_by_text("赠送礼物",exact=True).click()
            assert await page.evaluate("()=>NX.Obey.state(w).gifts.length")==1
            assert await page.evaluate("()=>NX.Empire.initProfile(w).wealth")==9958
            assert not errors,errors
            print("Dressing, assisted/auto press, Obey purchase/use/gift passed.")
        finally:await b.close()
if __name__=="__main__":asyncio.run(main())
