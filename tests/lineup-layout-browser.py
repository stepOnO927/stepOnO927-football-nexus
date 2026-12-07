import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
    url = "http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        try:
            page = await browser.new_page(viewport={"width":1100,"height":720})
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            html = Path("dist/index.html").read_text(encoding="utf-8")
            start = html.index("NX.PUBLIC_AUTH = ")
            finish = html.index(";", start)
            fixture = html[:start] + 'NX.PUBLIC_AUTH = {"url":"","key":""}' + html[finish:]
            await page.route(url, lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=fixture))
            await page.goto(url)
            await page.evaluate("""()=>{window.w=NX.World.create({seed:'bench-layout-check',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});NX.UI.App.w=w;NX.UI.go('career',{tab:'lineup'});}""")
            for width in [1600,1280,1100,950,800,680,390,320]:
                await page.set_viewport_size({"width":width,"height":720})
                result = await page.evaluate("""()=>{const cards=[...document.querySelectorAll('.lineup-bench-card')];return {count:cards.length,bad:cards.flatMap(c=>{const r=c.getBoundingClientRect(),n=c.querySelector('.lineup-bench-name'),nr=n.getBoundingClientRect();return [...c.querySelectorAll('button')].filter(v=>{const b=v.getBoundingClientRect();return b.left<r.left-1||b.right>r.right+1||b.bottom>r.bottom+1}).map(b=>b.textContent).concat(nr.width<50||nr.height>24?['name '+n.textContent]:[]);}),scroll:document.querySelector('.lineup-bench-list').scrollWidth-document.querySelector('.lineup-bench-list').clientWidth};}""")
                assert result["count"] > 0 and not result["bad"] and result["scroll"] <= 1, (width,result)
            await page.set_viewport_size({"width":950,"height":680})
            original = await page.evaluate("()=>w.clubs[w.userClub].lineup.slots.slice()")
            await page.locator(".lineup-bench-card button").filter(has_text="排入首发").first.click()
            await page.locator(".lpitch .slot").nth(0).click()
            updated = await page.evaluate("()=>w.clubs[w.userClub].lineup.slots.slice()")
            assert updated[0] != original[0] and len(set(updated)) == 11
            assert not errors, errors
            print("Lineup: 8 viewport widths, horizontal names, contained buttons and bench-to-GK swap passed.")
        finally:
            await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
