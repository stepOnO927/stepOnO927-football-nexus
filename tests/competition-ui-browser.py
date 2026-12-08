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
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'national-layout-073',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.Classic.appoint(w,'ESP');NX.UI.App.w=w;NX.UI.go('career',{tab:'national',nt:'home'});}""")
            assert await page.locator(".competition-home .kpi").count()==4
            assert (await page.get_by_text("辞去职位",exact=True).bounding_box())["width"]<150
            await page.get_by_text("阵容与战术",exact=True).last.click()
            assert await page.locator(".lpitch .slot").count()==11
            before=await page.evaluate("()=>({national:w.nation.lineup.slots.slice(),club:w.clubs[w.userClub].lineup.slots.slice()})")
            for width in [1600,1100,950,680,390,320]:
                await page.set_viewport_size({"width":width,"height":720})
                rows=await page.evaluate("""()=>[...document.querySelectorAll('.lineup-bench-card')].map(c=>{const r=c.getBoundingClientRect();return [...c.querySelectorAll('.lineup-bench-actions>*')].map(b=>{const x=b.getBoundingClientRect();return [Math.round(x.left-r.left),Math.round(x.width),x.right<=r.right+1]})})""")
                assert rows and all(len(row)==3 and row==rows[0] and all(x[2] for x in row) for row in rows), (width,rows)
            await page.set_viewport_size({"width":1100,"height":720})
            await page.locator(".lineup-bench-actions button").filter(has_text="排入首发").first.click()
            await page.locator(".lpitch .slot").nth(0).click()
            after=await page.evaluate("()=>({national:w.nation.lineup.slots.slice(),club:w.clubs[w.userClub].lineup.slots.slice()})")
            assert after["national"][0]!=before["national"][0] and after["club"]==before["club"]
            await page.evaluate("()=>NX.UI.go('career',{tab:'europe',euro:'overview'})")
            assert await page.locator(".competition-home .kpi").count()==4
            await page.evaluate("""()=>{const e=w.season.europe;for(const f of e.schedule.slice())NX.Europe.complete(w,f,{teams:[{score:1},{score:0}],events:[],result:{winner:0,pens:null}});window.euroFixture=e.schedule.find(f=>f.stage==='group'&&(f.home===w.userClub||f.away===w.userClub));w.week=euroFixture.week;NX.UI.go('match',{world:w,fixture:euroFixture});}""")
            assert await page.get_by_text("欧洲赛事 · 仅快速模拟",exact=True).count()==1
            assert await page.locator("#pitch").count()==0
            await page.get_by_text("快速模拟",exact=True).click(timeout=60000)
            assert await page.evaluate("()=>!!w.season.europe.results[euroFixture.key]")
            assert await page.locator("#pitch").count()==0
            await page.evaluate("()=>{w.week++;NX.UI.go('career',{tab:'backroom'})}")
            await page.get_by_text("主胜",exact=True).first.click()
            assert await page.evaluate("()=>w.predictions.entries.length")==1
            assert not errors,errors
            print("Fixed bench controls, nation pitch and independent lineup, Euro dashboard and virtual prediction UI passed.")
        finally:await browser.close()
if __name__=="__main__":asyncio.run(main())
