import {PROGRAMS,availableTo} from './programs.js';
import {createStore,id,activeBanner} from './store.js';
import {icon,art,brand,themes} from './art.js';
import {download,file,image} from './files.js';
import {setupEditor,showProfile,openEditor,paintAvatars,closeEditor} from './editor.js';
import {renderList,renderDetail} from './materials.js';
import {renderForm} from './material-form.js';
import {renderAdmin} from './admin.js';
import {mountAuth} from './auth.js';
import {setLocale,getLocale} from './locale.js';

const root=document.querySelector('#profile'), panel=document.querySelector('#panel');
const $=s=>root.querySelector(s);
const store=createStore(()=>reloadSession(true));
const escapes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>escapes[ch]);
const formatDate=iso=>!iso?'':new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',year:'numeric'}).format(new Date(iso+'T12:00:00')).replace(/ г\.$/,'');
let cleanup,serial=0,toastTimer,activePath='',navigationPending=false;
let navigation;
const ctx={
 id,icon,art,brand,themes,image,file,download:entry=>download(entry).catch(err=>toast(err.message)),escape,activeBanner,go,toast,confirm:ask,date:formatDate,logout,changePassword,
 update:change=>store.update(change),fieldUsage:key=>store.fieldUsage(key),
 get state(){return store.state},get account(){return store.user},get person(){return store.person},
 get programs(){return PROGRAMS.map(p=>({code:p.code,name:p[getLocale()]}))},
 get groupFilter(){return activePath.split('/')[3]||''},
 getLocale,setLocale,saveStudent:store.saveStudent,saveGroup:store.saveGroup,resetCode:store.resetCode,deleteStudent:store.deleteStudent,
 refresh:()=>render(false)
};
setupEditor(ctx);
function toast(text){
 const box=document.querySelector('#toast');
 box.textContent=text;box.hidden=false;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>box.hidden=true,3400);
}
function go(path){
 if(panel.open)panel.close();
 if(location.hash==='#'+path)render();
 else location.hash=path;
}
function popup(title,body){
 const alreadyOpen=panel.open;
 panel.innerHTML='<div class="popTitle"><h2 id="panelTitle">'+escape(title)+'</h2><button data-close aria-label="Закрыть">'+icon('x',22)+'</button></div><div class="popBody">'+body+'</div>';
 panel.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>panel.close());
 if(!alreadyOpen)panel.showModal();else panel.querySelector('[data-close]').focus();
}
function ask(title,description,action='Продолжить'){
 return new Promise(resolve=>{
  popup(title,'<p>'+escape(description)+'</p><div class="popActions"><button class="btn outline" data-close>Отмена</button><button class="btn" id="proceed">'+escape(action)+'</button></div>');
  let accepted=false;
  panel.querySelector('#proceed').onclick=()=>{accepted=true;panel.close()};
  function finish(){
   if(panel.open)return;
   panel.removeEventListener('close',finish);
   resolve(accepted);
  }
  panel.addEventListener('close',finish);
 });
}
function clickable(el,label,fn){
 if(!el)return;
 el.setAttribute('role','button');el.tabIndex=0;el.setAttribute('aria-label',label);
 el.onclick=fn;
 el.onkeydown=ev=>{if(ev.target===el&&['Enter',' '].includes(ev.key)){ev.preventDefault();el.click()}};
}
function linkCollege(el){
 if(!el)return;
 const a=document.createElement('a');
 a.className=el.className;a.href='https://ccu.edu.kz/';a.target='_blank';a.rel='noreferrer';
 a.append(...el.childNodes);el.replaceWith(a);
}
const setupHint='Код уже использован. Задайте пароль для следующего входа.';
const passwordAction=()=>ctx.state?.needsPassword?'Задать пароль':'Сменить пароль';
function passwordNotice(){
 const notice=$('#passwordNotice');
 if(!ctx.state?.needsPassword){
  if(notice){
   const restore=notice.contains(document.activeElement);
   notice.remove();
   if(restore)$('.tools2 .btn')?.focus({preventScroll:true});
  }
  return;
 }
 const banner=$('.land');
 if(!banner||notice||!document.body.classList.contains('v-a1'))return;
 banner.insertAdjacentHTML('afterend','<div role="note" id="passwordNotice"><div class="wrap">'+icon('lock-keyhole',21)+
  '<p>'+setupHint+'</p><button class="btn outline" type="button" id="setPassword">'+passwordAction()+'</button></div></div>');
 $('#setPassword').onclick=changePassword;
}
function help(login=false){
 popup(login?'Помощь со входом':'Как пользоваться портфолио',login?
  '<p>Во вкладке «Первый вход» введите логин и одноразовый код от администратора. Нажмите «Войти».</p><p>В профиле нажмите «Задать пароль». В следующий раз войдите с этим паролем на вкладке «Вход».</p><p>Если вы забыли пароль, обратитесь к администратору за новым кодом.</p>':
  '<h3>Оформление профиля</h3><p>Нажмите на аватар или карандаш. Выберите обложку, добавьте фотографию и заполните раздел «Обо мне».</p>'+
  '<h3>Материалы</h3><p>Нажмите «Добавить», выберите тип и прикрепите файл. Откройте материал, чтобы изменить его или сделать проект главным.</p>'+
  '<h3>Кто видит мои работы?</h3><p>У новых записей выбран режим «Только я». В раздел «Как видят другие» попадут только записи с доступом «По ссылке».</p>'+
  '<h3>Доступ к аккаунту</h3><p>'+(ctx.state?.needsPassword?setupHint:'Нажмите на имя в шапке, чтобы сменить пароль или выйти из аккаунта.')+'</p>'+
  '<button type="button" id="helpPassword" class="btn outline">'+icon('lock-keyhole',18)+passwordAction()+'</button>');
 if(!login)panel.querySelector('#helpPassword').onclick=changePassword;
}
function share(){
 const publicItems=ctx.state.items.filter(i=>i.public);
 const token=ctx.state.share;
 const url=location.href.split('#')[0]+'#/share/'+store.user+'/'+token;
 popup('Поделиться портфолио','<p>Открытых материалов — '+publicItems.length+'. Остальные записи и номер группы скрыты.</p>'+
  '<div class="shareHint">'+(location.hostname==='127.0.0.1'||location.hostname==='localhost'?'Сервер запущен на этом компьютере. Ссылку можно открыть в другом браузере на нём. Для отправки сохраните портфолио в PDF.':'Любой, у кого есть ссылка и доступ к сайту, сможет увидеть открытые материалы и скачать вложения.')+'</div>'+
  (token?'<input aria-label="Ссылка на портфолио" id="shareUrl" readonly value="'+escape(url)+'"><div class="popActions"><button class="btn outline" id="revoke">Отозвать</button><button class="btn" id="copy">Копировать ссылку</button></div>':
  '<button class="btn popFull" id="createLink">Создать ссылку</button>')+
  '<div class="popActions"><button id="inspect">Как видят другие</button><button id="print">'+icon('file-text')+'Сохранить в PDF</button></div>');
 const bind=(key,fn)=>{const button=panel.querySelector(key);if(button)button.onclick=async()=>{
  button.disabled=true;try{await fn()}catch(err){panel.close();toast(err.message)}finally{button.disabled=false}
 }};
 bind('#createLink',async()=>{await ctx.update({share:true});share()});
 bind('#revoke',async()=>{if(await ask('Отозвать ссылку?','Эта ссылка больше не будет открывать портфолио.','Отозвать')){await ctx.update({share:null});toast('Ссылка отозвана')}});
 bind('#copy',async()=>{
  const input=panel.querySelector('#shareUrl');input.select();
  try{await navigator.clipboard.writeText(url);panel.querySelector('#copy').textContent='Скопировано'}
  catch{panel.querySelector('#copy').textContent='Нажмите Ctrl+C'}
 });
 bind('#inspect',()=>go('/preview'));
 bind('#print',()=>go('/print'));
}
// The session belongs to the server. Changes in a second tab must also hide the old workspace.
const sessions=typeof BroadcastChannel==='function'?new BroadcastChannel('ccu-auth'):null;
let leaving=false;
function reloadSession(loggedOut=false){
 if(leaving||location.hash.startsWith('#/share/'))return;
 leaving=true;
 cleanup=null;store.clear();root.replaceChildren();
 if(loggedOut)history.replaceState(null,'','#/login');
 location.reload();
}
if(sessions)sessions.onmessage=event=>{
 // A password change in a second tab should not discard an open material draft.
 if(event.data==='password'&&store.state)return checkWorkspace();
 reloadSession();
};

