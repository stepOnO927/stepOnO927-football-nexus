# 视觉验收：真实浏览器中观看比赛（截图序列），并检查连续移动、检查器、实验室与门将动作
import asyncio, sys, json, math
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'docs/visual'
async def positions(pg):
    return await pg.evaluate("""() => { const R = NX.UI.App.matchR; if (!R) return null; const o = {}; for (const id in R.disp) o[id] = [R.disp[id].x, R.disp[id].y]; return { p: o, ball: [R.ball.x, R.ball.y], busy: R.busy }; }""")
async def main():
    import os; os.makedirs(OUT, exist_ok=True)
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 880})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(600)
        # 1) 快速比赛：AI vs AI，观看并截图序列
        await pg.click('.menu-item:has-text("快速战术比赛")'); await pg.wait_for_timeout(500)
        await pg.click('text=进入比赛 ▶'); await pg.wait_for_timeout(1200)
        btn = pg.locator('button:has-text("AI代打")')
        if await btn.count(): await btn.first.click()
        await pg.wait_for_timeout(400)
        # 采样：每 250ms 记录显示坐标，统计“动画过程中有多少无球球员在移动”
        samples = []
        for i in range(48):
            samples.append(await positions(pg)); await pg.wait_for_timeout(250)
            if i % 6 == 0: await pg.screenshot(path=f'{OUT}/match_{i//6:02d}.png')
        moving = []
        for a, c in zip(samples, samples[1:]):
            if not a or not c: continue
            n = sum(1 for k in a['p'] if k in c['p'] and math.hypot(a['p'][k][0]-c['p'][k][0], a['p'][k][1]-c['p'][k][1]) > 0.15)
            moving.append(n)
        res['movingPerFrame'] = round(sum(moving)/max(1,len(moving)), 1)
        res['framesWithMany'] = sum(1 for n in moving if n >= 8)
        res['frames'] = len(moving)
        # 2) 打开检查器截图
        await pg.click('#insp-btn'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'{OUT}/inspector.png')
        res['inspectorPanel'] = await pg.locator('.insp').is_visible()
        # 单步：冻结后单步
        await pg.click('#insp-pause'); await pg.wait_for_timeout(300); a1 = await positions(pg); await pg.wait_for_timeout(600); a2 = await positions(pg)
        frozen = all(math.hypot(a1['p'][k][0]-a2['p'][k][0], a1['p'][k][1]-a2['p'][k][1]) < 0.01 for k in a1['p'])
        res['freezeWorks'] = frozen
        await pg.click('#insp-step'); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/inspector_step.png')
        # 3) 实验室：门将单刀 / 传中 / 身后球（慢放截图）
        for sc, name in [('G05', 'gk_1v1'), ('G12', 'gk_cross'), ('G10', 'gk_sweep'), ('G03', 'gk_close'), ('T04', 'tactic_counter'), ('T03', 'tactic_overlap')]:
            await pg.goto(URL); await pg.wait_for_timeout(400)
            await pg.click('.menu-item:has-text("比赛实验室")'); await pg.wait_for_timeout(400)
            await pg.locator(f'tr:has-text("{sc}") button').first.click(); await pg.wait_for_timeout(500)
            shots = 0
            for i in range(10):
                await pg.wait_for_timeout(260)
                await pg.screenshot(path=f'{OUT}/{name}_{i:02d}.png', clip={'x': 0, 'y': 40, 'width': 1060, 'height': 760}); shots += 1
        # 4) 实验室拖拽编辑站位
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('.menu-item:has-text("比赛实验室")'); await pg.wait_for_timeout(400)
        await pg.locator('tr:has-text("T10") button').first.click(); await pg.wait_for_timeout(600)
        await pg.click('#insp-edit'); await pg.wait_for_timeout(900)
        info = await pg.evaluate("""() => { const S = NX.UI.App.matchS, R = NX.UI.App.matchR; const id = S.teams[0].on[9]; const m = S.P[id]; return { id, x: m.x, y: m.y }; }""")
        p0 = await pg.evaluate("(a) => NX.UI.App.matchR.toScreen ? NX.UI.App.matchR.toScreen(a[0], a[1]) : null", [info['x'], info['y']])
        if p0:
            await pg.mouse.move(p0[0], p0[1]); await pg.mouse.down(); await pg.mouse.move(p0[0] + 60, p0[1] + 40, steps=6); await pg.mouse.up()
            after = await pg.evaluate("(id) => { const m = NX.UI.App.matchS.P[id]; return [m.x, m.y]; }", info['id'])
            res['dragMoved'] = round(math.hypot(after[0] - info['x'], after[1] - info['y']), 1)
        await pg.screenshot(path=f'{OUT}/lab_edit.png', clip={'x': 0, 'y': 40, 'width': 1060, 'height': 760})
        await pg.click('#insp-edit'); await pg.wait_for_timeout(1500)
        res['errors'] = errs[:5]
        await b.close()
    print(json.dumps(res, ensure_ascii=False))
    json.dump(res, open(f'{OUT}/visual_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
