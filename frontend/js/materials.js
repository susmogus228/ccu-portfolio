import {availableTo} from './programs.js';
import {art,icon} from './art.js';
import {paintAvatars} from './editor.js';


const shortMonths='янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');
function smallDate(value){
 if(!value)return '';
 const [y,m,d]=value.split('-');
 return [d,shortMonths[+m-1],y].join(' ');
}
function count(n,one,few,many){
 return n+' '+((n%100>=11&&n%100<=14)?many:n%10===1?one:n%10>=2&&n%10<=4?few:many);
}
const heading=(label,sub='')=>'<div class="section"><h2>'+label+'</h2><span>'+sub+'</span></div>';
const status=(item,guest=false)=>guest?'':'<span class="meta">'+icon(item.public?'link-2':'lock-keyhole',16)+(item.public?'По ссылке':'Только я')+'</span>';
function thumb(item,cls,ctx){
 const pic=item.cover?'<img alt="" src="'+ctx.escape(item.cover)+'">':art(item.art||item.type);
 return '<div class="'+cls+'">'+pic+'</div>';
}
const typeName=(types,item)=>types.find(t=>t.id===item.type)?.name||'Материал';
function detailsLink(ctx,back,item){return ctx.go(back==='/profile'?'/material/'+item.id:back+'/material/'+item.id)}
function activate(el,fn,label){
 el.setAttribute('role','button');
 el.tabIndex=0;
 if(label)el.setAttribute('aria-label',label);
 el.onclick=fn;
 el.onkeydown=e=>{
  if(e.target===el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();el.click()}
 };
}
export function renderList(ctx,back,filter='all'){
 const guest=back!=='/profile',e=ctx.escape,root=document.querySelector('#materials');
 const {items:all,featuredId,types}=ctx.state;
 const allowed=types.filter(t=>availableTo(t,ctx.person.programCode));
 const canAdd=allowed.length>0;
 const canAddDefaults=allowed.filter(t=>t.builtin).length===3;
 const records=all.filter(record=>!guest||record.public);
 const by=key=>records.filter(it=>it.type===key);
 const projects=by('project'),certs=by('certificate'),achievements=by('achievement');
 const featured=projects.find(it=>it.id===featuredId)||projects[0];
 const awards=featured?achievements.filter(a=>a.relatedId===featured.id):[];
 const extras=types.filter(t=>!t.builtin&&by(t.id).length);
 const tabs=[['all','Все материалы',records],['project','Проекты',projects],['certificate','Сертификаты',certs],['achievement','Достижения',achievements],...extras.map(t=>[t.id,t.name,by(t.id)])];
 if(!tabs.some(([key])=>key===filter))filter='all';
 const bar=!guest?'<div class="bar'+(extras.length?' expanded':'')+'"><div class="tabs">'+tabs.map(([key,label,list],idx)=>{
  const tag=key===filter?'b':'span';
  return '<'+tag+' data-filter="'+key+'" '+(idx>=4?'data-user':'')+' aria-pressed="'+(key===filter)+'">'+e(label)+' <small>'+list.length+'</small></'+tag+'>';
 }).join('')+'</div>'+(canAdd?'<button class="btn" id="newItem">'+icon('plus',19)+'Добавить</button>':'')+'</div>':'';
 const attrs=it=>'data-entry="'+it.id+'"';
 const sub=it=>e(it.subtitle||typeName(types,it));
 function hero(it){
  return heading('Главный проект')+'<div class="showcase" '+attrs(it)+'>'+thumb(it,'pic',ctx)+
   '<div class="explain"><div class="type">'+sub(it)+'<em>·</em>'+ctx.date(it.date)+'</div>'+
   '<h2 data-user>'+e(it.title)+'</h2>'+(it.description?'<p data-user>'+e(it.description)+'</p>':'')+
   awards.map(a=>'<div class="win" '+attrs(a)+' data-user>'+icon('trophy',21)+e(a.title)+'</div>').join('')+
   '<div class="below"><b>Открыть проект '+icon('arrow-right',19)+'</b>'+status(it,guest)+'</div></div></div>';
 }
 function card(it){
  return '<div class="other" '+attrs(it)+'>'+thumb(it,'pic',ctx)+'<div class="dd"><small>'+sub(it)+'</small><h3 data-user>'+e(it.title)+'</h3><div class="fmeta"><small>'+smallDate(it.date)+'</small>'+status(it,guest)+'</div></div>'+icon('arrow-up-right')+'</div>';
 }
 function proof(it){
  const issuer=it.issuer||it.result||it.subtitle||typeName(types,it);
  return '<div class="proof" '+attrs(it)+'>'+thumb(it,'certimg',ctx)+'<div class="dd"><b data-user>'+e(it.title)+'</b><small data-user>'+e(issuer)+'</small><small>'+smallDate(it.date)+'</small></div><div class="sp"></div>'+status(it,guest)+icon('chevron-right')+'</div>';
 }
 const grid=(list,fn,cls)=>list.length?'<div class="'+cls+'">'+list.map(fn).join('')+'</div>':'';
 let html='';
 if(filter==='all'){
  if(featured)html+=hero(featured);
  const more=projects.filter(x=>x!==featured);
  if(guest&&more.length===1&&certs.length===1){
   html+='<div class="guestpair"><div>'+heading('Ещё один проект')+card(more[0])+'</div><div>'+heading('Сертификат')+proof(certs[0])+'</div></div>';
  }else{
   html+=grid(more,card,'moreprojects');
   if(certs.length)html+=heading('Сертификаты',count(certs.length,'документ','документа','документов'))+grid(certs,proof,'proofs');
  }
  const separate=achievements.filter(it=>!awards.includes(it));
  if(separate.length)html+=heading('Достижения')+grid(separate,proof,'proofs');
  for(const type of extras)html+=heading(e(type.name))+grid(by(type.id),proof,'proofs');
 }else{
  const [,name,list]=tabs.find(t=>t[0]===filter);
  if(list.length)html+=heading(e(name))+(filter==='project'?grid(list,card,'moreprojects'):grid(list,proof,'proofs'));
 }
 if(!html){
  const title=guest?'Нет открытых материалов':!canAdd?'Нет доступных типов материалов':
   filter==='all'?'Начните с первой работы':'В этом разделе пока пусто';
  const hint=guest?'Здесь появятся материалы, для которых автор откроет доступ.':
   !canAdd?'За доступом обратитесь к администратору колледжа.':
   canAddDefaults?'Нажмите «Добавить», чтобы сохранить проект, сертификат или достижение.':
   'Нажмите «Добавить» и выберите доступный тип материала.';
  html='<div class="blank">'+icon('folder-open',38)+'<h2>'+title+'</h2><p>'+hint+'</p></div>';
 }
 root.innerHTML=bar+html;
 root.querySelectorAll('[data-filter]').forEach(el=>activate(el,()=>{
  const key=el.dataset.filter;
  renderList(ctx,back,key);
  root.querySelector('[data-filter="'+key+'"]').focus({preventScroll:true});
 }));
 if(!guest&&canAdd)root.querySelector('#newItem').onclick=()=>ctx.go('/new');
 for(const el of root.querySelectorAll('[data-entry]')){
  const it=records.find(i=>i.id===el.dataset.entry);
  activate(el,ev=>{ev.stopPropagation();detailsLink(ctx,back,it)},it.title);
 }
}
function sizeLabel(n){
 return n>=1048576?(n/1048576).toLocaleString('ru',{maximumFractionDigits:1})+' МБ':Math.max(1,Math.round(n/1024))+' КБ';
}
export function renderDetail(root,ctx,it,back){
 const {items,types,featuredId}=ctx.state,guest=back!=='/profile',e=ctx.escape;
 const spec=types.find(t=>t.id===it.type);
 const attachments=[...(it.files||[])];
 const extra=Object.entries(it.extra||{}).map(([field,value])=>{
  if(!value)return '';
  const f=spec?.fields?.find(x=>x.id===field);
  if(value.blob||value.url){attachments.push(value);return ''}
  return line(f?.label||'Дополнительные сведения',f?.kind==='date'?ctx.date(value):String(value));
 }).join('');
 const author=ctx.person;
 const related=items.find(t=>t.id===it.relatedId&&(!guest||t.public));
 function line(title,value){return value?'<h3>'+e(title)+'</h3><p data-user>'+e(value)+'</p>':''}
 const files=attachments.map((file,i)=>'<button class="attach download" data-download="'+i+'">'+icon('file-text',24)+'<span class="dd"><b data-user>'+e(file.name)+'</b><small>'+e(file.name.split('.').pop().toUpperCase())+' · '+sizeLabel(file.size)+'</small></span><span class="sp"></span>'+icon('download',20)+'</button>').join('');
 const outcome=it.result?'<div class="outcome">'+icon(it.relatedId||it.id==='kitap'?'trophy':'check',23)+'<div>'+line('Результат',it.result)+'</div></div>':'';
 const edit=guest?'':'<button class="btn outline" id="change">'+icon('pencil',19)+'Редактировать</button>';
 root.innerHTML='<button class="return">'+icon('arrow-left',18)+(guest?'Портфолио студента':'Моё портфолио')+'</button>'+
  '<div class="lead"><div><small>'+e(it.subtitle||typeName(types,it))+' <em>·</em> '+smallDate(it.date)+'</small><h1 data-user>'+e(it.title)+'</h1></div>'+edit+'</div>'+
  '<div class="spread"><div>'+thumb(it,'pic detailArt',ctx)+files+'</div><div class="story">'+
  '<div class="author"><div class="avatar"></div><div class="dd"><b data-user>'+e(author.name)+'</b><small>'+e([it.role,author.course].filter(Boolean).join(' · '))+'</small></div>'+status(it,guest)+'</div>'+
  line('Кто выдал',it.issuer)+line('Задача',it.goal)+line(it.type==='project'?'Мой вклад':'Описание',it.contribution||it.description)+extra+outcome+
  (related?'<button class="more" id="related" data-user>'+icon('link-2')+e(related.title)+'</button>':'')+'</div></div>'+
  (guest?'':'<div class="entryTools">'+(it.type==='project'&&featuredId!==it.id?'<button id="pin">Сделать главным проектом</button>':'')+
  '<button id="visibility">'+icon(it.public?'lock-keyhole':'link-2')+(it.public?'Закрыть доступ':'Открыть по ссылке')+'</button><button id="delete">Удалить материал</button></div>');
 root.querySelector('.return').onclick=()=>ctx.go(back);
 root.querySelectorAll('[data-download]').forEach(b=>b.onclick=()=>ctx.download(attachments[Number(b.dataset.download)]));
 if(related)root.querySelector('#related').onclick=()=>detailsLink(ctx,back,related);
 paintAvatars(root);
 if(guest)return;
 const handle=(selector,fn)=>{
  const b=root.querySelector(selector);
  if(b)b.onclick=async()=>{b.disabled=true;try{await fn()}catch(err){ctx.toast(err.message)}finally{b.disabled=false}};
 };
 handle('#change',()=>ctx.go('/edit/'+it.id));
 handle('#pin',async()=>{await ctx.update({featuredId:it.id});ctx.go('/profile');ctx.toast('Главный проект обновлён')});
 handle('#visibility',async()=>{
  if(!it.public&&!await ctx.confirm('Открыть материал по ссылке?','В портфолио будут видны описание и все вложения этой записи.','Открыть доступ'))return;
  await ctx.update({items:items.map(i=>i===it?{...i,public:!i.public}:i)});
  ctx.refresh();ctx.toast(it.public?'Материал скрыт':'Материал виден по ссылке');
 });
 handle('#delete',async()=>{
  if(!await ctx.confirm('Удалить материал?',it.title+' — запись и её файлы будут удалены. Восстановить их не получится.','Удалить'))return;
  const left=items.filter(i=>i.id!==it.id).map(i=>i.relatedId===it.id?{...i,relatedId:''}:i);
  await ctx.update({items:left,featuredId:it.id===featuredId?(left.find(i=>i.type==='project')?.id||''):featuredId});
  ctx.go('/profile');ctx.toast('Материал удалён');
 });
}
