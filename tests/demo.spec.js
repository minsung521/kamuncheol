import { test, expect } from '@playwright/test';
import path from 'node:path';
import { readFile, mkdir, writeFile } from 'node:fs/promises';

const files=['01_앞부분 (IMG_0385).png','02_뒷부분 (IMG_0387).png'].map(f=>path.resolve('public/assets',f));
const captures=process.env.KAMUNCHEOL_CAPTURE_DIR||'verification/captures';
const screen=page=>page.locator('#stage');
async function open(page){await page.goto('/');await page.evaluate(()=>window.demo.ready);await expect(screen(page)).toHaveClass('ready');}

test('all 9 screens: local assets, frame geometry and comparison captures',async({page})=>{
  test.setTimeout(120000);
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:4173'))external.push(r.url());});
  await open(page);await mkdir(captures,{recursive:true});
  const measurements={};
  for(const name of ['00','01','02','03-1','03-2','03-3','03-4','03-5','03-6']){
    await page.evaluate(name=>window.demo.jump(name),name);
    await expect(screen(page)).toHaveAttribute('data-screen',name);
    await expect(page.locator('#developer')).toBeHidden();
    await page.screenshot({path:`${captures}/${name}.png`});
    measurements[name]=await page.evaluate(()=>({viewport:[innerWidth,innerHeight],state:window.demo.state,card:(()=>{let b=document.querySelector('#ratio-card').getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,h:b.height};})(),images:[...document.images].filter(i=>i.getClientRects().length).map(i=>({src:i.getAttribute('src'),loaded:i.complete&&i.naturalWidth>0}))}));
    expect(measurements[name].images.every(i=>i.loaded),JSON.stringify(measurements[name].images)).toBe(true);
  }
  expect(measurements['03-5'].card.x).toBe(517);expect(measurements['03-5'].card.y).toBeCloseTo(174.46,1);
  expect(measurements['03-6'].card.x).toBeCloseTo(710,1);expect(measurements['03-6'].card.y).toBeCloseTo(551,1);
  expect(measurements['03-6'].card.w).toBe(520);expect(measurements['03-6'].card.h).toBe(219);
  expect(errors).toEqual([]);expect(external).toEqual([]);
  await writeFile('verification/measurements.json',JSON.stringify({browser:'Chromium / installed Google Chrome',errors,external,measurements},null,2));
});

test('file selection order, thumbnails, same file after reset',async({page})=>{
  await open(page);await page.locator('#file-input').setInputFiles([files[1],files[0]]);
  await expect(page.locator('.thumbnail')).toHaveCount(2);
  expect(await page.evaluate(()=>window.demo.state.uploads)).toEqual([path.basename(files[1]),path.basename(files[0])]);
  await page.keyboard.press('r');await expect(page.locator('.thumbnail')).toHaveCount(0);
  await expect(page.locator('#file-input')).toHaveValue('');
  await page.locator('#file-input').setInputFiles(files[0]);await expect(page.locator('.thumbnail')).toHaveCount(1);
  await page.keyboard.press('r');await page.locator('#file-input').setInputFiles(files[0]);await expect(page.locator('.thumbnail')).toHaveCount(1);
});

test('drop keeps order and caps at three; result ignores uploaded content',async({page})=>{
  await open(page);
  const buffer=[...await readFile(files[0])];
  await page.evaluate(bytes=>{const d=new DataTransfer();for(const name of ['z.png','a.png','q.png','overflow.png'])d.items.add(new File([new Uint8Array(bytes)],name,{type:'image/png'}));document.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true}));},buffer);
  await expect(page.locator('.thumbnail')).toHaveCount(3);
  expect(await page.evaluate(()=>window.demo.state.uploads)).toEqual(['z.png','a.png','q.png']);
  await page.evaluate(()=>window.demo.jump('03-5'));await expect(page.locator('#reporter-number')).toHaveText('80');
});

test('complete sequence repeats; pause freezes both jitter and clock; details stays put',async({page})=>{
  await page.clock.install();await open(page);await page.evaluate(()=>window.demo.jump('01'));
  await page.locator('#analyze').click();
  await expect(screen(page)).toHaveAttribute('data-screen','02');await page.clock.runFor(3500);
  await expect(screen(page)).toHaveAttribute('data-screen','03-1');
  await page.keyboard.press('p');const paused=await page.evaluate(()=>({s:window.demo.state,html:document.querySelector('#result').innerHTML}));
  await page.clock.runFor(4000);expect(await page.evaluate(()=>window.demo.state.time)).toBe(paused.s.time);
  expect(await page.locator('#result').innerHTML()).toBe(paused.html);
  await page.keyboard.press('p');await page.clock.runFor(12000);await expect(screen(page)).toHaveAttribute('data-screen','03-6');
  await page.locator('#details').click();await page.clock.runFor(20000);await expect(screen(page)).toHaveAttribute('data-screen','03-5');
  expect(await page.evaluate(()=>window.demo.state.detailsLocked)).toBe(true);
  await page.keyboard.press('r');await page.evaluate(()=>window.demo.jump('01'));await page.locator('#analyze').click();await page.clock.runFor(14000);
  await expect(screen(page)).toHaveAttribute('data-screen','03-6');
});

test('R at every moving stage cancels all further playback and clears uploads',async({page})=>{
  await page.clock.install();await open(page);
  for(const time of [700,2700,4650,6650,8650,10600,11800,12200]){
    await page.evaluate(async time=>{await window.demo.jump('01');window.demo.seek(time);window.demo.resume();},time);
    await page.clock.runFor(30);await page.keyboard.press('r');await page.clock.runFor(16000);
    expect(await page.evaluate(()=>window.demo.state)).toMatchObject({screen:'00',running:false,time:0,uploads:[],detailsLocked:false});
    await expect(page.locator('#result')).toBeHidden();await expect(page.locator('#analyze')).toBeDisabled();
    await expect(page.locator('.highlighted')).toHaveCount(0);
  }
});

test('reset during asynchronous direct-upload jump cannot resurrect state',async({page})=>{
  await open(page);
  await page.evaluate(()=>{void window.demo.jump('01');window.demo.reset();});
  await expect(screen(page)).toHaveAttribute('data-screen','00');await expect(page.locator('.thumbnail')).toHaveCount(0);
});

test('card stays a single sharp 520×219 element throughout its flight',async({page})=>{
  await open(page);
  for(const t of [11400,12000,12300,12600,13020]){
    await page.evaluate(t=>window.demo.seek(t),t);
    const box=await page.locator('#ratio-card').boundingBox();expect(box.width).toBeCloseTo(520,3);expect(box.height).toBeCloseTo(219,3);
    expect(await page.locator('.ratio-card').count()).toBe(1);
    expect(await page.locator('#ratio-card').evaluate(el=>getComputedStyle(el).filter)).toBe('none');
  }
  await page.evaluate(()=>window.demo.jump('03-6'));
  expect(await page.locator('#result-background').evaluate(el=>getComputedStyle(el).filter)).toBe('blur(16px)');
  expect(await page.locator('#dim').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0.6)');
});
