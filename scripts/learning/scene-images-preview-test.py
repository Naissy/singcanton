"""Check the image release only on its API-verified SingCanton Preview."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

parser=argparse.ArgumentParser()
parser.add_argument('--verified',required=True)
parser.add_argument('--access',required=True)
parser.add_argument('--expected-commit',required=True)
parser.add_argument('--output',required=True)
args=parser.parse_args()
verified=json.loads(Path(args.verified).read_text())
assert verified['projectId']=='prj_nHYYwcdMEARjyDUjaVH3kugqUlW4'
assert verified['environment']=='preview' and verified['readyState']=='READY'
assert verified['commit']==args.expected_commit and verified['branch'].startswith('codex/')
origin=verified['origin'];host=urlsplit(origin).hostname
assert host.endswith('.vercel.app') and host not in ['singcanton.com','www.singcanton.com','cantonese-song-learning.vercel.app']
bypass=json.loads(Path(args.access).read_text())['bypass']
out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
report={'preview':verified,'checks':[],'errors':[],'httpErrors':[],'blockedExternalRequests':[],'screenshots':[]}

def passed(name):report['checks'].append(name)

try:
 with sync_playwright() as playwright:
  browser=playwright.chromium.launch(headless=True,executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
  context=browser.new_context(viewport={'width':1440,'height':1000},extra_http_headers={'x-vercel-protection-bypass':bypass},service_workers='block')
  def guard(route):
   if not route.request.url.startswith(origin+'/'):
    report['blockedExternalRequests'].append(route.request.url.split('?')[0]);route.abort('blockedbyclient')
   else:route.continue_()
  context.route('**/*',guard)
  page=context.new_page()
  page.on('pageerror',lambda error:report['errors'].append(str(error)))
  page.on('response',lambda response:report['httpErrors'].append({'url':response.url,'status':response.status}) if response.status>=400 else None)
  def navigation(frame):
   if frame==page.main_frame and frame.url!='about:blank':assert frame.url.startswith(origin+'/'),'Navigation left verified Preview'
  page.on('framenavigated',navigation)
  page.goto(origin+'/learn/',wait_until='networkidle',timeout=45000)
  assert page.evaluate("fetch('./preview-revision.json').then(r=>r.json()).then(x=>x.revision)")==verified['revision']
  expect(page.locator('.scene-row')).to_have_count(96)
  expect(page.locator('.scene-art--thumbnail img')).to_have_count(96)
  expect(page.locator('.scene-placeholder')).to_have_count(0)
  assert page.locator('.scene-art--thumbnail img').evaluate_all("items=>items.every(i=>i.loading==='lazy'&&i.srcset.includes('480w')&&i.srcset.includes('960w')&&i.sizes.includes('66px'))")
  initially_loaded=page.locator('.scene-art--thumbnail img').evaluate_all('items=>items.filter(i=>i.complete&&i.naturalWidth>0).length')
  assert initially_loaded<96;report['initiallyLoadedCatalogImages']=initially_loaded
  # Force loading only in the test to verify every scene's actual image URL.
  page.locator('.scene-art--thumbnail img').evaluate_all("async items=>{for(const i of items)i.loading='eager';await Promise.all(items.map(i=>i.decode()));}")
  assert page.locator('.scene-art--thumbnail img').evaluate_all('items=>items.every(i=>i.naturalWidth>0&&i.currentSrc.includes("/480/"))')
  passed('96 scenario thumbnails decode successfully; normal page uses lazy responsive loading')
  page.locator('.scene-row').first.scroll_into_view_if_needed()
  page.screenshot(path=str(out/'desktop-scenarios.png'));report['screenshots'].append('desktop-scenarios.png')
  page.goto(origin+'/learn/#lesson/cha-chaan-teng',wait_until='networkidle')
  expect(page.locator('.chat-message')).to_have_count(11)
  cover=page.locator('.chat-cover img');expect(cover).to_be_visible();cover.evaluate('(image)=>image.decode()')
  assert cover.get_attribute('loading')=='eager' and cover.get_attribute('fetchpriority')=='high'
  assert '/960/' in cover.evaluate('image=>image.currentSrc')
  expect(page.locator('.scene-navigation img')).to_have_count(96)
  expect(page.locator('.chat-message .translation')).to_have_count(11)
  assert page.locator('.chat-message rt').count()>0
  passed('Dialogue cover selects the large image; all sidebar scenes, Jyutping and meanings remain present')
  page.locator('.chat-header .scene-save-button').click()
  page.get_by_role('link',name='我的收藏',exact=True).click()
  expect(page.locator('.saved-scenes img')).to_have_count(1)
  page.reload(wait_until='networkidle');expect(page.locator('.saved-scene-link')).to_have_count(1)
  page.locator('.saved-scene-link').click();expect(page.locator('.chat-heading h1')).to_have_text('茶餐厅吃早餐')
  page.locator('.chat-header .scene-save-button').click()
  page.get_by_label('搜索其他场景',exact=True).fill('看医生')
  page.get_by_role('navigation',name='其他场景',exact=True).get_by_role('link',name='看医生',exact=False).click()
  expect(page.locator('.chat-heading h1')).to_have_text('看医生')
  assert page.locator('.chat-cover img').get_attribute('src').endswith('/doctor.webp')
  passed('Scene favorites survive reload; sidebar navigation updates the corresponding cover')
  for width in [375,768,1440]:
   page.set_viewport_size({'width':width,'height':950})
   for route in ['scenarios','lesson/cha-chaan-teng']:
    page.goto(origin+'/learn/#'+route,wait_until='networkidle')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,route)
    if route.startswith('lesson'):
     page.locator('.chat-cover img').evaluate('(image)=>image.decode()')
     assert page.locator('.chat-cover img').evaluate('i=>{const r=i.getBoundingClientRect();return r.width>0&&Math.abs(r.width/r.height-1.5)<.02}')
   page.evaluate('scrollTo(0,0)')
   filename=f'lesson-{width}.png';page.screenshot(path=str(out/filename));report['screenshots'].append(filename)
  passed('375/768/1440px layouts preserve the illustration aspect ratio without horizontal overflow')
  page.locator('.chat-cover img').dispatch_event('error')
  expect(page.locator('.chat-cover .scene-placeholder')).to_contain_text('茶餐厅吃早餐')
  expect(page.locator('.chat-message')).to_have_count(11)
  passed('Image error fallback keeps the lesson title and full dialogue usable')
  # Verify the new navigation entry on the existing song library, within Preview.
  page.goto(origin+'/songs/',wait_until='networkidle')
  learn=page.locator('[data-header-learn]');expect(learn).to_be_visible()
  for width in [375,1440]:
   page.set_viewport_size({'width':width,'height':950})
   assert page.locator('[data-site-header]').evaluate('e=>e.getBoundingClientRect().right<=innerWidth+1')
  learn.click();expect(page).to_have_url(origin+'/learn/')
  expect(page.locator('.scene-row')).to_have_count(96)
  passed('Existing song-library navigation opens the published classroom')
  assert not report['errors'],report['errors']
  assert not report['httpErrors'],report['httpErrors']
  context.close();browser.close();report['result']='pass'
except Exception as error:
 report['result']='fail';report['failure']=str(error);raise
finally:
 (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print(json.dumps({'result':report.get('result'),'checks':len(report['checks']),'failure':report.get('failure'),'report':str(out/'report.json')},ensure_ascii=False))
