import {icon} from './art.js';

// Reframe the original profile artwork. Keep the city on the left of the form
// and extend the sky vertically so the sun stays circular on tall screens.
function cityscape(root){
 const host=root.querySelector('.gate-sky');
 const svg=document.querySelector('#privateView').content.querySelector('.sky svg').cloneNode(true);
 svg.setAttribute('preserveAspectRatio','xMaxYMax slice');
 const sky=svg.querySelector('defs');
 sky.insertAdjacentHTML('beforeend','<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14263c"/><stop offset=".55" stop-color="#263d5b"/><stop offset="1" stop-color="#536483"/></linearGradient>');
 const upperSky=document.createElementNS(svg.namespaceURI,'rect');
 for(const [key,value] of Object.entries({width:1600,height:480,y:-479,fill:'url(#night)'}))upperSky.setAttribute(key,value);
 sky.after(upperSky);
 host.append(svg);
 const size=()=>{
  const {clientWidth:w,clientHeight:h}=host;
  if(!w||!h)return;
  const narrow=w<780;
  const scale=narrow ? .52 : .55;
  const width=Math.round(Math.min(1600,Math.max(narrow?762:800,320*w/(h*scale))));
  // The tower and the sun must stay in front of the text column at tablet widths.
  const right=narrow?1600:Math.min(1600,1130+Math.round(width*.365));
  svg.setAttribute('viewBox',(right-width)+' -1680 '+width+' 2000');
 };
 size();
 const resize=new ResizeObserver(size);
 resize.observe(host);
 return ()=>resize.disconnect();
}

export function mountAuth(root,store,onHelp,onSuccess){
 const disconnect=cityscape(root);
 const $=selector=>root.querySelector(selector);
 const form=$('#loginForm'),user=$('#user'),pass=$('#pass'),reveal=$('#reveal');
 const signIn=$('#loginMode'),activate=$('#activateMode'),error=$('#loginError');
 const submit=form.querySelector('[type=submit]'),action=$('#gateAction');
 let first=false,alive=true;
 for(const slot of form.querySelectorAll('[data-glyph]'))slot.innerHTML=icon(slot.dataset.glyph,19);
 $('.login .more').onclick=onHelp;
 function visibility(show){
  pass.type=show?'text':'password';
  reveal.innerHTML=icon(show?'eye-off':'eye',19);
  const label=first?(show?'Скрыть код':'Показать код'):(show?'Скрыть пароль':'Показать пароль');
  reveal.setAttribute('aria-label',label);
 }
 visibility(false);
 reveal.onclick=()=>visibility(pass.type==='password');
 function mode(next){
  if(first===next||submit.disabled)return;
  first=next;
  signIn.setAttribute('aria-pressed',String(!first));
  activate.setAttribute('aria-pressed',String(first));
  form.classList.toggle('is-first',first);
  $('#gateInfo').textContent=first?'Введите логин и одноразовый код от администратора. Пароль можно задать в профиле.':'Введите свой пароль. Если получили код от администратора, выберите «Первый вход».';
  $('label[for="pass"]').textContent=first?'Код от администратора':'Пароль';
  pass.placeholder=first?'Введите код':'Введите пароль';
  pass.autocomplete=first?'one-time-code':'current-password';
  pass.name=first?'code':'password';
  pass.value='';
  visibility(false);
  error.hidden=true;
 }
 signIn.onclick=()=>mode(false);
 activate.onclick=()=>mode(true);
 function fail(text,input){
  error.textContent=text;
  error.hidden=false;
  input.focus();
 }
 form.oninput=()=>{error.hidden=true};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled)return;
  error.hidden=true;
  submit.disabled=signIn.disabled=activate.disabled=true;
  action.textContent='Проверяем…';
  try{
   const session=first
    ?await store.activate(user.value,pass.value)
    :await store.authenticate(user.value,pass.value);
   if(!alive)return;
   pass.value='';
   onSuccess(session);
  }catch(err){
   // Login in another tab can rotate the CSRF cookie while the form is open.
   if(err.status===403)try{await store.session()}catch{}
   if(!alive)return;
   if(err.status===401){
    pass.value='';
    return fail(first?'Проверьте логин и код от администратора.':'Проверьте логин и пароль. Для кода выберите «Первый вход».',pass);
   }
   fail(err.message,pass);
  }finally{
   submit.disabled=signIn.disabled=activate.disabled=false;
   action.textContent='Войти';
  }
 };
 return ()=>{alive=false;disconnect()};
}
