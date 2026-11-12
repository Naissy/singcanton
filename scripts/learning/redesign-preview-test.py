"""Run only against a separately verified, immutable Vercel Preview.
Requires Playwright. Credentials stay in a local file and never enter reports.
"""
import argparse,json,time,re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

parser=argparse.ArgumentParser()
parser.add_argument('--verified',required=True)
parser.add_argument('--access',required=True)
parser.add_argument('--output',required=True)
parser.add_argument('--browser',required=True)
parser.add_argument('--expected-revision',help='Refuse to open a Preview verified for a different candidate')
parser.add_argument('--skip-native-speech',action='store_true',help='Skip only device-native speech completion checks; record the skip explicitly')
args=parser.parse_args()
verified=json.loads(Path(args.verified).read_text())
assert verified['environment']=='preview' and verified['readyState']=='READY'
if args.expected_revision:assert verified['revision']==args.expected_revision,'Verified Preview does not match the requested candidate'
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
  page=context.new_page();page.goto(origin+'/learn/',wait_until='networkidle')
  expect(page.get_by_role('heading',name='情景对话',exact=True)).to_be_visible()
  assert page.evaluate("fetch('./preview-revision.json').then(r=>r.json()).then(x=>x.revision)")==verified['revision']
  expect(page.get_by_role('tab')).to_have_count(3);expect(page.locator('.scene-row')).to_have_count(96)
  expect(page.locator('.review-note,.catalog-stats,.catalog-directory-heading')).to_have_count(0)
  expect(page.get_by_role('heading',name='场景目录',exact=True)).to_have_count(0)
  expect(page.locator('#content .scene-filters')).to_have_count(0)
  assert '待人工审校 · SingCanton 编写' not in page.locator('body').inner_text()
  expect(page.locator('.scene-placeholder')).to_have_count(96)
  expect(page.locator('#content img')).to_have_count(0)
  expect(page.locator('.scene-results .group-heading')).to_have_count(8)
  expect(page.locator('.catalog-directory [role=status]')).to_have_text('96 个场景 · 982 句对话')
  expect(page.locator('.scene-category-card')).to_have_count(8)
  for category in page.locator('.scene-category-card').evaluate_all('(cards)=>cards.map(card=>card.dataset.category)'):
   card=page.locator(f'.scene-category-card[data-category="{category}"]');card.click()
   expect(card).to_have_attribute('aria-pressed','true');expect(page.locator('.scene-category-card[aria-pressed=true]')).to_have_count(1)
   expect(card.locator('.category-card-arrow')).to_have_text('✓');expect(page.locator('.scene-row')).to_have_count(12)
   expect(page.locator('.scene-results .group-heading')).to_have_count(1)
   expect(page.locator('.featured-scene')).to_be_hidden()
  page.get_by_role('button',name='全部场景',exact=True).click();expect(page.locator('.scene-row')).to_have_count(96)
  expect(page.locator('.scene-category-card[aria-pressed=true]')).to_have_count(0);expect(page.locator('.featured-scene')).to_be_visible()
  page.evaluate('scrollTo(0,0)');passed('eight category cards filter twelve scenes each, reset restores 96; removed toolbar and headline stats stay absent')
  screenshot(page,'desktop-scenarios.png');passed('three tabs, compact featured lesson and 96 scene rows')
  before=page.url;page.locator('.scene-row .play-button').first.click();assert page.url==before
  passed('scene preview playback does not navigate')
  scene_links=page.locator('.scene-link').evaluate_all('(items)=>items.map(a=>a.getAttribute("href"))')
  assert len(scene_links)==len(set(scene_links))==96
  total=0
  for href in scene_links:
   page.evaluate('(href)=>{location.hash=href}',href)
   expect(page.locator('.scene-art--lesson')).to_have_attribute('data-scene',href.split('#lesson/')[1])
   expect(page.locator('.dialogue-card').first).to_be_visible();total+=page.locator('.dialogue-card').count()
   expect(page.locator('.chat-cover .scene-placeholder')).to_be_visible()
   expect(page.locator('.chat-avatar .avatar-placeholder')).to_have_count(page.locator('.chat-message').count())
   expect(page.locator('#content img')).to_have_count(0)
   assert page.locator('.chat-message').evaluate_all("items=>items.every(item=>item.querySelector('rt')?.checkVisibility()&&item.querySelector('.translation')?.checkVisibility())")
  assert total==982;passed('all 96 lessons and 982 lines with visible Jyutping, meanings and placeholders')
  page.goto(origin+'/learn/#lesson/portfolio-review',wait_until='networkidle')
  expect(page.locator('#line-portfolio-review-8 .annotation-notice')).to_be_visible()
  expect(page.locator('#line-portfolio-review-8 .reading-review rt')).to_have_text('leot2*')
  passed('flagged upstream reading remains visible with a human-review notice')
  page.goto(origin+'/learn/#lesson/birthday-dinner-plans',wait_until='networkidle')
  expect(page.locator('.chat-message')).to_have_count(10);expect(page.locator('.chat-outgoing')).to_have_count(5)
  expect(page.locator('.chat-navigation,.chat-round,.chat-explain-toggle')).to_have_count(0)
  expect(page.locator('.chat-learned-count,.learned-button')).to_have_count(0)
  assert '已学' not in page.locator('.chat-shell').inner_text()
  text_of_rows="rows=>rows.map(e=>[...e.querySelectorAll('.unit ruby,.punctuation')].map(n=>n.firstChild.textContent).join(''))"
  original=page.locator('.chat-text').evaluate_all(text_of_rows)
  expect(page.locator('.chat-outgoing .chat-speaker').first).to_have_text('你 · 阿聪')
  page.get_by_label('扮演角色',exact=True).select_option('嘉嘉')
  expect(page.locator('.chat-message').first).to_have_class(re.compile('chat-outgoing'))
  assert page.locator('.chat-text').evaluate_all(text_of_rows)==original
  page.get_by_label('扮演角色',exact=True).select_option('阿聪')
  sidebar=page.get_by_role('navigation',name='其他场景',exact=True);expect(sidebar.get_by_role('link')).to_have_count(96)
  page.get_by_label('其他场景分类',exact=True).select_option('scene-finance');expect(sidebar.get_by_role('link')).to_have_count(12)
  page.get_by_label('其他场景分类',exact=True).select_option('')
  page.get_by_label('搜索其他场景',exact=True).fill('筹备生日惊喜');expect(sidebar.get_by_role('link')).to_have_count(1)
  page.get_by_label('搜索其他场景',exact=True).fill('');expect(sidebar.get_by_role('link')).to_have_count(96)
  expect(sidebar.locator('[aria-current=page]')).to_contain_text('筹备生日惊喜')
  assert page.locator('.chat-sidebar').bounding_box()['x']<page.locator('.chat-shell').bounding_box()['x']
  sidebar.get_by_role('link',name=re.compile('看医生')).click();expect(page.locator('.chat-heading h1')).to_have_text('看医生')
  expect(sidebar.locator('[aria-current=page]')).to_contain_text('看医生')
  sidebar.get_by_role('link',name=re.compile('筹备生日惊喜')).click();expect(page.locator('.chat-heading h1')).to_have_text('筹备生日惊喜')
  first=page.locator('.chat-message').first;expect(first.locator('button.unit').first).to_be_visible();expect(first.locator('.translation')).to_be_visible()
  first.locator('button.unit').first.click()
  expect(page.locator('.chat-cover')).to_be_visible();expect(page.locator('.chat-cover .scene-placeholder')).to_contain_text('场景配图待添加')
  page.evaluate('scrollTo(0,0)');screenshot(page,'desktop-chat.png')
  first.locator('.favorite-button').click();expect(first.locator('.favorite-button')).to_have_attribute('aria-pressed','true');first.locator('.favorite-button').click()
  page.locator('.chat-header .scene-save-button').click();expect(page.locator('.chat-header .scene-save-button')).to_have_attribute('aria-pressed','true')
  page.get_by_role('link',name='我的收藏').click();expect(page.locator('.saved-scene-link')).to_have_count(1);expect(page.locator('.vocabulary-row')).to_have_count(0)
  page.reload(wait_until='networkidle');expect(page.locator('.saved-scene-link')).to_contain_text('筹备生日惊喜')
  page.locator('.saved-scene-link').click();expect(page.locator('.chat-header .scene-save-button')).to_have_attribute('aria-pressed','true')
  page.get_by_role('link',name='我的收藏').click();page.locator('.saved-scenes .scene-save-button').click();expect(page.locator('.saved-scene-link')).to_have_count(0)
  passed('whole-scene favorites survive reload, open the scene and can be removed independently of phrase favorites')
  page.goto(origin+'/learn/#lesson/birthday-dinner-plans',wait_until='networkidle')
  expect(page.locator('.chat-avatar .avatar-placeholder')).to_have_count(10)
  avatar_sources=page.locator('.chat-avatar .avatar-placeholder').evaluate_all('(items)=>items.map(item=>item.dataset.character)')
  assert len(set(avatar_sources))==2
  page.get_by_label('扮演角色',exact=True).select_option('嘉嘉')
  assert page.locator('.chat-avatar .avatar-placeholder').evaluate_all('(items)=>items.map(item=>item.dataset.character)')==avatar_sources
  page.get_by_label('扮演角色',exact=True).select_option('阿聪')
  expect(page.locator('.chat-modes,.sentence-navigation,.single-sentence')).to_have_count(0)
  page.locator('.chat-message').first.get_by_role('button',name='跟读',exact=True).click()
  expect(page.locator('.chat-message')).to_have_count(10);expect(page.locator('#practice blockquote')).to_have_text(original[0])
  page.get_by_role('button',name='关闭跟读',exact=True).click();expect(page.locator('#practice')).to_have_count(0)
  passed('placeholder avatars stay with each character when roles change; recording retains the full conversation')
  page.goto(origin+'/learn/?practice=1&line=cha-chaan-teng-2#lesson/cha-chaan-teng',wait_until='networkidle')
  expect(page.locator('.chat-message')).to_have_count(11);assert 'practice=' not in page.url
  page.locator('.chat-message').nth(1).get_by_role('button',name='跟读',exact=True).click()
  expect(page.locator('#practice .consent input')).not_to_be_checked()
  page.get_by_role('button',name='开始录音',exact=True).click();expect(page.locator('.practice-status')).to_contain_text('录音中')
  page.get_by_role('button',name='关闭跟读',exact=True).click();expect(page.locator('#practice')).to_have_count(0)
  assert page.evaluate('window.__qaStreams.every(s=>s.getTracks().every(t=>t.readyState==="ended"))')
  page.get_by_role('tab',name='情景对话',exact=True).click();expect(page.locator('.featured-scene .eyebrow')).to_have_text('继续学习')
  expect(page.locator('.featured-scene .scene-meta')).to_contain_text('上次：第 2 句')
  assert '已学' not in page.locator('#content').inner_text()
  page.reload(wait_until='networkidle');page.locator('.featured-scene .primary').click()
  expect(page.locator('.chat-message')).to_have_count(11);expect(page.locator('#line-cha-chaan-teng-2')).to_have_class(re.compile('resumed-line'))
  passed('legacy single-sentence URL becomes full dialogue; close releases microphone; continue restores location without learned stamps')
  page.get_by_role('tab',name='分类词汇',exact=True).click();expect(page.locator('.vocabulary-row')).to_have_count(155)
  assert max(page.locator('.vocabulary-segment').evaluate_all('(nodes)=>nodes.map(n=>n.children.length)'))<=50
  page.locator('[data-category="colors"]').click();expect(page.locator('.vocabulary-row')).to_have_count(8)
  page.get_by_label('搜索词汇').fill('HUNG SIK');expect(page.locator('.vocabulary-row')).to_have_count(1)
  expect(page.locator('.vocabulary-gloss')).to_have_text('');expect(page.locator('.swatch')).to_have_count(1)
  assert 'cat=colors' in page.url and 'q=HUNG' in page.url
  page.reload(wait_until='networkidle');expect(page.locator('.vocabulary-row')).to_have_count(1);expect(page.get_by_label('搜索词汇')).to_have_value('HUNG SIK')
  page.get_by_label('搜索词汇').fill('红色');expect(page.locator('.vocabulary-row')).to_have_count(1)
  page.get_by_label('搜索词汇').fill('紅色');expect(page.locator('.vocabulary-row')).to_have_count(1)
  page.get_by_label('搜索词汇').fill('unmatched-zz');expect(page.locator('.empty-state')).to_have_text('没有符合的词。')
  passed('category counts, segmented list, toneless/case/simplified search, URL persistence and empty state')
  page.get_by_label('搜索词汇').fill('');page.locator('[data-category=""]').click();expect(page.locator('.vocabulary-row')).to_have_count(155)
  page.locator('.vocabulary-toggle').nth(0).click();page.locator('.vocabulary-toggle').nth(1).click()
  expect(page.locator('.vocabulary-expanded:not([hidden])')).to_have_count(1)
  expect(page.locator('.vocabulary-toggle[aria-expanded=true]')).to_have_count(1)
  passed('only one vocabulary row expands at a time')
  page.get_by_label('搜索词汇').fill('奶茶');expect(page.locator('.vocabulary-row')).to_have_count(1)
  assert page.locator('.vocabulary-main').evaluate("e=>[...e.querySelectorAll('.play-button,.favorite-button')].every(b=>{const r=b.getBoundingClientRect(),p=e.getBoundingClientRect();return getComputedStyle(b).opacity==='1'&&r.top>=p.top&&r.bottom<=p.bottom&&r.right<=p.right})")
  page.evaluate("localStorage.setItem('singcanton:v1:words','preserved')")
  page.get_by_role('button',name='收藏奶茶',exact=True).click()
  page.get_by_role('link',name='我的收藏').click();expect(page.locator('.vocabulary-row')).to_have_count(1)
  page.reload(wait_until='networkidle');expect(page.get_by_role('button',name='取消收藏奶茶',exact=True)).to_have_attribute('aria-pressed','true')
  assert page.evaluate("localStorage.getItem('singcanton:v1:words')")=='preserved'
  passed('favorite storage key preserved across reload; song words untouched')
  page.locator('.vocabulary-toggle').click();page.get_by_role('button',name='跟读 · 比较文字',exact=True).click()
  page.locator('#transcript').fill('奶 茶！');page.get_by_role('button',name='比较文字',exact=True).click();expect(page.locator('.diff .equal')).to_have_count(2)
  page.get_by_role('button',name='开始录音',exact=True).click();expect(page.locator('.practice-status')).to_contain_text('录音中')
  page.wait_for_timeout(700);page.get_by_role('button',name='结束录音',exact=True).click();expect(page.locator('.practice-status')).to_contain_text('录音已保存')
  page.locator('#practice audio').evaluate('(a)=>a.play()');page.wait_for_function('document.querySelector("#practice audio").currentTime>0.05')
  assert page.evaluate("window.__qaStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))")
  passed('recording, replay, text comparison and released microphone remain functional')
  page.get_by_role('tab',name='粤拼课堂',exact=True).click();expect(page.locator('.tone-buttons button')).to_have_count(6)
  expect(page.locator('.tone-background')).to_have_count(5);expect(page.locator('.tone-examples button')).to_have_count(3)
  assert page.locator('.initial-group .syllable-grid button').count()==19
  page.locator('.finals-section summary').click();assert page.locator('.finals-section .syllable-grid button').count()==39
  page.locator('.tone-buttons button').nth(1).click();expect(page.locator('.tone-panel h2')).to_contain_text('第 2 声')
  assert '2 → 5' in page.locator('.tone-panel .muted').inner_text()
  passed('mini curves, six overlaid contours, existing pitch values, examples and grouped initials/finals')
  if args.skip_native_speech:
   report['skipped']=[{'name':'native six-tone device playback','reason':'Excluded explicitly from UI run; full-run timeout is retained in separate evidence'}]
  else:
   # Start the complete sequence from idle; cancellation is exercised separately below.
   page.wait_for_function('!speechSynthesis.speaking && !speechSynthesis.pending',timeout=20000)
   page.evaluate("window.__toneOrder=[];new MutationObserver(()=>{const id=document.querySelector('.tone-buttons [aria-pressed=true]')?.dataset.tone;if(id&&window.__toneOrder.at(-1)!==id)window.__toneOrder.push(id)}).observe(document.querySelector('.tone-buttons'),{subtree:true,attributes:true,attributeFilter:['aria-pressed']})")
   page.get_by_role('button',name='六声连听',exact=False).click()
   page.wait_for_function("document.querySelector('.tone-panel .primary').getAttribute('aria-pressed')==='false'",timeout=25000)
   order=page.evaluate('window.__toneOrder');report['nativeToneSequence']=order;report['nativeToneStatus']=page.locator('#global-status').inner_text()
   assert order==['tone-1','tone-2','tone-3','tone-4','tone-5','tone-6'],order
   page.get_by_role('button',name='六声连听',exact=False).click();page.get_by_role('button',name='停止',exact=False).click()
   selected=page.locator('.tone-buttons [aria-pressed=true]').get_attribute('data-tone');page.wait_for_timeout(650)
   assert page.locator('.tone-buttons [aria-pressed=true]').get_attribute('data-tone')==selected
   passed('native speech events advance all six tones in order and stop immediately')
  for width in [375,768,1440]:
   page.set_viewport_size({'width':width,'height':900})
   for section in ['scenarios','vocabulary','jyutping','lesson/cha-chaan-teng','saved']:
    page.goto(origin+'/learn/#'+section,wait_until='networkidle')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,section)
    assert page.locator('.learning-tabs').evaluate("e=>{const a=e.querySelector('[aria-selected=true]');if(!a)return true;const r=a.getBoundingClientRect(),p=e.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1}"),(width,section,'active tab clipped')
   if width==375:
    page.goto(origin+'/learn/#scenarios',wait_until='networkidle')
    expect(page.locator('.scene-placeholder')).to_have_count(97)
    page.evaluate('scrollTo(0,0)');screenshot(page,'mobile-scenarios.png')
    page.goto(origin+'/learn/#lesson/cha-chaan-teng',wait_until='networkidle');page.screenshot(path=str(out/'mobile-lesson.png'));report['screenshots'].append(str(out/'mobile-lesson.png'))
    page.goto(origin+'/learn/#lesson/birthday-dinner-plans',wait_until='networkidle');page.evaluate('scrollTo(0,0)');screenshot(page,'mobile-chat.png')
    expect(page.get_by_role('navigation',name='其他场景',exact=True)).to_be_hidden()
    page.get_by_role('button',name='切换场景 ⌄',exact=True).click();expect(page.get_by_role('navigation',name='其他场景',exact=True)).to_be_visible()
    page.screenshot(path=str(out/'mobile-scene-menu.png'));report['screenshots'].append(str(out/'mobile-scene-menu.png'))
    page.get_by_role('navigation',name='其他场景',exact=True).get_by_role('link',name=re.compile('看医生')).click();expect(page.locator('.chat-heading h1')).to_have_text('看医生')
    expect(page.get_by_role('navigation',name='其他场景',exact=True)).to_be_hidden()
    expect(page.locator('.chat-avatar .avatar-placeholder')).to_have_count(page.locator('.chat-message').count())
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    page.evaluate('scrollTo(0,0)');screenshot(page,'mobile-avatars.png')
    page.goto(origin+'/learn/#vocabulary',wait_until='networkidle');page.screenshot(path=str(out/'mobile-vocabulary.png'));report['screenshots'].append(str(out/'mobile-vocabulary.png'))
    page.goto(origin+'/learn/#jyutping',wait_until='networkidle');screenshot(page,'mobile-jyutping.png')
  passed('375/768/1440px layouts have no page overflow')
  page.goto(origin+'/learn/#jyutping',wait_until='networkidle');page.emulate_media(reduced_motion='reduce');page.locator('.tone-buttons button').nth(2).click()
  assert page.locator('.tone-selected').evaluate('(e)=>getComputedStyle(e).animationName')=='none'
  page.get_by_role('tab',name='粤拼课堂',exact=True).focus();page.keyboard.press('ArrowLeft');expect(page.get_by_role('tab',name='分类词汇',exact=True)).to_have_attribute('aria-selected','true')
  page.set_viewport_size({'width':1440,'height':1000});page.screenshot(path=str(out/'desktop-vocabulary.png'));report['screenshots'].append(str(out/'desktop-vocabulary.png'))
  passed('arrow-key tabs and reduced-motion behavior')
  page.get_by_role('link',name='来源与许可',exact=True).click();expect(page.locator('.source-list article')).to_have_count(9)
  page.get_by_role('link',name='完整许可证',exact=True).click();expect(page.locator('body')).to_contain_text('MIT License')
  passed('source attribution and license retained')
  # A denied storage API must not prevent learning views or playback controls.
  blocked=browser.new_context(extra_http_headers={'x-vercel-protection-bypass':bypass},service_workers='block');watch(blocked)
  blocked.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})")
  offline=blocked.new_page();offline.goto(origin+'/learn/',wait_until='networkidle');expect(offline.locator('.scene-row')).to_have_count(96)
  offline.get_by_role('tab',name='分类词汇',exact=True).click();expect(offline.locator('.vocabulary-row')).to_have_count(155)
  offline.locator('.favorite-button').first.click();expect(offline.locator('#global-status')).to_contain_text('保存失败')
  passed('blocked storage leaves views usable and reports save failures')
  blocked.close();context.close();browser.close()
 assert not report['pageErrors'],report['pageErrors'];assert not report['consoleErrors'],report['consoleErrors'];assert not report['httpErrors'],report['httpErrors'];assert not report['blockedRequests'],report['blockedRequests']
 report['result']='pass'
except Exception as error:
 report['result']='fail';report['failure']=str(error);raise
finally:
 (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print(json.dumps({'result':report.get('result'),'checks':len(report['checks']),'report':str(out/'report.json'),'failure':report.get('failure')},ensure_ascii=False))
