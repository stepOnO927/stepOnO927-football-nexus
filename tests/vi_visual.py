# UPDATE VI 视觉验收：在真实浏览器里逐个打开 App 与历史选择界面，截图（docs/shots/update_vi/），
# 并检查：运行错误、界面中出现 [object / undefined / NaN、手机内是否出现双重滚动条、图片加载失败数量。
import asyncio, sys, os, re, json
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
OUT = os.path.join(os.path.dirname(__file__), '..', 'docs', 'shots', 'update_vi'); os.makedirs(OUT, exist_ok=True)
res, bad, errs = [], [], []
def ok(n, c, info=''): res.append((n, bool(c))); print(('✔ ' if c else '✘ ') + n, info)
async def shot(pg, name, phone=True):
    t = await pg.evaluate("document.body.innerText")
    for k in ['[object', 'undefined', 'NaN']:
        if k in t: bad.append(f'{name}: …{t[max(0, t.find(k) - 30):t.find(k) + 15]}…'.replace('\n', ' '))
    if phone:
        el = await pg.query_selector('.os-phone') or await pg.query_selector('.os-root')
        if el: await el.screenshot(path=f'{OUT}/{name}.png'); return
    await pg.screenshot(path=f'{OUT}/{name}.png')
async def scrollers(pg):
    return await pg.evaluate("""(()=>{const ph=document.querySelector('.os-phone')||document.body;return [...ph.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);return (s.overflowY=='auto'||s.overflowY=='scroll')&&e.scrollHeight>e.clientHeight+2&&e.offsetParent}).map(e=>e.className.toString().slice(0,24))})()""")
async def app(pg, a, wait=900):
    await pg.evaluate("NX.OS.closeApp && NX.OS.closeApp()"); await pg.wait_for_timeout(260)
    await pg.evaluate(f"NX.OS.openApp('{a}')"); await pg.wait_for_timeout(wait)
