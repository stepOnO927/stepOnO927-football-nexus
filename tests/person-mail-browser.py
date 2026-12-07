import asyncio
from pathlib import Path
from playwright.async_api import async_playwright,expect
async def main():
    url="http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        try:
            page=await b.new_page(viewport={"width":1100,"height":680})
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            html=Path("dist/index.html").read_text(encoding="utf-8");start=html.index("NX.PUBLIC_AUTH = ");finish=html.index(";",start)
            fixture=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[finish:]
            await page.route(url,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture));await page.goto(url)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'nation-scroll',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.Classic.appoint(w,'ESP');NX.UI.App.w=w;NX.UI.go('career',{tab:'national',nt:'squad'});}""")
            before=await page.evaluate("()=>w.nation.squad.length")
            content=page.locator(".career .content")
            assert await content.evaluate("x=>x.scrollHeight>x.clientHeight")
            await page.get_by_text("移出",exact=True).nth(15).click()
            assert await page.evaluate("()=>w.nation.squad.length")==before-1
            await content.hover();await page.mouse.wheel(0,1800);await page.wait_for_timeout(200)
            assert await content.evaluate("x=>x.scrollTop>0")
            await page.get_by_text("移出",exact=True).nth(2).click()
            assert await page.evaluate("()=>w.nation.squad.length")==before-2
            await page.evaluate("""()=>{NX.TheychatUI.generate=async()=>({response:'RESPOND: 我觉得明天训练应先关注恢复和传球。',engine:'test model'});NX.PersonMailUI.compose(w,'staff:'+w.clubs[w.userClub].staff.head);}""")
            await page.locator('[aria-label="邮件正文"]').fill("咱们讨论明天训练")
            await page.get_by_text("发送正式邮件",exact=True).click()
            await expect(page.get_by_text("test model",exact=False)).to_be_visible()
            assert await page.evaluate("()=>w.inbox.some(m=>m.personMail)&&NX.PersonMail.st(w).letters[0].status==='respond'")
            assert not errors,errors
            print("National removal scroll and formal mail UI passed with injected model response.")
        finally:await b.close()
if __name__=="__main__":asyncio.run(main())
