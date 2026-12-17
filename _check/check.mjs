import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const before = process.argv.includes('--before')
const html = readFileSync('index.html','utf8')
// 変更前と同じ並びで比べる入力（残り日数は期間から計算した #days の値）
const ids = ['spend','conv','feeRate','feeType','target','days','budget','cpaSlider','perDay']
const browser = await chromium.launch({channel:'chrome', args:['--disable-background-networking']})
try {
  async function shot(name,width=1280,colorScheme='light',gallery=false){
    const page = await browser.newPage({viewport:{width,height:gallery ? 432 : 900},colorScheme,reducedMotion:'reduce',offline:true,acceptDownloads:true})
    page.on('pageerror',e=>{throw e})
    await page.setContent(html)
    if(!before){
      // 初期値は今日〜今月末
      const init=await page.evaluate(()=>{
        const t=new Date(),p=v=>String(v).padStart(2,'0'),iso=d=>`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`
        return {start:document.getElementById('startDate').value,end:document.getElementById('endDate').value,
          wantStart:iso(t),wantEnd:iso(new Date(t.getFullYear(),t.getMonth()+1,0)),label:document.getElementById('daysLabel').textContent}
      })
      assert.equal(init.start,init.wantStart)
      assert.equal(init.end,init.wantEnd)
      // 比較のため、変更前と同じ「残り14日」（2026-12-17〜2026-12-30）にする
      await page.fill('#startDate','2026-12-17')
      await page.fill('#endDate','2026-12-30')
      assert.equal(await page.textContent('#daysLabel'),'14日間')
    }
    if(name==='before'||name==='C'){
      const data=await page.evaluate((ids)=>({
        inputs:ids.map(id=>[id,document.getElementById(id).value]),
        results:[...document.querySelectorAll('.tile > div,.msg,#cpaVal,#budgetOut p,#formula,#areaChart text,#curveChart text,th,td')].map(n=>n.textContent)
      }),ids)
      writeFileSync('_check/'+(before?'before':'after')+'.json',JSON.stringify(data,null,2)+'\n')
      if(!before) assert.deepEqual(data,JSON.parse(readFileSync('_check/before.json')))
    }
    if(name==='C'){
      // Excel書き出し（ファイル名に今日の日付）
      const [download]=await Promise.all([page.waitForEvent('download'),page.click('#exportBtn')])
      const today=await page.evaluate(()=>new Date().toLocaleDateString('sv-SE'))
      assert.equal(download.suggestedFilename(),`着地CPA_${today}.xlsx`)
      await download.saveAs('_check/export-sample.xlsx')
      // 終了日が開始日より前のときの知らせ
      await page.fill('#endDate','2026-12-10')
      assert.match(await page.textContent('#periodMsg'),/終了日が開始日より前/)
      assert.equal(await page.inputValue('#days'),'14')
      assert(await page.isDisabled('#exportBtn'))
      await page.locator('.inputs').screenshot({path:'_preview/period-error.png'})
      await page.fill('#endDate','2026-12-30')
      await page.locator('.inputs').screenshot({path:'_preview/period.png'})
    }
    if(gallery) await page.evaluate(()=>{
      document.body.innerHTML = `<main class="wrap">
        <h1>電卓コーチ「デンタ」</h1>
        <section class="card" style="display:flex;justify-content:space-around;text-align:center;background:var(--good-bg)">
          ${['あいさつ','応援','心配','お祝い'].map((label,i) =>
            `<div style="width:228px;font-size:18px">${mascot(i)}<strong>${label}</strong></div>`
          ).join('')}
        </section></main>`
    })
    if(!before) assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:'_preview/'+name+'.png',fullPage:true})
    await page.close()
  }
  if(before) await shot('before')
  else {
    await shot('C')
    await shot('C-dark',1280,'dark')
    await shot('C-mobile',375)
    await shot('C-mobile-dark',375,'dark')
    await shot('characters',1100,'light',true)
  }
} finally { await browser.close() }
