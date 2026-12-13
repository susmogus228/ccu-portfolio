import {themes} from './art.js';
const $=s=>document.querySelector(s);
const editor=$('#editor'), view=$('#profile'), frame=$('#sample');
const original=$('#privateView').content;
const portrait=original.querySelector('.land .avatar').innerHTML;
const faceStart=()=>({x:.5,y:.5,z:1});
const frameStart=(theme)=>({
 wide:{x:.5,y:theme==='mountains' ? .40 : .5,z:1},
 narrow:{x:theme==='mountains' ? .78 : theme==='space' ? .94 : .5,y:.5,z:1}
});
const defaults=()=>({
 theme:'almaty',custom:null,motion:true,photo:null,face:faceStart(),
 crops:{mountains:frameStart('mountains'),space:frameStart('space'),custom:frameStart('custom')},
 bio:'',skills:[]
});
const media=matchMedia('(prefers-reduced-motion: reduce)');
const sizeQuery=matchMedia('(max-width:560px)');
let ctx,profile,draft,guest=false,mode,busy=false,revision=0,openedBy;
const customTheme = key=>ctx.state.banners.find(b=>b.id===key&&ctx.activeBanner(b));
const source=(p,key)=>key==='custom'?p.custom:themes[key]||customTheme(key)?.image;
export function currentProfile(){
 const base=defaults(),saved=ctx.state.profile;
 const p={...base,...saved,crops:{...base.crops,...saved?.crops}};
 if(p.theme!=='almaty'&&!source(p,p.theme))p.theme='almaty';
 if(p.theme!=='almaty')p.crops[p.theme]??=frameStart(p.theme);
 return p;
}
export function setupEditor(context){ctx=context}
export function paintAvatars(box){
 const p=currentProfile();
 for(const a of box.querySelectorAll('.avatar'))setPhoto(a,p);
}
function identity(box){
 const person=ctx.person;
 const name=box.querySelector('.name h1');
 if(name){name.textContent=person.name;name.dataset.user=''}
 const by=box.querySelector('.land .by');
 if(by)by.innerHTML=ctx.escape(person.program)+' <span><em>•</em> '+ctx.escape(person.course)+(guest?'':' <em>•</em> <bdi data-user>'+ctx.escape(person.group)+'</bdi>')+'</span>';
}
function error(text=''){
 $('#issue').textContent=text;
 $('#issue').hidden=!text;
}
const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
function place(container){
 const img=container.querySelector('img.crop');
 if(!img||!img.naturalWidth||!container.clientWidth)return;
 const c=container.framing;
 const w=container.clientWidth,h=container.clientHeight;
 const factor=Math.max(w/img.naturalWidth,h/img.naturalHeight)*c.z;
 const iw=img.naturalWidth*factor,ih=img.naturalHeight*factor;
 container.slack=[Math.max(0,iw-w),Math.max(0,ih-h)];
 Object.assign(img.style,{width:iw+'px',height:ih+'px',left:(w-iw)*c.x+'px',top:(h-ih)*c.y+'px'});
}
function putImage(container,source,c){
 container.framing=c;
 let img=container.querySelector('img.crop');
 if(!img){
  img=container.ownerDocument.createElement('img');
  img.className='crop';img.alt='';img.draggable=false;
  img.onload=()=>place(container);
  container.replaceChildren(img);
 }
 if(img.getAttribute('src')!==source){container.slack=null;img.src=source}
 if(img.complete)place(container);
}
function setPhoto(container,p){
 container.classList.toggle('letters',!p.photo);
 if(p.photo==='demo'){
  if(!container.querySelector('svg.art'))container.innerHTML=portrait;
 }else if(!p.photo)container.textContent=ctx.person.name.split(' ').slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase();
 else putImage(container,p.photo,p.face);
}
function cover(box,p,layout){
 const sky=box.querySelector('.sky');
 const standard=p.theme==='almaty';
 const animation=customTheme(p.theme)?.motion;
 sky.classList.toggle('slowPan',p.motion&&animation==='pan');
 sky.classList.toggle('lightSnow',p.motion&&animation==='snow');
 sky.classList.toggle('alt',!standard);
 sky.classList.toggle('moving',standard&&p.motion&&!media.matches);
 if(standard){
  if(!sky.querySelector('svg.art'))sky.innerHTML=original.querySelector('.sky').innerHTML;
 }else putImage(sky,source(p,p.theme),p.crops[p.theme][layout]);
 for(const a of box.querySelectorAll('.avatar'))setPhoto(a,p);
}
function action(el,label,fn){
 const b=document.createElement('button');
 b.className=el.className;
 b.title=label;b.setAttribute('aria-label',label);
 b.append(...el.childNodes);
 el.replaceWith(b);b.onclick=fn;
 return b;
}
export function showProfile(isGuest=false,shared=false,adminView=false){
 guest=isGuest;profile=currentProfile();
 document.body.className=guest?'v-a1-guest':'v-a1';
 view.replaceChildren($(guest?'#publicView':'#privateView').content.cloneNode(true));
 identity(view);
 const section=$('.student-about'),bio=section.querySelector('p'),skills=section.querySelector('.skills');
 bio.textContent=profile.bio;
 bio.parentElement.hidden=!profile.bio;
 skills.replaceChildren(...profile.skills.map(txt=>{const a=document.createElement('span');a.textContent=txt;return a}));
 skills.parentElement.hidden=!profile.skills.length;
 section.hidden=!profile.bio&&!profile.skills.length;
 section.querySelector('.wrap').classList.toggle('one',!profile.bio||!profile.skills.length);
 if(!guest){
  action($('.tools2 .square'),'Изменить профиль',openEditor);
  for(const el of view.querySelectorAll('.avatar'))action(el,'Изменить фото профиля',openEditor);
  action($('.tools2 .btn'),'Как видят другие',()=>ctx.go('/preview'));
 }else if(shared){
  $('.review').remove();
 }else{
  const label=adminView?'К списку студентов':'Вернуться к правке';
  const back=action($('.review .btn'),label,()=>ctx.go(adminView?'/admin/students':'/profile'));
  back.lastChild.textContent=label;
 }
 refreshMain();
 const sky=$('.land .sky');
 function rest(){
  sky.style.removeProperty('--near');sky.style.removeProperty('--far');sky.style.removeProperty('--expand');
 }
 $('.land').onpointermove=e=>{
  if(e.pointerType!=='mouse'||!sky.classList.contains('moving'))return;
  const r=sky.getBoundingClientRect(),d=(e.clientX-r.left)/r.width-.5;
  sky.style.setProperty('--near',(-10*d)+'px');
  sky.style.setProperty('--far',(-4*d)+'px');
  sky.style.setProperty('--expand','1.009');
 };
 $('.land').onpointerleave=rest;
}
function refreshMain(){
 if(view.querySelector('.sky'))cover(view,profile,sizeQuery.matches?'narrow':'wide');
}
function initPreview(){
 const doc=frame.contentDocument;
 doc.head.replaceChildren(...[...document.querySelectorAll('link[rel=stylesheet]')].map(link=>link.cloneNode(true)));
 doc.head.querySelectorAll('link').forEach(l=>l.onload=()=>doc.fonts.ready.then(fit));
 doc.body.className='v-a1';
 doc.body.replaceChildren(original.querySelector('.land').cloneNode(true));
 identity(doc);
 doc.body.style.overflow='hidden';
 doc.fonts.ready.then(fit);
}
function fit(){
 if(!editor.open||$('#appearance').hidden||!frame.contentDocument.querySelector('.land'))return;
 const wide=mode==='wide',w=wide?1440:390;
 const well=$('#well');
 frame.width=w;
 frame.height=wide?260:284;
 const doc=frame.contentDocument;
 const height=doc.querySelector('.land').getBoundingClientRect().height;
 if(!height)return;
 const scale=Math.min(1,well.clientWidth/w,wide?1:Math.max(144,Math.min(innerWidth>600?266:216,innerHeight*.265))/height);
 $('#bannerFrame').style.width=(w*scale)+'px';
 $('#bannerFrame').style.height=Math.ceil(height*scale)+'px';
 frame.style.transform='scale('+scale+')';
 frame.height=Math.ceil(height);
 cover(doc,draft,mode);
}
function syncEditor(){
 if(!editor.open)return;
 const panorama=draft.theme==='almaty',custom=!!draft.custom,uploaded=!!draft.photo&&draft.photo!=='demo';
 for(const b of document.querySelectorAll('[data-theme]')){
  const t=b.dataset.theme;
  b.setAttribute('aria-pressed',String(draft.theme===t));
  b.hidden=t==='custom'&&!custom;
  const value=source(draft,t);
  if(b.asset!==value){
   b.querySelector('i').style.backgroundImage=value?'url("'+value+'")':'none';
   b.asset=value;
  }
 }
 $('#coverPick span').textContent=custom?'Заменить файл':'Своя обложка';
 const motion=customTheme(draft.theme)?.motion;
 $('#motionRow').hidden=!panorama&&(!motion||motion==='none');
 $('#motionRow label').lastChild.textContent=panorama?' Анимация панорамы':' Анимация обложки';
 $('#motion').checked=draft.motion&&!media.matches;
 $('#motion').disabled=media.matches;
 $('#motionHint').textContent=media.matches?'В системе включено уменьшение движения.':'';
 $('#coverTools').hidden=$('#coverHint').hidden=panorama;
 $('#moveCover').hidden=panorama;
 $('#moveCover').classList.toggle('canDrag',!panorama);
 if(!panorama)$('#coverZoom').value=Math.round(draft.crops[draft.theme][mode].z*100);
 for(const k of ['wide','narrow'])$('#'+k).setAttribute('aria-pressed',String(k===mode));
 $('#faceTools').hidden=!uploaded;
 $('#faceZoom').value=Math.round(draft.face.z*100);
 $('#faceRemove').hidden=!ctx.state.canRestoreAvatar&&!draft.photo;
 $('#faceRemove').textContent=draft.photo?'Убрать':'Вернуть аватар';
 $('#faceHelp').textContent=uploaded?'Передвиньте изображение в круге, чтобы выбрать кадр.':draft.photo?'Квадратное фото лучше впишется в круг.':'Вместо фото видны инициалы.';
 $('#face').classList.toggle('canDrag',uploaded);
 $('#face').tabIndex=uploaded?0:-1;
 setPhoto($('#face'),draft);
 fit();
}
function tab(isInfo){
 error();
 $('#details').hidden=!isInfo;
 $('#appearance').hidden=isInfo;
 $('#design').setAttribute('aria-pressed',String(!isInfo));
 $('#info').setAttribute('aria-pressed',String(isInfo));
 $('#scrollBox').scrollTop=0;
 if(!isInfo)syncEditor();
}
export function openEditor(e){
 if(guest)return;
 openedBy=e?.currentTarget?.closest('header')?'header .avatar':e?.currentTarget?.classList.contains('avatar')?'.land .avatar':'.tools2 .square';
 $('#toast').hidden=true;
 draft=structuredClone(currentProfile());
 document.querySelectorAll('.choices .extraTheme').forEach(b=>b.remove());
 for(const entry of ctx.state.banners.filter(ctx.activeBanner)){
  draft.crops[entry.id]??=frameStart(entry.id);
  const b=document.createElement('button');
  b.dataset.theme=entry.id;b.dataset.user='';b.className='extraTheme';
  b.append(document.createElement('i'),entry.name);
  b.onclick=()=>{draft.theme=entry.id;error();syncEditor()};
  $('.choices [data-theme=custom]').before(b);
 }
 if(frame.contentDocument.querySelector('.land'))identity(frame.contentDocument);
 mode=sizeQuery.matches?'narrow':'wide';
 $('#bio').value=draft.bio;$('#bio').oninput();
 $('#skillsEdit').value='';drawSkills();
 editor.showModal();
 if(!frame.contentDocument.querySelector('.land'))initPreview();
 tab(false);
 $('#design').focus({preventScroll:true});
 if(openedBy.includes('avatar'))$('#facePick').focus();
}
function setBusy(val){
 busy=val;
 for(const b of editor.querySelectorAll('button:not(#close):not(#cancel)'))b.disabled=val;
}
function dismiss(){
 revision++;
 setBusy(false);
 if(editor.open)editor.close();
 $(openedBy)?.focus({preventScroll:true});
}
$('#cancel').onclick=$('#close').onclick=dismiss;
editor.oncancel=e=>{e.preventDefault();if(!$('#cancel').disabled)dismiss()};
$('#design').onclick=()=>tab(false);
$('#info').onclick=()=>tab(true);
for(const id of ['wide','narrow'])$('#'+id).onclick=()=>{mode=id;syncEditor()};
for(const b of document.querySelectorAll('[data-theme]'))b.onclick=()=>{
 draft.theme=b.dataset.theme;error();syncEditor();
};
$('#motion').onchange=e=>{draft.motion=e.target.checked;syncEditor()};
$('#faceRemove').onclick=()=>{
 draft.photo=draft.photo?null:'demo';draft.face=faceStart();error();syncEditor();
};
for(const name of ['face','cover']){
 const photo=name==='face';
 const input=$('#'+name+'File'),pick=$('#'+name+'Pick');
 pick.onclick=()=>{input.value='';input.click()};
 input.onchange=async()=>{
  const file=input.files[0];
  if(!file||busy||!editor.open)return;
  error();
  const current=++revision;
  setBusy(true);
  try{
   const result=await ctx.image(file,photo?1024:3000);
   if(current!==revision)return;
   if(photo){draft.photo=result;draft.face=faceStart()}
   else{draft.custom=result;draft.crops.custom=frameStart('custom');draft.theme='custom'}
   syncEditor();
   requestAnimationFrame(()=>$(photo?'#face':'#moveCover').focus());
  }catch(err){if(current===revision)error(err.message)}
  finally{if(current===revision)setBusy(false)}
 };
 const crop=()=>photo?draft.face:draft.crops[draft.theme][mode];
 const control=$(photo?'#face':'#moveCover');
 const target=()=>photo?control:frame.contentDocument.querySelector('.sky');
 const move=(dx,dy)=>{
  const el=target();
  if(!el.slack||!control.classList.contains('canDrag'))return;
  const k=el.clientWidth/control.getBoundingClientRect().width;
  const c=crop();
  if(!c)return;
  if(el.slack[0]>.01)c.x=clamp(c.x-dx*k/el.slack[0]);
  if(el.slack[1]>.01)c.y=clamp(c.y-dy*k/el.slack[1]);
  place(el);
  if(photo)cover(frame.contentDocument,draft,mode);
 };
 let previous;
 control.onpointerdown=e=>{
  if(!control.classList.contains('canDrag')||!e.isPrimary||e.button!==0)return;
  if(e.pointerType==='touch'&&e.cancelable)e.preventDefault();
  control.setPointerCapture(e.pointerId);previous=[e.clientX,e.clientY];
 };
 control.addEventListener('touchmove',e=>{
  if(previous&&e.cancelable)e.preventDefault();
 },{passive:false});
 control.onpointermove=e=>{
  if(!previous||!control.hasPointerCapture(e.pointerId))return;
  move(e.clientX-previous[0],e.clientY-previous[1]);previous=[e.clientX,e.clientY];
 };
 control.onlostpointercapture=()=>{previous=null};
 control.onkeydown=e=>{
  const d={ArrowUp:[0,-5],ArrowDown:[0,5],ArrowLeft:[-5,0],ArrowRight:[5,0]}[e.key];
  if(d){e.preventDefault();move(...d)}
 };
 $('#'+name+'Zoom').oninput=e=>{
  crop().z=Number(e.target.value)/100;
  place(target());
  if(photo)cover(frame.contentDocument,draft,mode);
 };
 $(photo?'#centerFace':'#centerCover').onclick=()=>{Object.assign(crop(),faceStart());syncEditor()};
}
$('#bio').oninput=()=>$('#count').textContent=$('#bio').value.length+' / 400';
function drawSkills(){
 $('#tags').replaceChildren(...draft.skills.map((txt,i)=>{
  const b=document.createElement('button');
  b.textContent=txt;
  b.setAttribute('aria-label','Удалить навык «'+txt+'»');
  b.append($('#close svg').cloneNode(true));
  b.onclick=()=>{draft.skills.splice(i,1);drawSkills();error();$('#skillsEdit').focus()};
  return b;
 }));
}
function addSkill(){
 const box=$('#skillsEdit'),value=box.value.trim().replace(/\s+/g,' ');
 if(!value){box.focus();return false}
 if(draft.skills.length>=12){error('Можно указать до 12 навыков. Удалите один из них, чтобы добавить новый.');return false}
 if(draft.skills.some(s=>s.toLocaleLowerCase()===value.toLocaleLowerCase())){error('Этот навык уже есть в списке.');box.focus();return false}
 draft.skills.push(value);box.value='';drawSkills();error();box.focus();return true;
}
$('#addSkill').onclick=addSkill;
$('#skillsEdit').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();addSkill()}};
$('#save').onclick=async()=>{
 if(busy)return;
 if($('#skillsEdit').value.trim()){
  tab(true);
  if(!addSkill())return;
 }
 draft.bio=$('#bio').value.trim();
 const saved=structuredClone(draft);
 if(saved.theme!=='custom')saved.custom=null;
 error();setBusy(true);$('#cancel').disabled=$('#close').disabled=true;
 try{
  await ctx.update({profile:saved});
  dismiss();ctx.refresh();
  $(openedBy)?.focus({preventScroll:true});
  ctx.toast('Профиль сохранён');
 }catch(err){error(err.message)}
 finally{setBusy(false);$('#cancel').disabled=$('#close').disabled=false}
};
window.addEventListener('resize',()=>{refreshMain();fit()});
media.addEventListener('change',()=>{refreshMain();syncEditor()});
new ResizeObserver(fit).observe($('#well'));

export function closeEditor(){if(editor.open&&!busy)dismiss()}
