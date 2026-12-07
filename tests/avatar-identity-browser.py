import asyncio
from pathlib import Path
from playwright.async_api import async_playwright,expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await b.new_page(viewport={"width":1050,"height":720})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8");start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture));await page.goto(url)
            result=await page.evaluate("""()=>{const w=NX.World.create({seed:'frame-test',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});const p=Object.values(w.players).find(p=>p.real&&NX.REAL.players.some(e=>e.key===p.realKey)&&NX.Identity.photo(p));if(!p)throw Error('No real licensed portrait matched');delete p.archiveBirth;p.age+=4;const ph=NX.Identity.photo(p);document.querySelector('#app').replaceChildren(...[65,80,90,95,98].map(ovr=>NX.UI.face({...p,ovr},74,w)));return ph;}""")
            assert result
            await expect(page.locator(".player-avatar img")).to_have_count(5)
            for tier in ["master","world","legend","mythic"]:
                await expect(page.locator(".avatar-"+tier)).to_have_count(1)
            await page.wait_for_function("()=>Array.from(document.querySelectorAll('.player-avatar img')).every(x=>x.naturalWidth>0)")
            assert not errors,errors
            print("Actual licensed photo loads with aged legacy identity; four star frames passed.")
        finally:await b.close()
if __name__=="__main__":asyncio.run(main())
