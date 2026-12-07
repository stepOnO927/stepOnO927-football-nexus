"""Chromium smoke test of real national squad counts and player source links."""
import asyncio
import sys
from pathlib import Path
from playwright.async_api import async_playwright, expect


async def main():
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/index.html"
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        try:
            page = await browser.new_page(viewport={"width": 1280, "height": 800})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            html = Path("dist/index.html").read_text(encoding="utf-8")
            start = html.index("NX.PUBLIC_AUTH = ")
            finish = html.index(";", start)
            fixture = html[:start] + 'NX.PUBLIC_AUTH = {"url":"","key":""}' + html[finish:]
            await page.route(url, lambda route: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=fixture))
            await page.goto(url)
            counts = await page.evaluate("""() => {
                const w = NX.World.create({seed:'browser-national',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
                NX.UI.App.w = w;
                if (!NX.Classic.appoint(w, 'ESP').ok) throw Error('appointment failed');
                NX.UI.go('career',{tab:'national'});
                return {real:w.nation.squad.filter(id=>w.players[id].real).length,total:w.nation.squad.length};
            }""")
            assert counts["real"] >= 20 and counts["total"] == 26, counts
            await expect(page.locator(".classical-national").first).to_contain_text("首发实力")
            await page.evaluate("""() => {const w=NX.UI.App.w; const player=Object.values(w.players).find(p=>p.nationalArchive); NX.UI.showPlayer(player,w);}""")
            await expect(page.get_by_role("link", name="查看名单来源")).to_be_visible()
            assert not errors, errors
            print("National browser: real squad count, strength and archive source link passed.")
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
