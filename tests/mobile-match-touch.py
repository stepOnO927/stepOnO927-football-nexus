from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv('MATCH_BROWSER')=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
 for width,height in [(390,844),(844,390),(320,568),(667,375),(430,932)]:
  p=b.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=2)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(15000)
  if os.getenv('MATCH_PORTABLE')=='1':
   # Loading the full embedded game can exceed the interaction timeout.
   p.set_default_navigation_timeout(120000)
   u=Path('local-build/football-nexus.html').resolve().as_uri()
   for scheme in ('http','https'):p.route(scheme+'://**',lambda r:r.abort('internetdisconnected'))
   if b.browser_type.name!='webkit':p.context.set_offline(True)
  else:
   u='http://127.0.0.1:8765/index.html'
   html=Path('dist/index.html').read_text();start=html.index('NX.PUBLIC_AUTH = ');end=html.index(';',start)
   p.route(u,lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=html[:start]+'NX.PUBLIC_AUTH = {"url":"","key":""}'+html[end:]))
  p.goto(u)
  p.evaluate("""()=>{window.w=NX.World.create({seed:'rescue',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});const c=w.clubs[w.userClub],opponent=Object.values(w.clubs).find(x=>x.id!==c.id);const home=NX.Club.teamSpec(w,c,'human'),away=NX.Club.teamSpec(w,opponent,'ai');NX.UI.App.w=w;NX.UI.go('match',{spec:{home,away,seed:'browser-gear'},title:'国家德比'});}""")
  p.wait_for_timeout(700)
  def tap(loc):loc.tap(timeout=15000)
  try:
   for key in ['events','tools','actions']:tap(p.locator('.match-dock [data-target='+key+']'))
   tap(p.locator('.match-dock .dock-sub'))
   modal=p.locator('.match-subs')
   tap(modal.locator('.grid > .col').first.locator('button').nth(1))
   tap(modal.locator('.sub-suggest'))
   tap(modal.get_by_role('button',name='确认换人'))
   assert p.evaluate('NX.UI.App.matchS.teams[0].subsLeft')==4
   tap(modal.get_by_role('button',name='场上自由换位'))
   tap(modal.locator('.grid > .col').first.locator('button').nth(2))
   tap(modal.locator('.grid > .col').nth(1).locator('button').nth(0))
   tap(modal.get_by_role('button',name='确认交换站位'))
   assert p.evaluate('NX.UI.App.matchS.teams[0].subsLeft')==4
   p.set_viewport_size({'width':height,'height':width})
   # Keep a new confirmation visible during the tap. The overlay should
   # never intercept a control even when its CSS animation is still active.
   assert p.evaluate("""() => {
    NX.UI.toast('换人完成','good');
    const note=document.querySelector('#toasts .toast:last-child');
    return !!note && getComputedStyle(note).pointerEvents==='none';
   }""")
   tap(p.locator('.modal-h button').last)
   assert not p.locator('.match-subs').count()
   assert not errors,errors
   assert p.evaluate("document.querySelector('.match').scrollWidth <= innerWidth+1")
   print(width,height,'PASS',flush=True)
  finally:
   p.close()
 b.close()
