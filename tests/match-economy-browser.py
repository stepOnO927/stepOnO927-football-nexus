import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright, expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        b=await p.webkit.launch() if os.environ.get('MATCH_BROWSER') == 'webkit' else await p.chromium.launch(executable_path=os.environ.get("CHROME_BIN","/usr/bin/google-chrome"),args=["--no-sandbox"])
        try:
            page=await b.new_page(viewport={"width":1100,"height":680})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8");start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture));await page.goto(url)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'equipped-position-browser',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});const c=w.clubs[w.userClub],G=NX.Gear,p=w.players[c.lineup.slots[9]],sku=Object.values(G.catalog(w)).find(x=>x.model==='Mercurial Superfly 10 Elite').id,it=G.newItem(w,sku,{size:G.shoeSize(p),sole:'FG'});if(!G.equip(w,p.id,it.iid).ok)throw Error('equip');const old=c.lineup.slots[0];c.lineup.slots[0]=p.id;c.lineup.slots[9]=old;const opponent=Object.values(w.clubs).find(x=>x.id!==c.id);const home=NX.Club.teamSpec(w,c,'human',{gearCtx:{surface:'FG'}}),away=NX.Club.teamSpec(w,opponent,'ai');NX.UI.App.w=w;NX.UI.go('match',{spec:{home,away,seed:'browser-gear'},title:'装备与换位验收'});}""")
            await expect(page.locator(".screen.match canvas")).to_be_visible()
            await page.wait_for_timeout(800)
            await page.get_by_role("button",name="换人 / 自由换位").click()
            modal=page.locator(".modal-bg").last
            await expect(modal.get_by_text("注册替补席")).to_be_visible()
            # Select bench first, then the goalkeeper. Confirm role penalty preview.
            await modal.locator(".grid > .col").nth(1).locator("button").first.click()
            await modal.locator(".grid > .col").nth(0).locator("button").first.click()
            await expect(modal.locator(".panel > b").filter(has_text="有效评分")).to_be_visible()
            await modal.get_by_role("button",name="确认换人").click()
            assert await page.evaluate("NX.UI.App.matchS.teams[0].subsLeft")==4
            await modal.get_by_role("button",name="场上自由换位").click()
            await modal.locator(".grid > .col").nth(0).locator("button").nth(0).click()
            await modal.locator(".grid > .col").nth(1).locator("button").first.click()
            await modal.get_by_role("button",name="确认交换站位").click()
            assert await page.evaluate("NX.UI.App.matchS.teams[0].subsLeft")==4
            await modal.get_by_role("button",name="关闭",exact=False).click()
            await page.wait_for_timeout(400)
            assert not errors,errors
            assert await page.locator(".screen.match canvas").evaluate("x=>x.width>0&&x.height>0")
            # A resized pitch must stay tappable with the scoreboard above it.
            for width,height in [(390,844),(844,390),(320,568),(667,375),(430,932)]:
                await page.set_viewport_size({"width":width,"height":height})
                await page.wait_for_function("""() => {
                    const c=document.querySelector('#pitch'), r=c.getBoundingClientRect();
                    return r.width>200 && r.height>120 && Math.abs(c.width-r.width*devicePixelRatio)<=1
                        && Math.abs(c.height-r.height*devicePixelRatio)<=1;
                }""")
                assert await page.evaluate("""() => {
                    const v=document.querySelector('.match'),r=NX.UI.App.matchR;
                    const [x,y]=r.toPitch(...r.toScreen(53.5,37.25));
                    return v.scrollWidth<=innerWidth+1 && v.scrollHeight<=innerHeight+1 &&
                       Math.abs(x-53.5)<1e-5 && Math.abs(y-37.25)<1e-5;
                }""")
                dock=page.locator('.match-dock')
                await expect(dock).to_be_in_viewport()
                for key in ['events','tools','actions']:
                    await dock.locator(f'[data-target="{key}"]').click()
                    await expect(page.locator(f'.match-side [data-group="{key}"]').first).to_be_visible()
                await dock.locator('.dock-sub').click()
                modal=page.locator('.match-subs')
                await modal.locator('.grid > .col').first.locator('button').nth(3).click()
                await modal.locator('.sub-suggest').click()
                await expect(modal.locator('.sub-confirm .panel')).to_be_in_viewport()
                await expect(modal.get_by_role('button',name='确认换人')).to_be_enabled()
                # Closing without confirmation is a no-op, including after rotation.
                await page.locator('.modal-h button').last.click()
                assert await page.evaluate('NX.UI.App.matchS.teams[0].subsLeft')==4
            assert not errors,errors
            print("PASS mobile scoreboard, controls, substitution recommendations and cancellation")
            print("Live Canvas: equipped player moved to GK, no repeated render exceptions.")
        finally:await b.close()
if __name__=="__main__":asyncio.run(main())
