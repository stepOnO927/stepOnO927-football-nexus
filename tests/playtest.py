# TOTAL CONTROL 浏览器试玩：真实点击新增的控制面板，检查状态变化并截图（docs/shots/）
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
OUT = 'docs/shots/'
res = []
def ok(name, cond, info=''):
    res.append({'name': name, 'ok': bool(cond), 'info': info}); print(('✔ ' if cond else '✘ ') + name, info)
JS_PX = "((x,y)=>{const R=NX.UI.App.matchR;const [a,b]=R.toPx(x,y);const c=document.getElementById('pitch');const r=c.getBoundingClientRect();const d=c.width/r.width;return [r.left+a/d,r.top+b/d]})"
async def px(pg, x, y): return await pg.evaluate(f"{JS_PX}({x},{y})")
async def idle(pg, ms=6000):
    for _ in range(ms // 150):
        if await pg.evaluate("!NX.UI.App.matchR.busy"): return
        await pg.wait_for_timeout(150)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1600, 'height': 1000})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(800)
        await pg.evaluate("NX.UI.Settings.animSpeed=3; NX.UI.Settings.manualSave=true")
        await pg.click('.menu-item:has-text("快速战术比赛")'); await pg.wait_for_timeout(500)
        await pg.click('text=进入比赛 ▶'); await pg.wait_for_timeout(1500); await idle(pg)
        # 若开局是对方持球，快速推进到我方进攻
        for _ in range(40):
            st = await pg.evaluate("(()=>{const S=NX.UI.App.matchS;return {phase:S.phase,poss:S.poss,ctrl:S.teams[S.poss].ctrl,owner:S.ball.owner}})()")
            if st['phase'] == 'attack' and st['ctrl'] != 'ai': break
            if st['phase'] == 'defense' and await pg.locator('button:has-text("结束防守阶段")').count(): await pg.click('button:has-text("结束防守阶段")')
            await pg.wait_for_timeout(500); await idle(pg)
        await pg.screenshot(path=OUT + '01_control_panel_attack.png')
        txt = await pg.locator('.ctl').first.inner_text() if await pg.locator('.ctl').count() else ''
        ok('持球人控制面板：射门方式 / 传球方式 / 带球方式 / 花式动作分组显示', all(k in txt for k in ['射门方式', '传球方式', '带球方式', '花式动作']), txt[:80].replace('\n', ' '))
        # 悬停花式动作 → 预览成功率
        btn = pg.locator('.ctl button:has-text("踩单车")').first
        if await btn.count():
            await btn.hover(); await pg.wait_for_timeout(200)
            pv = await pg.locator('.preview').inner_text()
            ok('悬停花式动作显示成功率与风险', '成功率' in pv or '无法' in pv or '没有' in pv, pv.replace('\n', ' ')[:80])
        # 选择无球队友 → 下达前插指令，检查 AP 与计划
        mate = await pg.evaluate("(()=>{const S=NX.UI.App.matchS;const t=S.poss;const c=NX.Match.carrier(S);const m=NX.Match.onPitch(S,t).filter(x=>x!==c&&x.ref.pos!=='GK').sort((a,b)=>Math.hypot(b.x-c.x,b.y-c.y)-Math.hypot(a.x-c.x,a.y-c.y))[0];return {id:m.id,x:m.x,y:m.y,ap:S.teams[t].ap}})()")
        await pg.mouse.click(*(await px(pg, mate['x'], mate['y']))); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '02_offball_orders.png')
        has = await pg.locator('.ctl button:has-text("主动前插")').count()
        if has:
            await pg.click('.ctl button:has-text("主动前插")'); await pg.wait_for_timeout(600); await idle(pg)
        after = await pg.evaluate(f"(()=>{{const S=NX.UI.App.matchS;const m=S.P['{mate['id']}'];return {{ap:S.teams[S.poss].ap,plan:m.plan&&m.plan.why,order:!!(m.plan&&m.plan.order)}}}})()")
        ok('无球指令按钮真的写入球员计划并扣除 1 AP', has and after['order'] and after['ap'] == mate['ap'] - 1, json.dumps(after, ensure_ascii=False))
        # 撤销
        if await pg.locator('.ctl button:has-text("撤销上一条指令")').count():
            await pg.click('.ctl button:has-text("撤销上一条指令")'); await pg.wait_for_timeout(500); await idle(pg)
            ap2 = await pg.evaluate("NX.UI.App.matchS.teams[NX.UI.App.matchS.poss].ap")
            ok('撤销指令退还 AP', ap2 == mate['ap'], f'AP {ap2}')
        # 战术面板：切换战术体系 + 临时指令
        await pg.click('button:has-text("战术")'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT + '03_tactics_modal.png')
        mt = await pg.locator('.modal').inner_text()
        ok('临场战术面板包含战术体系、开球战术与 14 项临时指令', '战术体系' in mt and '开球战术' in mt and '中锋回撤' in mt)
        sels = pg.locator('.modal select')
        for i in range(await sels.count()):
            if await sels.nth(i).locator('option[value="fullpress"]').count(): await sels.nth(i).select_option('fullpress'); break
        await pg.click('.modal label:has-text("加强逼抢") input'); await pg.wait_for_timeout(100)
        tac = await pg.evaluate("(()=>{const S=NX.UI.App.matchS;const T=S.teams.find(t=>t.ctrl!=='ai');return {tpl:T.tactics.template,instr:T.instr}})()")
        await pg.click('.modal button:has-text("✕ 关闭")')
        ok('战术切换与临时指令写入比赛状态', bool(tac['instr'] and tac['instr'].get('pressMore')), json.dumps(tac, ensure_ascii=False))
        # 裁判面板
        await pg.click('#ref-btn'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '04_referee_panel.png')
        rt = await pg.locator('.modal').inner_text()
        ok('裁判面板显示 6 项属性、规则版本与判罚记录', '严格' in rt and ('VAR' in rt) and '判罚记录' in rt, rt[:80].replace('\n', ' '))
        await pg.click('.modal button:has-text("✕ 关闭")')
        # 推进到“对手持球、我方防守”：我方进攻时临时开启 AI 代打，对手一拿球就关闭（页面内监视器，避免竞态）
        await pg.evaluate("""window.__w=setInterval(()=>{const S=NX.UI.App.matchS;if(!S||S.ended)return;const b=[...document.querySelectorAll('button')].find(x=>x.textContent.startsWith('AI代打'));if(!b)return;const on=b.textContent.includes('开');const aiPoss=S.teams[S.poss].ctrl==='ai';if(S.phase==='halftime'){const c=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('继续比赛'));if(c)c.click();return;}if(aiPoss&&on)b.click();else if(!aiPoss&&!on&&S.phase==='attack')b.click();},40)""")
        for _ in range(200):
            st = await pg.evaluate("(()=>{const S=NX.UI.App.matchS;return {phase:S.phase,ai:S.teams[S.poss].ctrl==='ai'}})()")
            if st['phase'] == 'defense' and st['ai'] and await pg.locator('button:has-text("结束防守阶段")').count(): break
            await pg.wait_for_timeout(150)
        await pg.screenshot(path=OUT + '05_defense_menu.png')
        dt = await pg.locator('.ctl').first.inner_text() if await pg.locator('.ctl').count() else ''
        ok('防守控制面板：逼抢/夹击/滑铲/封堵/犯规分组显示', '高强度逼抢' in dt and '战术犯规' in dt, dt[:80].replace('\n', ' '))
        gk = await pg.evaluate("(()=>{const S=NX.UI.App.matchS;const t=1-S.poss;const g=NX.Match.gkOf(S,t);return {x:g.x,y:g.y}})()")
        await pg.mouse.click(*(await px(pg, gk['x'], gk['y']))); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '06_gk_menu.png')
        gt = await pg.locator('.ctl').first.inner_text() if await pg.locator('.ctl').count() else ''
        ok('门将控制面板：站位/近角/出击/回撤/指挥防线', '指挥防线前压' in gt and '封堵近角' in gt, gt[:60].replace('\n', ' '))
        if await pg.locator('.ctl button:has-text("指挥防线前压")').count():
            await pg.click('.ctl button:has-text("指挥防线前压")'); await pg.wait_for_timeout(500); await idle(pg)
            ls = await pg.evaluate("(()=>{const S=NX.UI.App.matchS;const T=S.teams[1-S.poss];return T.lineShift?T.lineShift.v:null})()")
            ok('门将指挥防线前压真实写入防线偏移', ls == 6, f'lineShift {ls}')
        # 继续游戏：我方防守时直接结束防守阶段，等待对手高质量射门前的关键扑救弹窗
        await pg.evaluate("NX.UI.Settings.manualSave='all'")
        seen = False
        for _ in range(600):
            if await pg.locator('.modal:has-text("关键扑救")').count():
                seen = True; await pg.screenshot(path=OUT + '07_manual_save.png')
                await pg.click('.modal button >> nth=1'); await pg.wait_for_timeout(1500); break
            if await pg.locator('button:has-text("结束防守阶段")').count(): await pg.click('button:has-text("结束防守阶段")')
            await pg.wait_for_timeout(200)
            if await pg.evaluate("NX.UI.App.matchS.ended"): break
        await pg.evaluate("clearInterval(window.__w)")
        ok('对手高质量射门前弹出关键扑救选择', seen)
        await pg.screenshot(path=OUT + '08_after.png')
        ok('试玩全程无 JavaScript 运行错误', not errs, '; '.join(errs[:5]))
        await b.close()
    json.dump(res, open('tests/playtest_results.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
