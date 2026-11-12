"""Run only against a separately verified, immutable Vercel Preview.
Requires Playwright. Credentials stay in a local file and never enter reports.
"""
import argparse,json,time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

parser=argparse.ArgumentParser()
parser.add_argument('--verified',required=True)
parser.add_argument('--access',required=True)
parser.add_argument('--output',required=True)
parser.add_argument('--browser',required=True)
args=parser.parse_args()
verified=json.loads(Path(args.verified).read_text())
assert verified['environment']=='preview' and verified['readyState']=='READY'
assert verified['projectId']=='prj_nHYYwcdMEARjyDUjaVH3kugqUlW4'
assert verified['branch'].startswith('codex/')
origin=verified['origin'];parsed=urlsplit(origin)
assert parsed.scheme=='https' and parsed.hostname.endswith('.vercel.app')
assert parsed.hostname not in ['singcanton.com','www.singcanton.com','cantonese-song-learning.vercel.app']
bypass=json.loads(Path(args.access).read_text())['bypass']
out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
report={'preview':verified,'checks':[],'consoleErrors':[],'pageErrors':[],'httpErrors':[],'blockedRequests':[],'screenshots':[]}
def passed(name,details=None):report['checks'].append({'name':name,'result':'pass','details':details})

def watch(context):
 def guard(route):
  url=route.request.url
  if not url.startswith(origin+'/'):
   report['blockedRequests'].append(url.split('?')[0]);route.abort('blockedbyclient');return
  route.continue_()
 context.route('**/*',guard)
 def attach(page):
  page.on('pageerror',lambda error:report['pageErrors'].append(str(error)))
  page.on('console',lambda msg:report['consoleErrors'].append(msg.text) if msg.type=='error' else None)
  page.on('response',lambda response:report['httpErrors'].append({'status':response.status,'url':response.url.split('?')[0]}) if response.status>=400 else None)
  page.on('framenavigated',lambda frame:origin_check(frame) if frame==page.main_frame else None)
 def origin_check(frame):
  if frame.url not in ['about:blank'] and not frame.url.startswith(origin+'/'):raise AssertionError('Navigation left verified Preview')
 context.on('page',attach)

def screenshot(page,name):
 page.screenshot(path=str(out/name),full_page=True);report['screenshots'].append(str(out/name))

