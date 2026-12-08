"""Obey sale and luxury checkout at mobile viewport."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await b.new_page(viewport={"width":420,"height":820})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            await page.route("https://**/*",lambda r:r.abort())
            html=Path("dist/index.html").read_text(encoding="utf-8")
            start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture))
            await page.goto(url)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'obey-081-ui',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;NX.UI.Settings.theychatAI=false;w.week=14;NX.Empire.initProfile(w).wealth=10000000;NX.Phone.open(w,'obey');}""")
            await expect(page.locator(".obey-card")).to_have_count(121)
            await expect(page.get_by_text("双11 · 节日特惠",exact=True)).to_be_visible()
            await page.get_by_role("searchbox",name="搜索 Obey 商品").fill("兰博基尼")
            await expect(page.locator(".obey-card")).to_have_count(3)
            await page.get_by_role("combobox",name="商品排序").select_option("asc")
            await expect(page.locator(".obey-card").first).to_contain_text("Huracán")
            await page.locator(".obey-card").filter(has_text="Revuelto").get_by_text("购买",exact=True).click()
            assert await page.evaluate("()=>NX.Obey.state(w).orders[0].price===NX.Obey.quote(w,'revuelto').price")
            await page.get_by_text("订单",exact=True).click()
            await expect(page.get_by_text("实付",exact=False).first).to_be_visible()
            await page.get_by_text("我的物品",exact=True).click()
            await page.get_by_text("使用 / 佩戴",exact=True).click()
            await page.get_by_text("赠送礼物",exact=True).click()
            assert await page.evaluate("()=>NX.Obey.state(w).gifts.length") == 1
            assert not errors,errors
            print("Mobile Obey 121 entries, search/sorting, discount checkout, inventory and gift passed.")
        finally:
            await b.close()
if __name__=="__main__":asyncio.run(main())
