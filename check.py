"""Run python check.py locally, or pass the live HTTPS site as the only argument."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
from urllib.parse import urljoin
import sys
from playwright.sync_api import sync_playwright

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

live = len(sys.argv) > 1
if live:
    base = sys.argv[1]
else:
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory='site'))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/'

proof = Path('proof')
proof.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    for path in ['','pause-or-silence.html','before-marriage.html','when-to-seek-help.html','home.html',
                 'couples.html','premarital.html','individual.html','hypnotherapy.html']:
        response = page.goto(urljoin(base, path), wait_until='load')
        assert response.ok
        assert response.body() == (Path('site') / (path or 'index.html')).read_bytes(), path
        assert page.locator('h1').count() == 1
        assert not page.locator('dialog,.picker,.piko-chat__wave').count()
        assert 'پیش‌نمایش' not in page.locator('body').inner_text()
        assert page.locator('footer a[href="https://nobat.ir/20534"]').count()
        assert page.locator('footer a[href="tel:+989902044824"]').count()
        assert not any(number in response.text() for number in ('98912','۰۹۱۲','حضوری در میدان'))
        assert page.locator('.directory a').count() >= 10
        for href in page.locator('a[href*=".html"]').evaluate_all('(links)=>links.map(a=>a.pathname)'):
            assert (Path('site') / href.lstrip('/')).is_file()
        assert page.evaluate("""() => [...document.links].every(a=>a.origin!==location.origin ||
            a.pathname!==location.pathname || !a.hash || document.getElementById(a.hash.slice(1)))""")
        page.evaluate("document.querySelectorAll('img').forEach(i=>i.loading='eager')")
        page.evaluate("Promise.all(Array.from(document.images, i=>i.decode()))")
        page.evaluate('document.fonts.ready')
        for w in [320,375,390,721,851,1024,1440]:
            page.set_viewport_size({'width':w,'height':844 if w<600 else 900})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (w,path)
            if w in (390,1440) and path in ('','pause-or-silence.html'):
                label = ('live-' if live else '') + ('article-' if path else '') + str(w)
                page.screenshot(path=proof/(label+'.jpg'), quality=90)
                if not path:
                    page.screenshot(path=proof/(label+'-full.jpg'), full_page=True, quality=90)
        if not path:
            assert page.locator('.cards a').count() == 3
            for link in page.locator('.cards a').all():
                assert (Path('site') / link.get_attribute('href')).is_file()
            page.set_viewport_size({'width':390,'height':844})
            page.locator('#toggle').click()
            page.locator('nav a[href="#faq"]').click()
            assert not page.locator('nav').is_visible()
            page.locator('summary').first.click()
            assert page.locator('details[open] p').first.is_visible()
        elif page.locator('article').count():
            assert page.locator('aside a[href^="https://"]').count() == 1
        print('PASS', path or '/', flush=True)
    assert not errors, errors
    browser.close()
if not live:
    server.shutdown()