async def click(pg, sel, n=0, wait=700):
    loc = pg.locator(sel)
    if await loc.count() > n: await loc.nth(n).click(); await pg.wait_for_timeout(wait); return True
    return False
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'Failed to load resource' not in m.text and 'version.json' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(600)
        # 历史球队选择 → 开始
        await pg.click('.menu-item:has-text("HISTORY")'); await pg.wait_for_timeout(600)
        await pg.click('.hist-club:has-text("巴塞罗那")'); await pg.wait_for_timeout(500)
        await click(pg, '.hist-ticks button:has-text("2010–11")', 0, 500)
        await shot(pg, '40_history_select', False)
        tl = await pg.query_selector('.hist-tl'); await tl.screenshot(path=f'{OUT}/41_history_timeline.png')
        for t in ['2005–06', '2010–11', '2014–15']: await click(pg, f'.hist-cmppick button:has-text("{t}")', 0, 250)
        el = await pg.query_selector('.hist-cmp'); await el.screenshot(path=f'{OUT}/42_history_compare.png')
        ok('历史球队选择 / 时间轴 / 对比', not errs, '; '.join(errs[:2]))
        await pg.click('button:has-text("开始 ▶")'); await pg.wait_for_selector('.career', timeout=90000); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(e=>e.remove())")
        await pg.evaluate("(()=>{const w=NX.UI.App.w;for(let i=0;i<4;i++)NX.Season.advanceWeek(w);})()")
        await pg.screenshot(path=f'{OUT}/43_history_career.png')
        # 手机
        await pg.evaluate("NX.OS.open(NX.UI.App.w)"); await pg.wait_for_timeout(700); await shot(pg, '01_lockscreen')
        await pg.evaluate("document.querySelector('.os-lock') && document.querySelector('.os-lock').click()"); await pg.wait_for_timeout(600); await shot(pg, '02_home')
        if await click(pg, '.os-phone .os-island', 0, 600): await shot(pg, '03_island_expanded')
        await pg.evaluate("NX.OS.close(true); NX.OS.open(NX.UI.App.w)"); await pg.wait_for_timeout(500); await pg.evaluate("document.querySelector('.os-lock') && document.querySelector('.os-lock').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("NX.OS.closeApp && NX.OS.closeApp()"); await pg.wait_for_timeout(300)
        S = {}
        # 航空
        await app(pg, 'air'); await shot(pg, '04_air_home'); S['air'] = await scrollers(pg)
        if await click(pg, '.air-cta'): await shot(pg, '05_air_search')
        if await click(pg, '.air-fc'): await shot(pg, '07_air_cabin_seat')
        await app(pg, 'air'); await pg.evaluate("document.querySelector('.os-body') && document.querySelector('.os-body').scrollTo(0, 99999)"); await pg.wait_for_timeout(300)
        if await click(pg, '.air-jet') or await click(pg, '.air-acrow'): await shot(pg, '06_air_aircraft')
        # 酒店
        await app(pg, 'stay'); await shot(pg, '08_stay_home'); S['stay'] = await scrollers(pg)
        if await click(pg, '.stay-card'):
            await shot(pg, '09_stay_detail'); await pg.evaluate("(()=>{const r=document.querySelector('.stay-rv');if(r)r.scrollIntoView();})()"); await pg.wait_for_timeout(300); await shot(pg, '10_stay_reviews')
        # 球鞋
        await app(pg, 'footloop'); await shot(pg, '11_footloop_home'); S['footloop'] = await scrollers(pg)
        if await click(pg, '.fl2-card'):
            await shot(pg, '12_boot_detail'); await pg.evaluate("document.querySelector('.fl2-radwrap') && document.querySelector('.fl2-radwrap').scrollIntoView()"); await pg.wait_for_timeout(300); await shot(pg, '13_boot_hexagon')
        # 采购
        await app(pg, 'supply'); await shot(pg, '14_supply_home'); S['supply'] = await scrollers(pg)
        if await click(pg, '.sp2-card'): await shot(pg, '15_supply_detail')
        # 房地产
        await app(pg, 'estate'); await shot(pg, '16_estate'); S['estate'] = await scrollers(pg)
        await click(pg, '.es2-types button:has-text("球场")', 0, 400)
        if await click(pg, '.es2-card'): await shot(pg, '17_stadium_detail')
        # 球员市场
        await app(pg, 'market'); await shot(pg, '18_market'); S['market'] = await scrollers(pg)
        if await click(pg, '.mk-row'): await shot(pg, '19_player_detail')
        await app(pg, 'market')
        if await click(pg, '.mk-zones button:has-text("传奇专区")'):
            await pg.wait_for_timeout(1500); await shot(pg, '18b_market_legends')
            if await click(pg, '.mk-row', 0, 1500): await shot(pg, '19b_real_player_detail')
        # 员工
        await app(pg, 'staff'); await click(pg, '.k-tab:has-text("人才库")', 0, 500); await shot(pg, '20_staff_market')
        if await click(pg, '.stf-card'): await shot(pg, '21_staff_resume')
        # 邮件 / 聊天
        await app(pg, 'mail'); S['mail'] = await scrollers(pg)
        if await click(pg, '.ml-row'): await shot(pg, '22_mail')
        await app(pg, 'chat'); rows = pg.locator('.ch-row'); n = await rows.count(); dm = grp = None
        for i in range(min(n, 12)):
            txt = await rows.nth(i).inner_text()
            if grp is None and ('群' in txt or '组' in txt or '董事会' in txt): grp = i
            elif dm is None and not ('群' in txt or '组' in txt or '董事会' in txt): dm = i
        if grp is not None: await rows.nth(grp).click(); await pg.wait_for_timeout(600); await shot(pg, '24_team_group_chat')
        if dm is None:
            await app(pg, 'chat'); await click(pg, '.ch-new', 0, 500); await click(pg, '.ch-mem', 0, 500)
            inp = pg.locator('.ch-input input, .ch-input textarea, textarea');
            if await inp.count(): await inp.first.fill('今天训练表现不错，继续保持。'); await click(pg, '.ch-send', 0, 1500)
        else:
            await app(pg, 'chat'); await pg.locator('.ch-row').nth(dm).click(); await pg.wait_for_timeout(600)
        await shot(pg, '23_private_chat')
        # 新闻 / 社交 / 银行 / 赞助 / 日历 / 浏览器
        await app(pg, 'news'); await shot(pg, '25_news_headline'); S['news'] = await scrollers(pg)
        if await click(pg, '.nw-lead'): await shot(pg, '26_news_article')
        await app(pg, 'social'); await shot(pg, '27_social'); S['social'] = await scrollers(pg)
        await app(pg, 'bank'); await click(pg, '.k-tab:has-text("流水")', 0, 500); await shot(pg, '28_bank_ledger')
        await app(pg, 'sponsor')
        if await click(pg, '.sh-card'):
            await click(pg, '.sh-btn:has-text("签约")', 0, 600)
        await app(pg, 'sponsor'); await click(pg, '.k-tab:has-text("我的合同")', 0, 500); await shot(pg, '29_sponsor_tasks')
        await app(pg, 'calendar'); await shot(pg, '30_calendar')
        await app(pg, 'browser'); await shot(pg, '31_browser')
        for a in ['tube', 'reddit', 'wiki', 'careerlink', 'games', 'awards', 'maps', 'settings', 'assets', 'phonebook']:
            await app(pg, a); await shot(pg, f'5x_{a}'); S[a] = await scrollers(pg)
        dbl = {k: v for k, v in S.items() if len([x for x in v if 'os-body' not in x and 'hscroll' not in x and 'scroll' not in x.lower()]) > 0}
        ok('各 App 只有内容区域纵向滚动（无双重滚动条）', not dbl, json.dumps(dbl, ensure_ascii=False)[:300])
        miss = await pg.evaluate("[...(NX.Assets&&NX.Assets.missing||[])]")
        ok('本地图片加载失败', len(miss) == 0, f'{len(miss)} 张：' + ', '.join(miss[:8]))
        await pg.evaluate("NX.OS.close && NX.OS.close(true)")
        # 国家队开局（历史版本）
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.click('.menu-item:has-text("NATIONAL LEGACY")'); await pg.wait_for_timeout(500)
        await pg.locator('.panel.click:has-text("巴西")').first.click(); await pg.wait_for_timeout(400)
        await click(pg, 'button:has-text("2002 世界杯")', 0, 600)
        await shot(pg, '44_national_version', False)
        await pg.locator('button:has-text("国家队生涯 ▶")').click(); await pg.wait_for_selector('.navi:has-text("国家队征召")', timeout=90000); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(e=>e.remove())")
        await pg.locator('.navi:has-text("国家队征召")').first.click(); await pg.wait_for_timeout(500)
        await shot(pg, '45_national_start', False)
        ok('国家队历史版本开局', not errs, '; '.join(errs[:2]))
        ok('全程无运行错误', not errs, ' | '.join(errs[:5]))
        ok('界面无 [object / undefined / NaN 文本', not bad, ' | '.join(bad[:6]))
        await b.close()
    print(f"\n{sum(1 for _, o in res if o)}/{len(res)} 通过")
asyncio.run(main())
