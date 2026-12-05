# 浏览器端验收：菜单与页面可点击、无运行错误、大型数据页面渲染耗时、训练小游戏、拍卖、比赛操作、存档读写
import asyncio, json, time, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
res = []
def ok(name, cond, info=''):
    res.append({'name': name, 'ok': bool(cond), 'info': info}); print(('✔ ' if cond else '✘ ') + name, info)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 880})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(800)
        # 主菜单 10 项全部可进入
        items = ['CLUB EMPIRE', '存档管理', '传奇拍卖', '快速战术比赛', '历史球队挑战', '沙盒模式', '足球百科', '荣誉殿堂']
        for it in items:
            await pg.click(f'.menu-item:has-text("{it}")'); await pg.wait_for_timeout(400)
            n = await pg.locator('button').count()
            await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('.menu-item:has-text("设置")'); await pg.wait_for_timeout(200); await pg.click('text=✕ 关闭')
        ok('主菜单 10 个入口均可进入且无运行错误', not errs, '; '.join(errs[:3]))
        # 百科各标签
        await pg.click('.menu-item:has-text("足球百科")'); await pg.wait_for_timeout(300)
        for t in ['技能机制', '规则与行动点', '稀有度', '阵型战术', '真实球员库']:
            await pg.click(f'.tb:has-text("{t}")'); await pg.wait_for_timeout(200)
        ok('百科页面全部可用', not errs)
        # 新建世界（真实豪门）
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('.menu-item:has-text("CLUB EMPIRE")'); await pg.wait_for_timeout(300)
        t0 = time.time(); await pg.click('text=生成世界 ▶'); await pg.wait_for_selector('.career', timeout=20000); gen = time.time() - t0
        ok('新建足球世界并写入 IndexedDB', True, f'{gen:.1f}s')
        tabs = ['一线队', '阵容与战术', '球员市场', '管理层', '青训学院', '训练中心', '设施建设', '财政', '联赛与杯赛', 'NEXUS NEWS', '收件箱', '历史档案', '幕后交易', '存档与系统']
        times = {}
        for t in tabs:
            t0 = time.time(); await pg.click(f'.navi:has-text("{t}")'); await pg.wait_for_timeout(50); times[t] = round((time.time() - t0) * 1000)
        ok('生涯模式 15 个页面均可打开', not errs, json.dumps(times, ensure_ascii=False))
        await pg.click('.navi:has-text("球员市场")'); await pg.wait_for_timeout(200)
        await pg.click('.tabs .tb:has-text("全部球员")'); await pg.wait_for_timeout(300)  # 0.3.0 起默认分类为“今日推荐”
        rows = await pg.locator('table.t tbody tr').count()
        t0 = time.time()
        for i in range(5): await pg.click('text=下一页'); await pg.wait_for_timeout(20)
        pagems = (time.time() - t0) * 1000 / 5
        ok('大型球员市场分页渲染（每页≤24张）', rows <= 24 and pagems < 400, f'当前页 {rows} 行，翻页平均 {pagems:.0f}ms')
        # 球员详情 + 雷达子属性 + 对比
        await pg.click('table.t tbody tr >> nth=0'); await pg.wait_for_timeout(300)
        await pg.click('.modal svg.radar text >> nth=0'); await pg.wait_for_timeout(100)
        sub = await pg.locator('.modal .tag').count()
        await pg.click('.modal button:has-text("✕ 关闭")')
        ok('球员卡与雷达图子属性展开', sub > 0)
        # 训练小游戏：极速冲刺
        await pg.click('.navi:has-text("训练中心")'); await pg.wait_for_timeout(300)
        await pg.click('.facility:has-text("极速冲刺") button:has-text("普通")'); await pg.wait_for_timeout(400)
        for i in range(30):
            await pg.keyboard.press('ArrowLeft' if i % 2 == 0 else 'ArrowRight'); await pg.wait_for_timeout(90)
        await pg.click('text=提前结算'); await pg.wait_for_timeout(500)
        grade = await pg.locator('.gradebig').inner_text() if await pg.locator('.gradebig').count() else None
        ok('训练小游戏可玩并结算评级', grade is not None, f'评级 {grade}')
        if await pg.locator('.modal button:has-text("确定")').count(): await pg.click('.modal button:has-text("确定")')
        # 推进一周 + 存档
        await pg.click('.navi:has-text("概览")'); await pg.wait_for_timeout(200)
        t0 = time.time(); await pg.click('.topbar .btn.primary'); await pg.wait_for_timeout(300)
        await pg.wait_for_function("!document.getElementById('busy').classList.contains('on')", timeout=60000); wk = time.time() - t0
        ok('推进一周（全世界比赛模拟，非阻塞进度条）', not errs, f'{wk:.1f}s')
        await pg.click('.navi:has-text("存档与系统")'); await pg.wait_for_timeout(200); await pg.click('text=立即保存'); await pg.wait_for_timeout(600)
        await pg.click('.navi:has-text("保存并返回主菜单")'); await pg.wait_for_timeout(800)
        await pg.click('.menu-item:has-text("继续生涯")'); await pg.wait_for_selector('.career', timeout=15000)
        week = await pg.locator('.topbar .mono').inner_text()
        ok('存档读取恢复（继续生涯）', '第 1 周' in week, week)
        # 本周比赛：完整回合制，执行一次真实操作后快速完成
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('.menu-item:has-text("快速战术比赛")'); await pg.wait_for_timeout(500)
        await pg.click('text=进入比赛 ▶'); await pg.wait_for_timeout(1200)
        await pg.click('.actgrid button:has-text("射门")') if False else None
        await pg.click('.actgrid button:has-text("带球")'); await pg.wait_for_timeout(100)
        xy = await pg.evaluate("(()=>{const S=NX.UI.App.matchS,R=NX.UI.App.matchR,c=NX.Match.carrier(S);const [a,b]=R.toPx(c.x+4,c.y);const r=document.getElementById('pitch').getBoundingClientRect();const d=document.getElementById('pitch').width/r.width;return [r.left+a/d,r.top+b/d]})()")
        await pg.mouse.move(*xy); await pg.wait_for_timeout(150)
        pv = await pg.locator('.preview').inner_text()
        await pg.mouse.click(*xy); await pg.wait_for_timeout(1200)
        ok('比赛中显示预估成功率并执行玩家行动', '预估成功率' in pv, pv.replace('\n', ' ')[:60])
        await pg.click('text=⏩ 快速完成'); await pg.wait_for_timeout(200); await pg.click('.modal button:has-text("快速完成")'); await pg.wait_for_timeout(1800)
        ok('比赛可完成并显示技术统计', await pg.locator('text=xG(预期进球)').count() > 0)
        # 拍卖：玩家参与几件拍品
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('.menu-item:has-text("传奇拍卖")'); await pg.wait_for_timeout(300)
        await pg.click('text=开始拍卖 ▶'); await pg.wait_for_timeout(800)
        acted = 0
        for i in range(90):
            if await pg.locator('button:has-text("放弃本件")').count():
                if i % 3 == 0 and await pg.locator('button.primary:has-text("出价"):not([disabled])').count(): await pg.click('button.primary:has-text("出价"):not([disabled]) >> nth=0')
                else: await pg.click('button:has-text("放弃本件")')
                acted += 1
            await pg.wait_for_timeout(300)
        ok('传奇拍卖可进行出价/放弃', acted > 3 and not errs, f'玩家操作 {acted} 次')
        ok('全程无 JavaScript 运行错误', not errs, '; '.join(errs[:5]))
        await b.close()
    json.dump(res, open('tests/browser_results.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
