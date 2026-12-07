import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const context=await browser.newContext();
const host='http://127.0.0.1:4179/tests/tabletKingdom.qa.html';
const emailA='qa-student-a@example.invalid',emailB='qa-student-b@example.invalid';
const attempts=new Map(),completed=new Set();
let failCompletion=true, completionCalls=0;
await context.addInitScript(({email})=>{
  if(location.hostname!=='127.0.0.1')return;
  if(!sessionStorage.getItem('lms_student_email'))sessionStorage.setItem('lms_student_email',email);
  sessionStorage.setItem('lms_access_token','qa.jwt.token');
  sessionStorage.setItem('lms_backend_url','https://qa-backend.invalid');
},{email:emailA});
await context.route('https://qa-backend.invalid/**',async route=>{
 const request=route.request(),url=new URL(request.url()),method=request.method();
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
 const reply=(body,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
 if(method==='OPTIONS')return route.fulfill({status:204,headers});
 const body=method==='POST'?request.postDataJSON():null;
 const user=body?.userId||url.searchParams.get('userId');
 if(request.headers().authorization!=='Bearer qa.jwt.token')return reply({ok:false},401);
 if(url.pathname==='/api/progress/page')return reply({ok:true,progress:completed.has(user)?[{task_id:'tablet-kingdom-phase-1',is_completed:true}]:[]});
 if(url.pathname==='/api/activity-attempts'){
   const items=attempts.get(user)||[];
   if(method==='GET')return reply({ok:true,attempts:items});
   assert.equal(body.courseId,'CK2');assert.equal(body.lessonId,'CK_M1L1');assert.equal(body.taskId,'tablet-kingdom-phase-1');
   const attempt={id:items.length+1,submittedAnswer:body.answer};
   items.push(attempt);attempts.set(user,items);return reply({ok:true,attempt},201);
 }
 if(url.pathname==='/api/activity-completions'){
   completionCalls++;
   if(failCompletion){failCompletion=false;return reply({ok:false},503);}
   completed.add(user);return reply({ok:true,completion:{isCompleted:true,taskId:body.taskId}},201);
 }
 return reply({ok:false},404);
});
await context.route('https://game-kingdom.onrender.com/**',route=>route.fulfill({
 contentType:'text/html',body:`<!doctype html><body><button id="round">Complete round</button><button id="wrong">Wrong phase</button><script>
 let round=Number(new URLSearchParams(location.search).get('round'));
 function emit(phase){parent.postMessage({type:'tablet-kingdom:complete',phase,round,phaseComplete:round===2,mastery:{stars:2,roundKey:'round-'+round,commandCount:10}},'*');}
 document.getElementById('round').onclick=()=>{emit(1);round++;};
 document.getElementById('wrong').onclick=()=>emit(2);
 </script></body>`
}));
const page=await context.newPage();
const game=()=>page.frameLocator('iframe[title^="Tablet Kingdom"]');
const status=()=>page.locator('div[role="status"][aria-live="polite"]');
async function waitText(text){await status().filter({hasText:text}).waitFor({timeout:10000});}
async function switchAccount(email){await page.evaluate(email=>sessionStorage.setItem('lms_student_email',email),email);await page.reload();}
try{
 await page.setViewportSize({width:1536,height:864});
 await page.goto(host);
 const back=page.getByRole('button',{name:'Back to course'});
 await back.waitFor();
 await page.locator('iframe[title^="Tablet Kingdom"]').waitFor();
 assert.equal(await back.evaluate(el=>getComputedStyle(el.parentElement).position),'fixed');
 assert.equal(await page.locator('.lms-topbar').getByText('CK',{exact:true}).count(),1);
 const box=await back.boundingBox(), iframeBox=await page.locator('iframe[title^="Tablet Kingdom"]').boundingBox();
 assert.ok(box.y+box.height>=840 && box.y+box.height<=864,'Back must float near viewport bottom');
 assert.ok(iframeBox.y+iframeBox.height<=box.y,'Back must not obscure game');
 assert.ok(Math.abs(iframeBox.width/iframeBox.height-16/9)<0.01,'Iframe must match native game aspect ratio');
 assert.ok(Math.abs(iframeBox.x+iframeBox.width/2-1536/2)<2,'Iframe must be horizontally centered');
 await page.setViewportSize({width:1024,height:768});
 const tabletBox=await page.locator('iframe[title^="Tablet Kingdom"]').boundingBox();
 assert.ok(Math.abs(tabletBox.width/tabletBox.height-16/9)<0.01,'Tablet iframe must match native ratio');
 assert.ok(Math.abs(tabletBox.x+tabletBox.width/2-512)<2,'Tablet iframe must be centered');
 await page.setViewportSize({width:1536,height:864});
 await back.hover();
 await game().locator('#wrong').click();
 await page.waitForTimeout(150);
 assert.equal(attempts.size,0);
 await game().locator('#round').click();
 await waitText('Round 1 completed');
 assert.equal(attempts.size,0);
 await page.reload();
 await waitText('Resuming round 2');
 assert.match(await page.locator('iframe[title^="Tablet Kingdom"]').getAttribute('src'),/round=2$/);
 await switchAccount(emailB);
 await game().locator('#round').waitFor();
 assert.match(await page.locator('iframe[title^="Tablet Kingdom"]').getAttribute('src'),/round=1$/);
 await switchAccount(emailA);
 await waitText('Resuming round 2');
 await game().locator('#round').click();
 await waitText('progress could not be saved');
 assert.equal(attempts.get(emailA).length,1);
 assert.equal(completed.has(emailA),false);
 await page.reload();
 await waitText('Save your progress');
 await page.getByRole('button',{name:'Retry save'}).click();
 await waitText('Completed');
 assert.equal(attempts.get(emailA).length,1);
 assert.equal(completed.has(emailA),true);
 assert.equal(completed.has(emailB),false);
 assert.equal(attempts.get(emailA)[0].submittedAnswer.rounds.length,2);
 await page.reload();
 await waitText('Completed');
 await game().locator('#round').click();
 await game().locator('#round').click();
 await page.waitForTimeout(150);
 assert.equal(attempts.get(emailA).length,1);
 assert.equal(completionCalls,2);
 await page.goto(host+'?role=teacher');
 await game().locator('#round').click();
 await game().locator('#round').click();
 await page.waitForTimeout(150);
 assert.equal(completionCalls,2);
 assert.equal(attempts.size,1);
 console.log('PASS: real Chromium component + cross-origin iframe messaging; resume, wrong phase, account isolation, retry, replay, teacher preview.');
 // Exercise the actual App, not just the standalone game component harness.
 const appPage=await context.newPage();
 const origin='https://learn.algo.edu.vn';
 const appBase='http://127.0.0.1:4179/';
 await appPage.goto(appBase+'?platformOrigin='+encodeURIComponent(origin),{waitUntil:'domcontentloaded'});
 await appPage.waitForFunction(()=>!new URLSearchParams(location.search).has('platformOrigin'));
 assert.equal(new URL(appPage.url()).search,'');
 assert.equal(await appPage.evaluate(()=>sessionStorage.getItem('lms_platform_origin')),origin);
 await appPage.reload({waitUntil:'domcontentloaded'});
 await appPage.waitForFunction(()=>sessionStorage.getItem('lms_platform_origin')==='https://learn.algo.edu.vn');
 await appPage.goto(appBase+'?course=CK&lesson=CK_M1L1&page=CK-M1L1_1&portal='+encodeURIComponent(origin)+'#test',{waitUntil:'domcontentloaded'});
 await appPage.waitForFunction(()=>!new URLSearchParams(location.search).has('portal'));
 const clean=new URL(appPage.url());
 assert.equal(clean.searchParams.get('course'),'CK');
 assert.equal(clean.searchParams.get('lesson'),'CK_M1L1');
 assert.equal(clean.searchParams.get('page'),'CK-M1L1_1');
 assert.equal(clean.hash,'#test');
 assert.equal(await appPage.evaluate(()=>sessionStorage.getItem('lms_platform_origin')),origin);
 await appPage.close();
 console.log('PASS: actual App strips platformOrigin and portal, preserves routing and hash, retains tab-scoped origin after reload.');
}finally{await browser.close();}
