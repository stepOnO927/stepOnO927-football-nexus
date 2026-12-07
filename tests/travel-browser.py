import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await browser.new_page(viewport={"width":1100,"height":720})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8");start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture));await page.goto(url)
            data=await page.evaluate("""()=>{window.w=NX.World.create({seed:'travel-bug',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;const c=w.clubs[w.userClub];c.money=1e9;const f=NX.Life.upcomingAway(w).find(f=>w.clubs[f.home].city!==c.city);const h=NX.Travel.hotels(w,w.clubs[f.home].city).find(h=>h.rooms.some(r=>r.cap>=2&&r.left>=15));const rm=h.rooms.find(r=>r.cap>=2&&r.left>=15);const result=NX.Travel.bookHotel(w,h,rm.id,15,1,f.week,{fixture:f.key});if(!result.ok)throw Error(result.why);return {key:f.key,hotel:h.name};}""")
            await page.evaluate("()=>NX.Phone.open(w,'travel')")
            assert data["hotel"] in await page.locator(".phone").inner_text()
            await page.get_by_text("管理航班",exact=True).first.click()
            await page.locator(".phone .panel button").first.click()
            await page.wait_for_function("()=>Object.values(w.trips||{}).some(t=>t.status==='booked')")
            await page.get_by_text("返回出行",exact=True).click()
            assert data["hotel"] in await page.locator(".phone").inner_text()
            await page.get_by_text("管理酒店",exact=True).first.click()
            await page.get_by_text("取消",exact=True).first.click()
            assert await page.evaluate("()=>Object.values(w.stays).filter(t=>t.status==='booked').length")==0
            await page.get_by_text("返回出行",exact=True).click()
            await page.get_by_text("管理航班",exact=True).first.click()
            await page.get_by_text("退票",exact=True).first.click()
            assert await page.evaluate("()=>Object.values(w.trips).filter(t=>t.status==='booked').length")==0
            await page.get_by_text("返回出行",exact=True).click()
            await page.get_by_text("预订行程",exact=True).first.click()
            assert await page.evaluate("key=>!!w.travel[key]&&!w.travel[key].src",data["key"])
            assert not errors,errors
            print("Travel: hotel/flight booking, linked itinerary, cancellation and legacy rebooking passed.")
        finally:await browser.close()
if __name__=="__main__":asyncio.run(main())
