import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const before = process.argv.includes('--before')
const html = readFileSync('index.html','utf8')
const browser = await chromium.launch({channel:'chrome', args:['--disable-background-networking']})
try {
  async function shot(name,width=1280,colorScheme='light',variant='B',gallery=false){
    const page = await browser.newPage({viewport:{width,height:900},colorScheme,reducedMotion:'reduce',offline:true})
    page.on('pageerror',e=>{throw e})
    await page.setContent(html.replace("const MASCOT = 'B'", "const MASCOT = '"+variant+"'"))
    if(name==='before'||name==='B'){
      const data=await page.evaluate(()=>({
        inputs:[...document.querySelectorAll('input,select')].map(n=>[n.id,n.value]),
        results:[...document.querySelectorAll('.tile > div,.msg,#cpaVal,#budgetOut p,#formula,#areaChart text,#curveChart text,th,td')].map(n=>n.textContent)
      }))
      writeFileSync('_check/'+(before?'before':'after')+'.json',JSON.stringify(data,null,2)+'\n')
      if(!before) assert.deepEqual(data,JSON.parse(readFileSync('_check/before.json')))
    }
    if(gallery) await page.evaluate(()=>{
      document.body.innerHTML='<main class="wrap"><h1>応援キャラクター</h1>'+['A　まとまる｜目標を一緒に狙う的の子','B　ハムエール｜小旗を振って応援するハムスター','C　デンタ｜はちまき姿の電卓コーチ'].map(title=>
        '<section class="card"><h2>'+title+'</h2><div style="display:flex;justify-content:space-around;text-align:center">'+['ごあいさつ','応援','心配','お祝い'].map((label,i)=>'<div style="width:126px">'+mascot(title[0],i)+label+'</div>').join('')+'</div></section>').join('')+'</main>'
    })
    if(!before) assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:'_preview/'+name+'.png',fullPage:true})
    await page.close()
  }
  if(before) await shot('before')
  else {
    for(const c of 'ABC') await shot(c,1280,'light',c)
    await shot('B-dark',1280,'dark')
    await shot('B-mobile',375)
    await shot('B-mobile-dark',375,'dark')
    await shot('characters',1000,'light','B',true)
  }
} finally { await browser.close() }