try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,executable_path=args.browser,args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required'])
  context=browser.new_context(viewport={'width':1440,'height':1000},extra_http_headers={'x-vercel-protection-bypass':bypass},permissions=['microphone'],service_workers='block')
  watch(context)
  context.add_init_script("if(navigator.mediaDevices){const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);window.__qaStreams=[];navigator.mediaDevices.getUserMedia=async(...args)=>{const stream=await original(...args);window.__qaStreams.push(stream);return stream;}}")
  page=context.new_page()
  page.goto(origin+'/learn/',wait_until='networkidle')
  expect(page.locator('a.learning-card')).to_have_count(10)
  report['browserCapabilities']=page.evaluate("({mediaRecorder:!!window.MediaRecorder,recognition:!!(window.SpeechRecognition||window.webkitSpeechRecognition),cantoneseVoices:speechSynthesis.getVoices().filter(v=>/^yue|^zh[-_]HK/i.test(v.lang)).map(v=>({name:v.name,lang:v.lang}))})")
  live=page.evaluate("fetch('./preview-revision.json').then(r=>r.json())")
  assert live['revision']==verified['revision'];passed('preview revision in browser')
  screenshot(page,'desktop-scenarios.png')
  lessons=page.locator('a.learning-card').evaluate_all('(items)=>items.map(a=>({href:a.getAttribute("href"),title:a.textContent}))')
  counts=[]
  for lesson in lessons:
   page.goto(origin+'/learn/'+lesson['href'],wait_until='networkidle')
   expect(page.locator('.dialogue-card').first).to_be_visible()
   counts.append(page.locator('.dialogue-card').count())
   assert page.locator('ruby rt').count()>0
  assert sum(counts)==102;passed('all ten lessons and 102 dialogue lines',counts)
  page.goto(origin+'/learn/#vocabulary',wait_until='networkidle')
  expect(page.locator('.dialogue-card')).to_have_count(155)
  page.get_by_label('词汇分类').select_option('numbers');expect(page.locator('.dialogue-card')).to_have_count(101)
  page.get_by_label('搜索词汇').fill('99');expect(page.locator('.dialogue-card')).to_have_count(1)
  page.get_by_label('搜索词汇').fill('no-such-word-zz');expect(page.locator('.dialogue-card')).to_have_count(0)
  page.get_by_label('词汇分类').select_option('');page.get_by_label('搜索词汇').fill('奶茶');expect(page.locator('.dialogue-card')).to_have_count(1)
  passed('155 words, 0–100 numbers and search/empty state')
  page.evaluate("localStorage.setItem('singcanton:v1:words', 'existing-song-words')")
  page.get_by_role('button',name='收藏',exact=True).click()
  page.get_by_role('link',name='课程收藏',exact=True).click();expect(page.locator('.dialogue-card')).to_have_count(1)
  page.reload(wait_until='networkidle');expect(page.locator('.dialogue-card')).to_have_count(1)
  assert page.evaluate("localStorage.getItem('singcanton:v1:words')")=='existing-song-words';passed('favorites persist and preserve song data')
  page.get_by_role('button',name='跟读',exact=True).click();expect(page.locator('#practice')).to_be_visible()
  page.get_by_label('转写／手动输入',exact=True).fill('奶 茶！');page.get_by_role('button',name='比较文字',exact=True).click()
  assert page.locator('.diff .equal').count()==2 and page.locator('.diff .replace').count()==0
  page.locator('#transcript').fill('凍奶茶');page.get_by_role('button',name='比较文字',exact=True).click();expect(page.locator('.diff .extra')).to_have_count(1)
  page.locator('#transcript').fill('奶水');page.get_by_role('button',name='比较文字',exact=True).click();expect(page.locator('.diff .replace')).to_have_count(1)
  passed('punctuation normalization and added/replaced text feedback')
  assert not page.locator('.consent input').is_checked();passed('ASR opt-in defaults off')
  page.get_by_role('button',name='开始录音',exact=True).click()
  expect(page.locator('.practice-status')).to_contain_text('录音中',timeout=15000)
  page.wait_for_timeout(900)
  page.get_by_role('button',name='结束录音',exact=True).click()
  expect(page.locator('.practice-status')).to_contain_text('录音已保存')
  expect(page.locator('#practice audio')).to_be_visible()
  page.locator('#practice audio').evaluate('(audio)=>audio.play()')
  page.wait_for_function('document.querySelector("#practice audio").currentTime > 0.05')
  passed('real MediaRecorder capture and replay with synthetic microphone')
  screenshot(page,'desktop-practice.png')
  assert page.evaluate("window.__qaStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))")
  page.get_by_role('button',name='开始录音',exact=True).click()
  expect(page.locator('.practice-status')).to_contain_text('录音中')
  page.get_by_role('link',name='粤拼课堂',exact=True).click()
  expect(page.locator('.tone-buttons button')).to_have_count(6)
  page.wait_for_function("window.__qaStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))",timeout=3000)
  expect(page.locator('#global-status')).to_have_text('')
  passed('microphone tracks released on stop and navigation')
  expect(page.locator('.tone-buttons button')).to_have_count(6)
  contours=[]
  for i in range(6):
   page.locator('.tone-buttons button').nth(i).click()
   contours.append(page.locator('.tone-graph path').last.get_attribute('d'))
   expect(page.locator('.tone-buttons button').nth(i)).to_have_attribute('aria-pressed','true')
  assert len(set(contours))==6
  assert page.locator('.syllable-grid').nth(0).locator('button').count()==19
  assert page.locator('.syllable-grid').nth(1).locator('button').count()==39
  passed('six tone curves, 19 initials and 39 finals')
  for width in [360,390,768,1440]:
   page.set_viewport_size({'width':width,'height':900})
   for section in ['scenarios','vocabulary','jyutping','lesson/cha-chaan-teng','sources']:
    page.goto(origin+'/learn/#'+section,wait_until='networkidle')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),(width,section,'horizontal overflow')
   if width==390:
    page.goto(origin+'/learn/#jyutping',wait_until='networkidle');screenshot(page,'mobile-jyutping.png')
  passed('no horizontal overflow across five views at 360/390/768/1440px')
  page.goto(origin+'/learn/#sources',wait_until='networkidle')
  expect(page.locator('.source-list article')).to_have_count(9)
  page.get_by_role('link',name='完整许可证',exact=True).click();expect(page.locator('body')).to_contain_text('MIT License')
  passed('source registry and served MIT license')
  page.goto(origin+'/learn/',wait_until='networkidle')
  page.keyboard.press('Tab');assert page.evaluate('document.activeElement.tagName')=='A'
  passed('keyboard focus available')
  # Explicitly denied media and unsupported recognition are deterministic browser cases.
  context2=browser.new_context(extra_http_headers={'x-vercel-protection-bypass':bypass},service_workers='block')
  watch(context2)
  context2.add_init_script("""if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('Denied for QA','NotAllowedError')}});Object.defineProperty(window,'SpeechRecognition',{value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined});""")
  denied=context2.new_page();denied.goto(origin+'/learn/#lesson/greetings',wait_until='networkidle')
  denied.get_by_role('button',name='跟读',exact=True).first.click()
  expect(denied.locator('.consent input')).to_be_disabled()
  denied.get_by_role('button',name='开始录音',exact=True).click();expect(denied.locator('.practice-status')).to_contain_text('权限被拒绝')
  expect(denied.get_by_role('button',name='开始录音',exact=True)).to_be_enabled()
  passed('permission-denied recovery and ASR unavailable fallback (injected)')
  context2.close();context.close();browser.close()
 assert not report['consoleErrors'],report['consoleErrors']
 assert not report['pageErrors'],report['pageErrors']
 assert not report['httpErrors'],report['httpErrors']
 assert not report['blockedRequests'],report['blockedRequests']
 report['result']='pass'
except Exception as error:
 report['result']='fail';report['failure']=str(error)
 raise
finally:
 (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print(json.dumps({'result':report.get('result'),'checks':len(report['checks']),'report':str(out/'report.json'),'failure':report.get('failure')},ensure_ascii=False))