// A reset or deletion from another device also invalidates an open workspace.
let checkingSession=false;
async function checkWorkspace(){
 const state=store.state;
 if(checkingSession||leaving||document.hidden||!state||state.role==='guest')return;
 checkingSession=true;
 try{
  const session=await store.checkSession();
  if(state!==store.state)return;
  if(session.role!==state.role||session.user!==state.user)return reloadSession(!session.role);
  if(state.needsPassword&&session.needsPassword===false){
   state.needsPassword=false;
   if(panel.open){
    if(panel.querySelector('#passwordForm'))panel.close();
    else if(panel.querySelector('#helpPassword'))help();
    else if(panel.querySelector('[data-account=password]'))accountMenu();
   }
   passwordNotice();
  }
 }catch{/* Keep drafts during a network interruption. API operations still check the session. */}
 finally{checkingSession=false}
}
document.addEventListener('visibilitychange',checkWorkspace);
window.addEventListener('pageshow',ev=>{if(ev.persisted)checkWorkspace()});
setInterval(checkWorkspace,60000);
async function logout(){
 if(leaving||navigationPending)return;
 const dirty=cleanup?.hasChanges?.();
 if(ctx.state?.needsPassword){
  const message=dirty?'Код уже использован. Для следующего входа потребуется новый код от администратора. Несохранённые изменения будут потеряны.':'Код уже использован. Для следующего входа потребуется новый код от администратора.';
  if(!await ask('Выйти без пароля?',message,'Выйти'))return;
 }else if(dirty&&!await ask('Отменить изменения?','Введённые данные и новые файлы не сохранятся.','Выйти'))return;
 try{
  await store.logout();
  sessions?.postMessage('logout');
  reloadSession(true);
 }catch(err){toast(err.message)}
}
function changePassword(){
 const first=Boolean(ctx.state.needsPassword);
 popup(passwordAction(),
  '<form id="passwordForm">'+
  (first?'':'<label for="currentPassword">Текущий пароль</label><input id="currentPassword" type="password" autocomplete="current-password" required maxlength="128">')+
  '<label for="newPassword">Новый пароль</label><input id="newPassword" type="password" autocomplete="new-password" required maxlength="128" aria-describedby="passwordHelp">'+
  '<small id="passwordHelp">От 12 до 128 символов.</small>'+
  '<label for="repeatPassword">Повторите новый пароль</label><input id="repeatPassword" type="password" autocomplete="new-password" required maxlength="128">'+
  '<p role="alert" id="passwordError" hidden></p><div class="popActions"><button type="button" class="btn outline" data-close>Отмена</button>'+
  '<button type="submit" class="btn">Сохранить пароль</button></div></form>');
 const form=panel.querySelector('#passwordForm'),problem=form.querySelector('#passwordError');
 const current=form.querySelector('#currentPassword'),next=form.querySelector('#newPassword'),repeat=form.querySelector('#repeatPassword');
 const submit=form.querySelector('[type=submit]');
 (current||next).focus();
 form.oninput=()=>{problem.hidden=true};
 const fail=(text,field)=>{problem.textContent=text;problem.hidden=false;field.focus()};
 panel.addEventListener('close',()=>form.reset(),{once:true});
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(submit.disabled)return;
  if(Array.from(next.value).length<12)return fail('Пароль должен содержать не менее 12 символов.',next);
  if(next.value!==repeat.value)return fail('Пароли не совпадают.',repeat);
  if(next.value===current?.value)return fail('Выберите другой пароль.',next);
  submit.disabled=true;
  try{
   await store.changePassword(current?.value,next.value);
   sessions?.postMessage('password');
   if(form.isConnected)panel.close();
   passwordNotice();
   toast(first?'Пароль сохранён':'Пароль изменён');
  }catch(err){if(form.isConnected&&panel.open)fail(err.message,current||next)}
  finally{submit.disabled=false}
 };
}
function accountMenu(){
 const links=[
 ['home','user-round','Моё портфолио'],['look','pencil','Изменить профиль'],['send','link-2','Поделиться'],
 ['password','lock-keyhole',passwordAction()],['help','circle-help','Помощь'],['exit','arrow-left','Выйти']
 ];
 popup(ctx.person.name,'<div class="accountList">'+links.map(([key,ic,name])=>'<button data-account="'+key+'">'+icon(ic,20)+name+icon('chevron-right',16)+'</button>').join('')+'</div>');
 for(const b of panel.querySelectorAll('[data-account]'))b.onclick=()=>{
  const key=b.dataset.account;
  if(key==='password')return changePassword();
  panel.close();
  if(key==='look'){if($('.land'))openEditor();else go('/profile/edit')}
  else if(key==='help')help();
  else if(key==='send')share();
  else if(key==='exit')logout();
  else go('/profile');
 };
}
function accessibility(){
 document.documentElement.classList.toggle('accessible');
 const enabled=document.documentElement.classList.contains('accessible');
 localStorage.setItem('ccu-contrast',enabled?'1':'0');
 $('.top .meta')?.setAttribute('aria-pressed',String(enabled));
 toast(enabled?'Увеличенный шрифт и контраст включены':'Обычный режим');
}
function header(login=false){
 const langs=$('.lang');
 if(langs){
  langs.innerHTML=[['kk','ҚАЗ'],['ru','РУС'],['en','ENG']].map(([code,name])=>{
   const tag=code===getLocale()?'b':'span';
   return '<'+tag+' data-locale="'+code+'" aria-pressed="'+(tag==='b')+'">'+name+'</'+tag+'>';
  }).join(' ');
  for(const el of langs.children)clickable(el,el.textContent,()=>{
   if(el.dataset.locale!==getLocale()){
    setLocale(el.dataset.locale);
    for(const a of langs.children){a.setAttribute('aria-pressed',String(a===el));a.classList.toggle('chosen',a===el)}
    langs.classList.add('switched');
   }
  });
 }
 linkCollege($('.top .meta:last-child'));
 clickable($('.top .meta'),'Версия для слабовидящих',accessibility);
 $('.top .meta')?.setAttribute('aria-pressed',String(document.documentElement.classList.contains('accessible')));
 if(login){
  clickable($('header .meta'),'Помощь со входом',()=>help(true));linkCollege($('header .brand'));return;
 }
 for(const el of root.querySelectorAll('header .brand, header .nav b'))clickable(el,'Моё портфолио',()=>go('/profile'));
 const who=$('header .who');
 if(who){
  const a=who.querySelector('.avatar');
  for(const child of who.childNodes)if(child.nodeType===3){
   const name=document.createElement('span');name.dataset.user='';name.textContent=ctx.person.name.split(' ')[0]+' ';child.replaceWith(name);
  }
  if(a?.tagName==='BUTTON'){
   const span=document.createElement('div');span.className='avatar';span.append(...a.childNodes);a.replaceWith(span);
  }
  clickable(who,'Меню профиля',accountMenu);
 }
 clickable($('header .mob'),'Меню профиля',accountMenu);
 const bell=$('header .wrap>.ic');
 if(bell){
  const b=document.createElement('button');b.className='alerts';b.setAttribute('aria-label','Уведомления');
  bell.replaceWith(b);b.append(bell);
  b.onclick=()=>{
   const notes=ctx.state.banners.filter(activeBanner).map(v=>'<li data-user>Доступна обложка «'+escape(v.name)+'»</li>');
   notes.push(...ctx.state.types.filter(v=>!v.builtin&&availableTo(v,ctx.person.programCode)).map(v=>'<li data-user>Добавлен тип «'+escape(v.name)+'»</li>'));
   popup('Уведомления',notes.length?'<ul>'+notes.join('')+'</ul>':'<p>Новых уведомлений нет.</p>');
  };
 }
 const nav=root.querySelectorAll('.nav span');
 clickable(nav[0],'Поделиться',share);clickable(nav[1],'Помощь',()=>help());
 const footer=root.querySelectorAll('footer .wrap>span');
 clickable(footer[0],'Инструкция для студентов',()=>help());
 clickable(footer[1],'Поддержка',()=>popup('Поддержка','<p>Для получения доступа обратитесь к администратору колледжа.</p><a href="https://ccu.edu.kz/" target="_blank" rel="noreferrer">Сайт колледжа ↗</a>'));
 paintAvatars(root);
}
function login(){
 document.body.className='f-signin';
 root.replaceChildren(document.querySelector('#loginView').content.cloneNode(true));
 header(true);
 cleanup=mountAuth(root,store,()=>help(true),session=>{
  sessions?.postMessage('login');
  history.replaceState(null,'','#'+(session.role==='admin'?'/admin/students':'/profile'));
  render();
 });
}
function shell(detail,guest){
 const layout=document.querySelector(guest?'#publicView':'#privateView').content;
 const main=document.createElement('div');
 if(detail)main.className='wrap one';
 const nodes=[...layout.children].filter(el=>el.matches(guest?'header':'.top,header')).map(el=>el.cloneNode(true));
 root.replaceChildren(...nodes,main,layout.querySelector('footer').cloneNode(true));
 if(!guest)header();else linkCollege($('header .meta'));
 return main;
}
function missing(text){
 root.innerHTML='<main class="wrap blank boot"><h1>'+escape(text)+'</h1><a href="#/profile">В личный кабинет</a></main>';
}
async function render(scroll=true){
 let path=location.hash.slice(1)||'/profile';
 if(navigationPending)return;
 if(cleanup?.hasChanges?.()){
  navigationPending=true;
  const leave=await ask('Отменить изменения?','Введённые данные и новые файлы не сохранятся.','Отменить изменения');
  navigationPending=false;
  if(!leave){history.replaceState(null,'','#'+activePath);return}
  path=location.hash.slice(1)||'/profile';
 }
 activePath=path;
 const seq=++serial;
 navigation?.abort();
 navigation=new AbortController();
 const {signal}=navigation;
 if(panel.open)panel.close();
 closeEditor();
 if(typeof cleanup==='function')cleanup();
 cleanup=null;
 if(scroll)window.scrollTo(0,0);
 document.body.className='';
 document.title='Портфолио студента · CCU';
 root.inert=true;
 const pending=setTimeout(()=>{
  if(seq===serial)root.innerHTML='<p class="boot" role="status">Открываем портфолио…</p>';
 },300);
 const parts=path.split('/').filter(Boolean);
 const adminView=parts[0]==='admin'&&parts[1]==='view';
 const shared=parts[0]==='share',guest=shared||adminView||['preview','print'].includes(parts[0]);
 const validPart=value=>!!value&&/^[\w-]+$/.test(value);
 try{
  let endpoint='state';
  if(shared){
   if(!validPart(parts[1])||!validPart(parts[2]))return missing('Ссылка недействительна');
   endpoint='share/'+parts[1]+'/'+parts[2];
  }else{
   const session=await store.session(signal);
   if(seq!==serial)return;
   if(!session.role){
    history.replaceState(null,'','#/login');activePath='/login';
    return login();
   }
   const admin=session.role==='admin';
   if(parts[0]==='login'||admin!==(parts[0]==='admin')||(adminView&&!validPart(parts[2]))){
    history.replaceState(null,'','#'+(admin?'/admin/students':'/profile'));
    return render();
   }
   if(adminView)endpoint='view/'+parts[2];
  }
  await store.load(endpoint,signal);
  if(seq!==serial)return;
  clearTimeout(pending);
  const back=adminView?'/admin/view/'+parts[2]:shared?'/share/'+parts[1]+'/'+parts[2]:guest?'/preview':'/profile';
  const route=shared||adminView?parts.slice(3):guest?parts.slice(1):parts;
  if(!guest&&route[0]==='admin'){
   document.title='Администрирование · CCU';root.replaceChildren();
   const section=['students','groups','settings','banners','types'].includes(route[1])?route[1]:'students';
   cleanup=renderAdmin(root,ctx,section);return;
  }
  const item=store.state.items.find(it=>it.id===route[1]&&(!guest||it.public));
  if(!guest&&['new','edit'].includes(route[0])){
   if(route[0]==='edit'&&!item)return missing('Материал не найден');
   const host=shell(false,false);
   cleanup=renderForm(host,ctx,item||null);return;
  }
  if(route[0]==='material'){
   if(!item)return missing('Материал не найден или скрыт');
   document.title=item.title+' · CCU';
   renderDetail(shell(true,guest),ctx,item,back);return;
  }
  if(!guest&&route[0]!=='profile')return missing('Страница не найдена');
  showProfile(guest,shared,adminView);
  if(!guest){header();passwordNotice()}else linkCollege($('header .meta'));
  renderList(ctx,back);
  if(path==='/profile/edit'){
   history.replaceState(null,'','#/profile');openEditor();
  }
  if(path==='/print'){
   history.replaceState(null,'','#/preview');
   await document.fonts.ready;if(seq===serial)window.print();
  }
 }catch(err){
  if(seq!==serial||signal.aborted||leaving)return;
  if(shared&&[400,403,404].includes(err.status))return missing('Ссылка недействительна или отозвана');
  if(adminView&&err.status===404)return go('/admin/students');
  missing('Не удалось открыть страницу');
  const detail=document.createElement('p');detail.textContent=err.message;
  const b=document.createElement('button');b.className='btn';b.textContent='Повторить';b.onclick=()=>render();
  $('main').append(detail,b);
 }finally{
  clearTimeout(pending);
  if(seq===serial)root.inert=false;
 }
}
document.documentElement.classList.toggle('accessible',localStorage.getItem('ccu-contrast')==='1');
window.addEventListener('beforeunload',ev=>{
 if(cleanup?.hasChanges?.()){ev.preventDefault();ev.returnValue=''}
});
window.addEventListener('hashchange',()=>render());
window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});
setLocale(getLocale());
render();
