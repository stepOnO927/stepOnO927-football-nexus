"""Exercise the local-only build from disk with the browser network offline."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse
import os
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument('--no-build', action='store_true', help='Test an existing portable artifact')
args = parser.parse_args()
file = Path('local-build/football-nexus.html').resolve()
env = dict(os.environ, NEXUS_REQUIRE_AUTH='0', NEXUS_SUPABASE_URL='', NEXUS_SUPABASE_PUBLISHABLE_KEY='')
command = ['node', 'build.js', '--portable']
cloud = dict(env, NEXUS_REQUIRE_AUTH='1')
failure = subprocess.run(command, env=cloud, capture_output=True, text=True)
assert failure.returncode and '单文件版只支持独立本机存档' in failure.stderr
if not args.no_build:
    subprocess.run(command, env=env, check=True)
assert file.is_file() and file.stat().st_size, file

with sync_playwright() as pw:
    if os.getenv('MATCH_BROWSER') == 'webkit':
        browser = pw.webkit.launch()
    else:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/usr/bin/google-chrome'))
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page.set_default_timeout(60000)
    page.set_default_navigation_timeout(120000)
    # WebKit blocks the local file itself with set_offline, so intercept
    # all web traffic and leave the file protocol available.
    for scheme in ('http', 'https'):
        page.route(scheme + '://**', lambda route: route.abort('internetdisconnected'))
    if browser.browser_type.name != 'webkit':
        page.context.set_offline(True)
    errors = []
    page.on('pageerror', lambda ex: errors.append(str(ex)))
    try:
        page.goto(file.as_uri())
        page.wait_for_function("NX.UI.App.screen==='menu'")
        assert page.evaluate('NX.localFile && !NX.PUBLIC_AUTH.url && !NX.PUBLIC_AUTH.key && !NX.Account.configured && !NX.CloudSaves')
        assert page.evaluate("""async () => {
          for (let i = 0; i < 7; i++) {
            const atlas = new Image();
            atlas.src = NX.localPortraits(i);
            await atlas.decode();
            if (!atlas.naturalWidth || !atlas.src.startsWith('blob:')) return false;
          }
          const img = new Image();
          img.src = NX.Elite.portrait(0).url;
          await img.decode();
          return img.naturalWidth && img.src.startsWith('blob:');
        }""")
        key = page.evaluate("""async () => {
          const w=NX.World.create({seed:'offline',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
          const record=await NX.Save.save(w,null,'离线验收');
          return [record.id,w.userClub,w.week];
        }""")
        page.reload()
        page.wait_for_function("NX.UI.App.screen==='menu'")
        assert page.evaluate("""async id => {
          const {resolvedId,w}=await NX.Save.load(id);
          return [resolvedId,w.userClub,w.week];
        }""", key[0]) == key
        assert not errors, errors
        print('PASS file launch, embedded portraits, isolated save and reload', flush=True)
    finally:
        browser.close()
