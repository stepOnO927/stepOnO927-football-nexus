# 浏览器验收：旧版本存档自动备份+迁移+恢复、转会市场新界面与实际签约、俱乐部手机/出行/灵动岛、新版本提示与缓存绕过、更新公告
import asyncio, json, sys, gzip, shutil, os
from playwright.async_api import async_playwright
SITE = '/tmp/nx_site'
res = []
def ok(name, cond, info=''):
    res.append({'name': name, 'ok': bool(cond), 'info': info}); print(('✔ ' if cond else '✘ ') + name, info)
async def main():
    shutil.rmtree(SITE, ignore_errors=True); shutil.copytree('dist', SITE)
    import subprocess
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8770'], cwd=SITE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    URL = 'http://localhost:8770/index.html'
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            pg = await b.new_page(viewport={'width': 1500, 'height': 950})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
            await pg.goto(URL); await pg.wait_for_timeout(1000)
            # 1) 放入一份真正由旧版本（0.2.0，当前线上版本）生成的存档记录
            rec = json.loads(gzip.decompress(open('tests/fixtures/saves/v020_mid.json.gz', 'rb').read()))['rec']
            raw = json.loads(rec['data']); money0 = raw['clubs'][raw['userClub']]['money']; squad0 = sorted(raw['clubs'][raw['userClub']]['squad'])
            await pg.evaluate("""rec => new Promise((res, rej) => { const r = indexedDB.open('football-nexus', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'id' }); r.onsuccess = () => { const t = r.result.transaction('saves', 'readwrite'); t.objectStore('saves').put(rec); t.oncomplete = () => res(true); t.onerror = () => rej(t.error); }; })""", rec)
            await pg.click('.menu-item:has-text("存档管理")'); await pg.wait_for_timeout(600)
            note = await pg.locator('text=部分存档来自旧版本').count()
            await pg.screenshot(path='docs/shots/10_saves_old_version.png')
            ok('存档管理识别旧版本存档并提示自动备份', note > 0)
            await pg.click(f'.panel:has-text("{rec["name"]}") button:has-text("读取")'); await pg.wait_for_timeout(2500)
            mig = await pg.locator('.modal:has-text("存档已从旧版本迁移")').count()
            await pg.screenshot(path='docs/shots/11_migration_notice.png')
            st = await pg.evaluate("(()=>{const w=NX.UI.App.w;const c=w.clubs[w.userClub];return {money:c.money,squad:c.squad.slice().sort(),sv:w.saveVersion,cur:NX.SAVE_VERSION,year:w.year,week:w.week}})()")
            ok('旧存档读取后自动迁移，资金/阵容/赛季进度保持不变', mig > 0 and st['money'] == money0 and st['squad'] == squad0 and st['sv'] == st.get('cur', 5) and st['year'] == raw['year'] and st['week'] == raw['week'], f"资金 {money0}→{st['money']}，阵容 {len(squad0)} 人，存档 v{st['sv']}")
            await pg.click('.modal button:has-text("✕ 关闭")')
            # 2) 转会市场
            await pg.click('.navi:has-text("球员市场")'); await pg.wait_for_timeout(800)
            tabs = await pg.locator('.tabs .tb').all_inner_texts()
            need = ['补强首发', '紧急引援', '全球球星', '传奇殿堂', '自由球员', '豪门弃将', '隐藏宝藏', '青年天才', '租借专区', '低价清仓', '退休边缘', '技能专家']
            ok('转会市场 12 个独立分类', all(any(n in t for t in tabs) for n in need), ' '.join(tabs))
            await pg.screenshot(path='docs/shots/12_market_picks.png')
            await pg.click('.tabs .tb:has-text("自由球员")'); await pg.wait_for_timeout(400)
            await pg.click('label:has-text("只显示预算以内且有加盟意愿") input'); await pg.wait_for_timeout(600)
            await pg.locator('select').filter(has_text='按性价比').select_option('ratio'); await pg.wait_for_timeout(600)
            rows = await pg.locator('table.t tbody tr').count()
            will = await pg.locator('table.t tbody tr:has-text("✓ 愿意")').count()
            await pg.screenshot(path='docs/shots/13_market_viable_free.png')
            ok('“预算以内且有加盟意愿”筛选 + 性价比排序', rows > 0 and will == rows, f'{rows} 行全部显示“愿意”')
            # 实际签约第一名
            money1 = await pg.evaluate("NX.UI.App.w.clubs[NX.UI.App.w.userClub].money")
            name = (await pg.locator('table.t tbody tr >> nth=0 >> td >> nth=1').inner_text()).strip()
            await pg.click('table.t tbody tr >> nth=0'); await pg.wait_for_timeout(500)
            # 0.5.7 起签约改为“写签约邮件”，对方 1–5 周后回信
            await pg.click('.modal button:has-text("写签约邮件")'); await pg.wait_for_timeout(500)
            await pg.screenshot(path='docs/shots/14_offer_modal.png')
            await pg.click('.modal button:has-text("发送正式报价")'); await pg.wait_for_timeout(1200)
            neg = await pg.evaluate("(NX.UI.App.w.negotiations?.offers||[]).length")
            ok('通过界面向自由球员发出签约邮件（进入谈判）', neg >= 1, f'{name[:20]}')
            # 3) 手机（0.5.0 起为 NEXUS OS）/ 出行 / 灵动岛
            await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(e=>e.remove())"); await pg.click('#phone-btn'); await pg.wait_for_timeout(700)
            await pg.evaluate("document.querySelector('.os-lock') && document.querySelector('.os-lock').click()"); await pg.wait_for_timeout(600)
            await pg.screenshot(path='docs/shots/15_phone_home.png')
            apps = await pg.locator('.os-phone .os-ico').count()
            await pg.evaluate("NX.OS.openApp('air')"); await pg.wait_for_timeout(900)
            await pg.screenshot(path='docs/shots/16_phone_travel.png')
            booked = await pg.evaluate("""(()=>{const w=NX.UI.App.w,T=NX.Travel,c=w.clubs[w.userClub];const cities=T.cities(w);const to=cities.map(x=>x.city).find(x=>x!==c.city);
              const fl=T.flights(w,c.city,to,w.week+1,1);const f=fl&&fl[0];if(!f)return 0;const m0=c.money;const r=T.bookFlight(w,f,f.cabins[0].cabin,1,{});return r&&r.ok&&c.money<m0?Object.keys(T.trips(w)).length:0})()""")
            ok('NEXUS OS 手机（0.5.0 起 20+ 个 App），可预订航班（写入世界状态并扣费）', apps >= 20 and booked, f'App {apps} 个，预订 {booked}')
            await pg.evaluate("NX.OS.close(true)"); await pg.wait_for_timeout(300)
            for _ in range(4):
                await pg.click('button:has-text("推进一周")'); await pg.wait_for_timeout(300)
                if await pg.locator('.modal button:has-text("快速模拟")').count(): await pg.click('.modal button:has-text("快速模拟")')
                await pg.wait_for_timeout(5000)
                if await pg.locator('.os-island.has:not(.in-phone)').count(): break
            isl = await pg.locator('.os-island.has:not(.in-phone)').first.inner_text() if await pg.locator('.os-island.has:not(.in-phone)').count() else ''
            await pg.screenshot(path='docs/shots/17_dynamic_island.png')
            ok('周推进后灵动岛推送新消息/转会机会', len(isl) > 0, isl[:60])
            # 4) 新版本提示：线上 version.json 换成新构建
            v = json.load(open(SITE + '/version.json')); v['build'] = 'nextbuild01'; v['version'] = '0.3.1'; json.dump(v, open(SITE + '/version.json', 'w'))
            await pg.evaluate("NX.Update.check(false)"); await pg.wait_for_timeout(800)
            has = await pg.locator('.modal:has-text("发现新版本")').count()
            await pg.screenshot(path='docs/shots/18_update_prompt.png')
            later = await pg.locator('.modal button:has-text("稍后更新")').count(); now = await pg.locator('.modal button:has-text("保存并立即更新")').count()
            ok('发现新版本时弹出提示（保存并立即更新 / 稍后更新）', has and later and now)
            await pg.click('.modal button:has-text("稍后更新")'); await pg.wait_for_timeout(300)
            await pg.evaluate("NX.Update.check(false)"); await pg.wait_for_timeout(600)
            ok('选择“稍后更新”后不会立刻再次打扰', await pg.locator('.modal:has-text("发现新版本")').count() == 0)
            await pg.evaluate("NX.Update.check(true)"); await pg.wait_for_timeout(600)
            shutil.copy('dist/version.json', SITE + '/version.json')  # 模拟新版本已部署：重新加载后版本一致
            await pg.click('.modal button:has-text("保存并立即更新")'); await pg.wait_for_timeout(4500)
            ok('“保存并立即更新”先保存，再带版本参数重新加载（绕过旧缓存）', 'v=nextbuild01' in pg.url, pg.url)
            # 5) 备份与恢复
            await pg.click('.menu-item:has-text("存档管理")'); await pg.wait_for_timeout(700)
            bk = await pg.locator('text=更新前自动备份').count()
            await pg.screenshot(path='docs/shots/19_backups.png')
            n0 = await pg.locator('.panel:has(button:has-text("读取"))').count()
            await pg.click('button:has-text("恢复为新存档") >> nth=0'); await pg.wait_for_timeout(800)
            n1 = await pg.locator('.panel:has(button:has-text("读取"))').count()
            ok('更新前自动备份存在，可恢复为新存档（不覆盖原存档）', bk > 0 and n1 == n0 + 1, f'存档 {n0}→{n1}')
            # 6) 更新公告
            await pg.click('button:has-text("← 主菜单")'); await pg.wait_for_timeout(400)
            await pg.click('.menu-item:has-text("更新公告")'); await pg.wait_for_timeout(400)
            cl = await pg.locator('.modal').inner_text()
            await pg.screenshot(path='docs/shots/20_changelog.png')
            ok('更新公告与版本历史', '0.5.0' in cl and '0.3.0' in cl and '0.2.0' in cl and '存档格式' in cl)
            ok('全程无 JavaScript 运行错误', not errs, '; '.join(errs[:4]))
            await b.close()
    finally:
        srv.terminate()
    json.dump(res, open('tests/update_browser_results.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
