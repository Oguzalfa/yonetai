"""Exercise the built app against a loopback server. Pass the Chromium executable."""
import sys, asyncio, threading, functools, http.server
from pathlib import Path
from playwright.async_api import async_playwright
import smoke as base

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

async def main():
    folder=Path(__file__).resolve().parents[1]/"dist"
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(folder)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox'])
        p=await b.new_page(viewport={'width':390,'height':844},locale='tr-TR',reduced_motion='reduce')
        errors=[]
        p.on('pageerror',lambda e:errors.append(e.stack))
        p.set_default_timeout(5000)
        await p.goto('http://127.0.0.1:'+str(server.server_port))
        await base.enter(p,'admin')
        loc=p.locator
        await loc('.ys-launch').click()
        async def tab(name):
            await loc('[data-ys=tab][data-value='+name+']').click()
            assert not await loc('[data-ys-error]').is_visible()
        async def save(**fields):
            for k,v in fields.items():
                await loc('.ys [name='+k+']').fill(v)
            await loc('.ys button[type=submit]').click()
            assert not await loc('[data-ys-error]').is_visible(),await loc('[data-ys-error]').inner_text()
        for width in [390,320,1440]:
            await p.set_viewport_size({'width':width,'height':844})
            for name in ['score','ask','memory','offers','share','handover','flow']:
                await tab(name)
                assert await p.evaluate("document.body.scrollWidth<=innerWidth"),(width,name)
                if width==390 and name=='score':
                    await p.wait_for_timeout(420)
                    await p.screenshot(path='/tmp/studio-mobile.png')
        await p.set_viewport_size({'width':390,'height':844})
        await tab('ask')
        for i,text in enumerate(['değişim','Geciken','Özet eksik','Karar önerisi','Katılım','Nakit','DEMO-ELK']):
            await loc('[data-ys=ask]').nth(i).click()
            assert text in await loc('.ys-report').inner_text(),await loc('.ys-report').inner_text()
        await tab('memory')
        await loc('.ys input[type=file]').set_input_files(dict(name="sample.png",mimeType="image/png",buffer=Path('/tmp/studio-mobile.png').read_bytes()))
        await save(title='QA Garanti',note='Yöneticiye özel')
        await loc('[data-scan-download]').wait_for()
        await p.reload()
        await tab('memory')
        async with p.expect_download() as info:
            await loc('[data-scan-download]').click()
        assert (await info.value).suggested_filename=='sample.png'
        await tab('offers')
        pdf=await b.new_page()
        await pdf.set_content('<p>Firma: Test Limited</p><p>Malzeme: Boya</p><p>Garanti 24 ay</p><p>GENEL TOPLAM 45.000,00 TL</p>')
        doc=await pdf.pdf()
        await pdf.close()
        await loc('.ys input[type=file]').set_input_files(dict(name='teklif.pdf',mimeType='application/pdf',buffer=doc))
        await loc('[data-ys=extract]').click()
        await loc('[data-text]').wait_for()
        assert await loc('.ys [name=price]').input_value()=='45000,00',await loc('[data-text]').input_value()
        assert await loc('.ys [name=title]').input_value()=='Test Limited'
        await save(project='Cephe')
        await loc('.ys article').wait_for()
        for i in [3,2,1]:
            await save(title='Firma '+str(i),project='Çatı',price=str(i*10000),scope='Kaplama',terms='Peşin',warranty='24 ay')
        assert 'Firma 1' in await loc('.ys article').nth(1).inner_text()
        assert '20.000,00' in await loc('.ys article').last.inner_text()
        await tab('handover')
        await save(**{'from':'Bir','to':'İki','cash':'325,50'})
        await loc('[name=ok1]').check()
        await save(note='Eksik evrak')
        assert '5 eksik' in await loc('.ys').inner_text()
        await p.emulate_media(media='print')
        assert await loc('.ys-sign').is_visible()
        await p.emulate_media(media='screen')
        await loc('[data-ys=record]').click()
        assert 'Eksik evrak' in await loc('.ys').inner_text()
        await tab('flow')
        await save(open='0',income='100',cost='5000',rate='50')
        assert await loc('.ys-negative').count()==6
        await tab('share')
        await loc('[data-ys=publish]').click()
        await p.set_viewport_size({'width':1440,'height':950})
        await base.leave(p,'changeSession')
        await base.enter(p,'resident')
        await loc('.ys-launch').click()
        body=await loc('.ys').inner_text()
        assert '4.500,00' in body and 'Firma 1' not in body and 'QA Garanti' not in body and 'henüz paylaşım' not in body,body
        assert not await loc('.ys nav').count()
        assert not errors,errors
        print('PASS · studio / 7 sections / 3 widths / role switch')
        await b.close()

asyncio.run(main())
