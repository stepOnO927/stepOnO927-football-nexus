# UPDATE V 浏览器验收：FOOTLOOP 购物流程、国家队开档与比赛推进、手机 App、虚拟互联网、小游戏、关系网、颁奖典礼；无运行错误；截图
import asyncio, sys, os, re
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
SHOT = os.path.join(os.path.dirname(__file__), 'shots_v'); os.makedirs(SHOT, exist_ok=True)
res = []
def ok(name, cond, info=''):
    res.append((name, bool(cond))); print(('✔ ' if cond else '✘ ') + name, info)
bad_text = []
async def close_modals(pg):
    t = await pg.evaluate("document.body.innerText")
    for k in ['[object', 'undefined', 'NaN']:
        if k in t: bad_text.append(k + ' @ ' + t[max(0, t.find(k) - 40):t.find(k) + 20].replace('\n', ' '))
    await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(e=>e.remove())")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text and 'version.json' not in m.text and 'Failed to load resource' not in m.text else None)  # 沙盒里外网图片会被拦截，图片失败另行检查回退
        await pg.goto(URL); await pg.wait_for_timeout(800)
        ok('主菜单有两个独立入口', await pg.locator('.menu-item:has-text("CLUB EMPIRE")').count() == 1 and await pg.locator('.menu-item:has-text("NATIONAL LEGACY")').count() == 1)
        await pg.screenshot(path=f'{SHOT}/01_menu.png')
        # 俱乐部生涯：新建世界
        await pg.click('.menu-item:has-text("CLUB EMPIRE")'); await pg.wait_for_timeout(300)
        await pg.click('text=生成世界 ▶'); await pg.wait_for_selector('.career', timeout=30000); await pg.wait_for_timeout(500)
        await close_modals(pg)
        # FOOTLOOP
        await pg.evaluate("NX.Footloop.open(NX.UI.App.w)"); await pg.wait_for_selector('.fl-app'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{SHOT}/02_footloop_home.png')
        pages = await pg.locator('.fl-nav span').all_inner_texts()
        for t in pages:
            await pg.click(f'.fl-nav span:text-is("{t}")'); await pg.wait_for_timeout(120)
        ok(f'FOOTLOOP {len(pages)} 个页面均可打开', len(pages) >= 15 and not errs, '; '.join(errs[:2]))
        # 实物照片：有照片的商品显示 <img>，加载失败时自动换回示意图（沙盒没有外网，正好检验回退）
        await pg.click('.fl-nav span:text-is("首页")'); await pg.wait_for_timeout(150)
        await pg.select_option('select:has(option[value="1"]:text("只看有实物照片"))', '1'); await pg.wait_for_timeout(800)
        # 图片是懒加载：逐张滚动到可见位置，让每张卡片都真正加载一次
        await pg.evaluate("(async()=>{for(const c of document.querySelectorAll('.fl-card .fl-photo')){c.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,60));}})()"); await pg.wait_for_timeout(1500)
        ph = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('.fl-card')];const p=c.filter(x=>x.querySelector('.fl-photo'));const ok=p.filter(x=>{const i=x.querySelector('.fl-photo img');return (i.complete&&i.naturalWidth>0)||x.querySelector('.fl-photo svg').parentElement.style.display==='block'});return [c.length,p.length,ok.length]})()")
        await pg.screenshot(path=f'{SHOT}/02b_footloop_photos.png')
        ok('“只看有实物照片”筛选：每张卡片都是照片或回退示意图', ph[0] >= 20 and ph[0] == ph[1] == ph[2], f'{ph[0]} 款，照片 {ph[1]}，显示正常 {ph[2]}')
        await pg.select_option('select:has(option[value="1"]:text("只看有实物照片"))', ''); await pg.wait_for_timeout(150)
        money0 = await pg.evaluate("NX.UI.App.w.clubs[NX.UI.App.w.userClub].money")
        await pg.locator('.fl-card').first.click(); await pg.wait_for_timeout(250)
        await pg.screenshot(path=f'{SHOT}/03_footloop_detail.png')
        await pg.locator('button:has-text("加入购物车")').first.click(); await pg.wait_for_timeout(150)
        await pg.click('.fl-nav span:text-is("购物车")'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=f'{SHOT}/04_cart.png')
        await pg.locator('button:has-text("确认下单并支付")').first.click(); await pg.wait_for_timeout(300)
        money1 = await pg.evaluate("NX.UI.App.w.clubs[NX.UI.App.w.userClub].money")
        orders = await pg.evaluate("NX.UI.App.w.gear.orders.length")
        ok('在界面中下单：扣款并生成订单', money1 < money0 and orders >= 1, f'€{money0 - money1:.0f}，订单 {orders}')
        await pg.click('.fl-nav span:text-is("装备仓库")'); await pg.wait_for_timeout(250)
        await pg.screenshot(path=f'{SHOT}/05_locker.png')
        await pg.click('.fl-nav span:text-is("对比")'); await pg.wait_for_timeout(150)
        await close_modals(pg)
        # 球员详情（六边形装备层）
        await pg.evaluate("NX.UI.showPlayer(NX.UI.App.w.players[NX.UI.App.w.clubs[NX.UI.App.w.userClub].lineup.slots[5]], NX.UI.App.w)"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{SHOT}/06_player_gear_radar.png')
        await close_modals(pg)
        # 手机 / 浏览器 / 小游戏 / 关系网 / 个人生涯 / 拍卖
        for js, name in [("NX.Universe.browser(NX.UI.App.w)", '07_browser'), ("NX.Games.open(NX.UI.App.w)", '08_games'), ("NX.Universe.relations(NX.UI.App.w)", '09_relations'), ("NX.Universe.career(NX.UI.App.w)", '10_career'), ("NX.Universe.auction(NX.UI.App.w)", '11_auction')]:
            await pg.evaluate(js); await pg.wait_for_timeout(350); await pg.screenshot(path=f'{SHOT}/{name}.png'); await close_modals(pg)
        ok('浏览器、小游戏、关系网、个人生涯、特殊拍卖均可打开', not errs, '; '.join(errs[:2]))
        # 虚拟互联网 11 个站点逐个打开
        n = await pg.evaluate("NX.Universe.SITES.length"); await pg.evaluate("NX.Universe.browser(NX.UI.App.w)"); await pg.wait_for_timeout(200)
        await close_modals(pg)
        ok(f'虚拟互联网站点数 = {n}', n >= 11)
        # 小游戏逐个启动
        await pg.evaluate("NX.Games.open(NX.UI.App.w)"); await pg.wait_for_timeout(200)
        cnt = await pg.locator('.modal-bg .panel.click').count()
        for i in range(cnt):
            await pg.locator('.modal-bg .panel.click').nth(i).click(); await pg.wait_for_timeout(250)
            if i == 1: await pg.screenshot(path=f'{SHOT}/12_game_penalty.png')
            await close_modals(pg); await pg.evaluate("NX.Games.open(NX.UI.App.w)"); await pg.wait_for_timeout(150)
        await close_modals(pg)
        ok(f'{cnt} 款小游戏均可启动', cnt >= 12 and not errs, '; '.join(errs[:2]))
        # 颁奖典礼（用当前世界生成）
        await pg.evaluate("(()=>{const w=NX.UI.App.w;for(let i=0;i<4;i++)NX.Season.advanceWeek(w);NX.World2.holdCeremony(w);NX.Universe.ceremony(w,w.year);})()"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'{SHOT}/13_ceremony.png'); await close_modals(pg)
        ok('颁奖典礼可播放', not errs, '; '.join(errs[:2]))
        # 国家队生涯
        await pg.goto(URL); await pg.wait_for_timeout(600)
        await pg.click('.menu-item:has-text("NATIONAL LEGACY")'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{SHOT}/14_nat_select.png')
        await pg.locator('.panel.click:has-text("冰岛")').first.click(); await pg.wait_for_timeout(200)
        await pg.locator('button:has-text("国家队生涯 ▶")').click()
        await pg.wait_for_selector('.navi:has-text("国家队征召")', timeout=60000); await pg.wait_for_timeout(500)
        await close_modals(pg)
        await pg.screenshot(path=f'{SHOT}/15_nat_home.png')
        tabs = await pg.locator('.navi').all_inner_texts()
        for t in tabs:
            if any(k in t for k in ['浏览器', 'Games', '主菜单', '个人', '颁奖']): continue
            await pg.locator(f'.navi:text-is("{t}")').first.click(); await pg.wait_for_timeout(200)
            if '征召' in t: await pg.screenshot(path=f'{SHOT}/16_nat_squad.png')
            if '科技树' in t: await pg.screenshot(path=f'{SHOT}/17_nat_dev.png')
        ok('国家队生涯所有页面均可打开', not errs, '; '.join(errs[:2]))
        await pg.locator('.navi').first.click(); await pg.wait_for_timeout(200)
        wk0 = await pg.evaluate("NX.UI.App.w.week")
        for _ in range(6):
            btn = pg.locator('button:has-text("快速模拟")')
            if await btn.count(): await btn.first.click(); await pg.wait_for_timeout(1500); await close_modals(pg); continue
            nb = pg.locator('button.btn.primary', has_text=re.compile('▶|先进行'))
            if not await nb.count(): print('  buttons:', (await pg.locator('button').all_inner_texts())[:12]); break
            await nb.first.click(timeout=8000); await pg.wait_for_timeout(1200); await close_modals(pg)
        wk1 = await pg.evaluate("NX.UI.App.w.week"); caps = await pg.evaluate("Object.values(NX.UI.App.w.nation.table||{}).length")
        await pg.screenshot(path=f'{SHOT}/18_nat_after.png')
        ok('国家队赛季可推进（比赛 / 快速模拟）', wk1 > wk0 and not errs, f'第 {wk0} 周 → 第 {wk1} 周；' + '; '.join(errs[:2]))
        ok('全程无运行错误', not errs, '; '.join(errs[:4]))
        ok('界面没有 [object / undefined / NaN 文本', not bad_text, ' | '.join(bad_text[:6]))
        await b.close()
    print(f"\n{sum(1 for _, o in res if o)}/{len(res)} 通过")
    sys.exit(0 if all(o for _, o in res) else 1)
asyncio.run(main())
