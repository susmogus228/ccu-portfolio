import { mountDirectory } from './directory.js';

const builtins = {
  project: ['folder-open', 'Название, роль, дата, описание'],
  certificate: ['award', 'Название, организация, дата выдачи'],
  achievement: ['trophy', 'Мероприятие, результат, дата']
};
const names = { almaty: 'Алматы', mountains: 'Горы', space: 'Космос' };
const motions = { none: 'Без движения', pan: 'Плавное движение', snow: 'Снег' };
const kinds = { text: 'Текст', date: 'Дата', file: 'Файл' };
const normalize = value => value.trim().replace(/\s+/g, ' ');
const key = value => normalize(value).toLocaleLowerCase('ru');
const options = (map, current) => Object.entries(map).map(([id, label]) =>
  `<option value="${id}"${current === id ? ' selected' : ''}>${label}</option>`).join('');
const typeCount = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'активный тип' :
  n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'активных типа' : 'активных типов');

export function renderAdmin(root, ctx, section = 'types') {
  const {icon, escape: esc} = ctx;
  const banners = section === 'banners';
  let alive = true;
  let dialog;
  let busy = false;
  let theme = 'system';
  try { theme = localStorage.getItem('ccu-admin-theme') || 'system'; } catch {}
  const app = document.createElement('div');
  app.className = 'cc-admin';
  root.replaceChildren(app);
  const $ = selector => app.querySelector(selector);
  const btn = (action, label, symbol, cls = '', extra = '') =>
    `<button type="button" class="${cls}" data-act="${action}" ${extra}>${symbol ? icon(symbol, 18) : ''}${label}</button>`;
  const open = (heading, body) => {
    dialog = $('dialog');
    dialog.innerHTML = `<div class="drawerhead"><h2 id="ca-heading">${heading}</h2>
      ${btn('close', '', 'x', 'ca-icon', 'aria-label="Закрыть"')}</div>
      <div class="ca-error" role="alert" hidden></div>${body}`;
    dialog.oncancel = event => { if (busy) event.preventDefault(); };
    dialog.oninput = () => {
      const error = $('.ca-error');
      if (error && !error.hidden) {
        error.hidden = true;
        dialog.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
      }
    };
    dialog.onclose = event => { if (!event.target.open) event.target.replaceChildren(); };
    dialog.showModal();
    dialog.scrollTop = 0;
    return dialog;
  };
  const fail = (message, control) => {
    const box = $('.ca-error');
    box.textContent = message;
    box.hidden = false;
    if (control) {
      control.focus({preventScroll:true});
      control.setAttribute('aria-invalid', 'true');
      control.before(box);
    } else {
      $('.drawerhead').after(box);
    }
    box.scrollIntoView({block:'nearest'});
  };
  const actions = text => `<div class="save">${btn('close', 'Отмена', '', 'btn outline')}
    <button class="btn" type="submit">${icon('check')}${text}</button></div>`;
  const commit = async (patch, msg, focus) => {
    if (busy || !alive) return;
    busy = true;
    const form = $('form');
    if (form) form.inert = true;
    try {
      await ctx.update(patch);
      if (!alive) return;
      repaint();
      $(focus)?.focus({preventScroll:true});
      ctx.toast(msg);
    } catch (err) {
      if (!alive) return;
      if (dialog?.open) fail(err.message);
      else ctx.toast(err.message);
    } finally {
      if (form) form.inert = false;
      busy = false;
    }
  };

  function repaint() {
    if (!alive) return;
    if (dialog?.open) dialog.close();
    paint();
  }

  function paint() {
    const {types, banners: list} = ctx.state;
    const count = types.filter(t => t.active).length;
    const total = list.filter(ctx.activeBanner).length + Object.keys(names).length;
    const directory = section === 'students' || section === 'groups';
    const link = (action, title, glyph, n) => {
      const selected = section === action || (action === 'students' && directory);
      return btn(action, title + (n == null ? '' : `<span>${n}</span>`), glyph,
        'link' + (selected ? ' selected' : ''), selected ? 'aria-current="page"' : '');
    };
    const tabs = link('types','Типы материалов','files',count) + link('banners','Баннеры','panels-top-left',total);
    const people = link('students','Студенты и группы','users');
    const settings = link('settings','Настройки','settings');
    app.dataset.scheme = theme;
    app.innerHTML = `<div class="shell">
      <aside>
        <div class="brand"><img src="assets/crest.png" alt=""><strong>Портфолио<br><span>Личный кабинет</span></strong></div>
        <div class="kicker">Управление</div>
        ${btn('overview','Обзор','layout-grid','link')}
        ${people}
        <div class="kicker">Справочники</div>${tabs}
        ${settings}
        <div class="sp"></div>
        ${btn('help','Инструкция','circle-question-mark','link')}
        <a href="https://ccu.edu.kz/" class="link" target="_blank" rel="noopener noreferrer">${icon('external-link')}Сайт колледжа</a>
      </aside>
      <div class="body">
        <div class="brow">
          <div class="mob">${btn('menu','','menu','ca-icon','aria-label="Меню"')}<img src="assets/crest.png" alt="CCU"></div>
          <div class="deep">Колледж Каспийского Университета ${icon('chevron-right',15)}<b>Администрирование</b></div>
          <div class="sp"></div>
          ${btn('menu', 'Администратор ' + icon('chevron-down',15),'user-round','account')}
        </div>
        <nav class="ca-tabs" aria-label="Администрирование">${people}${tabs}${settings}</nav>
        <main class="space"></main>
      </div></div><dialog class="drawer" aria-labelledby="ca-heading"></dialog>`;
    dialog = $('dialog');
    const main = $('main.space');
    if (directory) {
      mountDirectory(main,ctx,section,{open,fail,commit,actions,repaint});
      return;
    }
    if (section === 'settings') {
      renderSettings(main);
      return;
    }
    main.innerHTML = `<div class="title"><div><h1>${banners ? 'Баннеры' : 'Типы материалов'}</h1>
      <span>${banners ? 'Доступно студентам · ' + total : typeCount(count)}</span></div>
      ${btn('add',banners ? 'Новый баннер' : 'Новый тип','plus','btn')}</div>
      ${banners ? bannerList(list) : typeList(types)}`;
  }

  function renderSettings(main) {
    main.innerHTML = `<div class="title"><div><h1>Настройки</h1>
      <span>Применяются сразу и сохраняются в этом браузере.</span></div></div>
      <div class="panel ca-settings">
        <div class="ca-setting">${icon('globe',22)}
          <label for="ca-locale">Язык интерфейса</label>
          <select class="input" id="ca-locale" translate="no">${options({ru:'Русский',kk:'Қазақша',en:'English'},ctx.getLocale())}</select>
        </div>
        <div class="ca-setting">${icon('panels-top-left',22)}
          <label for="ca-theme">Оформление админки</label>
          <select class="input" id="ca-theme">${options({light:'Светлое',dark:'Тёмное',system:'Как в системе'},theme)}</select>
        </div>
      </div>`;
    $('#ca-locale').onchange = event => {
      ctx.setLocale(event.target.value);
      repaint();
      $('#ca-locale')?.focus({preventScroll:true});
    };
    $('#ca-theme').onchange = event => {
      app.dataset.scheme = theme = event.target.value;
      try { localStorage.setItem('ccu-admin-theme',theme); } catch {}
    };
  }

  function typeList(types) {
    return [true, false].map(active=>{
      const rows=types.map((t,i)=>{
        if (t.active !== active) return '';
        const [symbol, text] = builtins[t.id] || ['files', 'Название, дата, описание'];
        const sub = [text, ...t.fields.map(f=>f.label)].join(', ');
        return `<div class="admrow">${icon(symbol,24)}
          <div class="dd"><b${t.builtin?'':' data-user'}>${esc(t.name)}</b><small${t.fields.length?' data-user':''}>${esc(sub)}</small>
            ${t.programCodes?.length ? `<small class="ca-scope-summary"><span>Выбранные специальности</span> · ${t.programCodes.length}</small>` : ''}</div>
          <div class="ca-row-tools">
          ${!t.builtin ? btn('toggle',active?'В архив':'Вернуть','','ca-link',`data-index="${i}"`) : ''}
          ${btn('edit','','pencil','ca-icon',`aria-label="Изменить тип ${esc(t.name)}" data-index="${i}"`)}
          </div></div>`;
      }).join('');
      return rows ? `${active?'':'<h2 class="ca-group">Архив</h2>'}<div class="panel">${rows}</div>` : '';
    }).join('');
  }

  function bannerList(list) {
    const rows = list.map((b,i)=>{
      const shown = ctx.activeBanner(b);
      const status = !b.active ? 'Скрыт' : shown ? 'Доступен' :
        b.from && b.from > localDate() ? 'Запланирован' : 'Период завершён';
      const dates = [b.from && 'с '+ctx.date(b.from),b.until && 'по '+ctx.date(b.until)].filter(Boolean).join(' ');
      return `<div class="admrow">
        <img class="ca-thumb" src="${esc(b.image)}" alt="">
        <div class="dd"><b data-user>${esc(b.name)}</b><small>${motions[b.motion]} · <strong class="${shown?'ca-on':''}">${status}</strong></small>
        ${dates ? '<small>'+esc(dates)+'</small>' : ''}</div>
        <div class="ca-row-tools">
          ${btn('toggle',b.active?'Скрыть':'Включить','','ca-link',`data-index="${i}"`)}
          ${btn('edit','','pencil','ca-icon',`aria-label="Изменить баннер ${esc(b.name)}" data-index="${i}"`)}
          ${btn('remove','','x','ca-icon',`aria-label="Удалить баннер ${esc(b.name)}" data-index="${i}"`)}
        </div></div>`;
    }).join('');
    const preset = Object.entries(names).map(([id,name])=>`<div>
      <img src="${esc(ctx.themes[id])}" alt=""><b>${name}</b><small>${id==='almaty'?'По умолчанию':'Встроенный баннер'}</small></div>`).join('');
    return `<div class="panel">${rows || `<div class="ca-empty"><h2>Баннеры колледжа</h2>
      <p>Добавьте обложку для студенческого профиля. Для праздничного баннера можно выбрать эффект и даты показа.</p></div>`}</div>
      <h2 class="ca-group">Всегда доступны</h2><div class="ca-built">${preset}</div>`;
  }

  function menu(action) {
    if (action==='help') {
      open('Инструкция', `<div class="ca-guide">
        <h3>Студенты и группы</h3><p>Выберите группу и создайте учётную запись. Специальность и курс определяются по группе.</p>
        <h3>Типы материалов</h3><p>Откройте «Новый тип». Назовите его и добавьте поля, которые заполнят студенты. Для каждого поля выберите формат и укажите, обязательно ли оно.</p>
        <p>В архиве тип скрыт при добавлении. Существующие записи сохраняются. Поля с ответами можно переименовать, их формат изменить нельзя.</p>
        <h3>Баннеры</h3><p>Нажмите «Новый баннер», загрузите JPG, PNG или WebP и выберите эффект. Для праздничной обложки задайте даты начала и окончания включительно.</p>
        <p>Студент выбирает баннер через карандаш в профиле. Если баннер недоступен, вместо него видна панорама Алматы.</p>
        <h3>Доступ к аккаунту</h3><p>Если студент забыл пароль, откройте его запись и нажмите «Сбросить код». Передайте новый код только этому студенту.</p>
        ${btn('close','Понятно','','btn')}</div>`);
      return;
    }
    const {types,students=[],groups=[],banners:list}=ctx.state;
    const overview = action==='overview';
    const counter = (id,title,glyph,n) => btn(id, title+`<span>${n}</span>`, glyph, 'link');
    open(overview?'Обзор':'Администратор', `<div class="ca-menu">
      ${overview ? counter('students','Студенты','users',students.length) + counter('groups','Группы','graduation-cap',groups.length) :
        btn('overview','Обзор','layout-grid','link') + btn('students','Студенты и группы','users','link')}
      ${counter('types','Типы материалов','files',types.filter(t=>t.active).length)}
      ${counter('banners','Баннеры','panels-top-left',Object.keys(names).length + list.filter(ctx.activeBanner).length)}
      ${btn('settings','Настройки','settings','link')}
      ${btn('help','Инструкция','circle-question-mark','link')}
      ${btn('password','Сменить пароль','lock-keyhole','link')}
      ${btn('logout','Выйти','arrow-left','link')}</div>`);
  }

  async function editType(index) {
    const initial = ctx.state.types[index];
    const fields = structuredClone(initial?.fields || []);
    let existing = new Set();
    if(initial && fields.length){
      busy=true;
      try {
        existing=await ctx.fieldUsage(initial.id);
      } catch (err) {
        if(alive)ctx.toast(err.message);
        return;
      } finally { busy=false; }
      if(!alive)return;
    }
    const used = f => existing.has(f.id);
    const savedCodes = initial?.programCodes || [];
    const savedScope = savedCodes.length ? 'selected' : 'on';
    const scopes = {on:'Студенты всех специальностей', selected:'Выбранные специальности'};
    if (!initial?.builtin) scopes.off='Никто · тип в архиве';
    const programs = ctx.programs || [];
    const choices = programs.map(({code,name}) =>
      `<label class="ca-check" data-user>
        <input type="checkbox" name="programCodes" value="${esc(code)}" ${savedCodes.includes(code)?'checked':''}>
        <span><span class="ca-code">${esc(code)}</span> ${esc(name)}</span>
      </label>`).join('');
    open(initial?'Изменить тип материала':'Новый тип материала',
      `<form><label for="ca-name">Название типа</label>
        <input class="input" id="ca-name" maxlength="60" placeholder="Например, практика" value="${esc(initial?.name || '')}" required ${initial?.builtin?'readonly':''}>
        <h3>Поля для студента</h3>
        ${initial?.builtin?`<p class="ca-base">Стандартные поля · ${builtins[initial.id][1]}</p>`:''}
        <div id="ca-fields"></div>
        <div class="ca-add-line">${btn('field','Добавить поле','plus','more')}
          ${!initial?btn('example','Пример «Практика»','','ca-link'):''}</div>
        <label for="ca-scope">Кто может добавить запись</label>
        <select class="input" id="ca-scope">${options(scopes,initial?.active===false?'off':savedScope)}</select>
        <fieldset id="ca-programs" hidden>
          <legend>Специальности</legend>
          <div class="ca-program-tools">
            <button class="ca-link" type="button" id="ca-all">Выбрать все</button>
            <button class="ca-link" type="button" id="ca-clear">Снять выбор</button>
          </div>
          <div class="ca-program-options">${choices}</div>
        </fieldset>
        <p class="hint" id="ca-hint"></p>
        ${actions(initial?'Сохранить':'Создать тип')}</form>`);
    const name = $('#ca-name'), scope = $('#ca-scope');
    const programBox = $('#ca-programs');
    const programChecks = [...programBox.querySelectorAll('input[name="programCodes"]')];
    const checkedCodes = () => programChecks.filter(c=>c.checked).map(c=>c.value);
    const selectAll = value => {
      for (const c of programChecks) c.checked=value;
      $('.ca-error').hidden=true;
      $('#ca-all').removeAttribute('aria-invalid');
    };
    $('#ca-all').onclick=()=>selectAll(true);
    $('#ca-clear').onclick=()=>selectAll(false);
    const hint = ()=>{
      programBox.hidden=scope.value!=='selected';
      $('#ca-hint').textContent = scope.value==='selected'
        ? 'Укажите специальности, которым разрешено добавлять записи. Студенты по-прежнему смогут открыть и изменить свои прежние материалы.'
        : scope.value==='off'
        ? 'При добавлении этот тип будет скрыт. Существующие записи сохранятся.'
        : 'В форме добавления появится ' + (normalize(name.value) ? '«'+normalize(name.value)+'»' : 'новый тип') +
          '. Название, дата и описание входят в каждую запись.';
      const example=$('[data-act=example]');
      if (example) example.hidden=!!name.value||fields.length>0;
    };
    name.oninput=hint;
    scope.onchange=()=>{
      hint();
      if (scope.value==='selected') {
        // Make the newly revealed list reachable even if the selector was at the bottom.
        dialog.querySelector('label[for=ca-scope]').scrollIntoView({block:'start'});
      }
    };
    const redraw = (editing=-1)=>{
      const box=$('#ca-fields');
      const error=$('.ca-error');
      error.hidden=true;
      $('.drawerhead').after(error);
      box.innerHTML=fields.map((f,i)=>{
        const locked=used(f);
        const choice = `<select class="ca-kind" aria-label="Формат поля ${i+1}" ${locked?'disabled':''}>${options(kinds,f.kind)}</select>`;
        return editing===i?`<div class="ca-field-edit" data-field="${i}">
          <label for="ca-label">Название поля</label>
          <input id="ca-label" class="input" maxlength="70" required placeholder="Например, организация" value="${esc(f.label)}">
          <div class="ca-field-settings">${choice}<label class="ca-check"><input type="checkbox" ${f.required?'checked':''}>Обязательно</label></div>
          ${locked?'<small>Поле уже заполнено в материалах. Формат и удаление недоступны.</small>':''}
          <div class="ca-edit-actions">${locked?'':btn('drop-field','Удалить поле','','ca-link')}${btn('done','Готово','check','thin')}</div></div>` :
          `<div class="adminfield" data-field="${i}"><div class="dd"><b data-user>${esc(f.label||'Без названия')}</b><small>${f.required?'Обязательно':'По желанию'}</small></div>
          ${choice}${btn('field-edit','','pencil','ca-icon',`aria-label="Править поле ${i+1}"`)}</div>`;
      }).join('');
      hint();
      if(editing>=0) $('#ca-label').focus();
    };
    const validFields=()=>{
      const labels=new Set();
      for(const [i,f] of fields.entries()){
        const label=key(f.label);
        if(!label || labels.has(label)){
          redraw(i);
          fail(!label?'Укажите название поля.':'Поле с таким названием уже есть.',$('#ca-label'));
          return false;
        }
        labels.add(label);
      }
      return true;
    };
    redraw();
    const form=$('form');
    form.oninput=form.onchange=e=>{
      const field=e.target.closest('[data-field]');
      if(!field)return;
      const f=fields[field.dataset.field];
      if(e.target.id==='ca-label')f.label=e.target.value;
      if(e.target.type==='checkbox')f.required=e.target.checked;
      if(e.target.matches('.ca-kind')&&!used(f))f.kind=e.target.value;
    };
    form.onclick=e=>{
      const button=e.target.closest('[data-act]');
      if(!button)return;
      const action=button.dataset.act;
      const i=Number(button.closest('[data-field]')?.dataset.field);
      if(action==='example'&&!name.value&&!fields.length){
        name.value='Практика';
        [['Организация','text',true],['Начало практики','date',true],['Окончание','date',false],['Отчёт','file',false]].forEach(([label,kind,required])=>fields.push({id:ctx.id(),label,kind,required}));
        redraw();name.focus();
      }
      if(action==='drop-field'&&!used(fields[i])){ fields.splice(i,1);redraw();$('[data-act=field]').focus(); }
      if(action==='field'&&validFields()){fields.push({id:ctx.id(),label:'',kind:'text',required:false});redraw(fields.length-1)}
      if(action==='field-edit'&&validFields())redraw(i);
      if(action==='done'&&validFields()){redraw();$(`[data-field="${i}"] button`).focus()}
    };
    form.onsubmit=e=>{
      e.preventDefault();
      if(!validFields())return;
      const title=normalize(name.value);
      if(!title)return fail('Укажите название типа.',name);
      if(ctx.state.types.some(t=>t.id!==initial?.id && key(t.name)===key(title)))return fail('Тип с таким названием уже существует. Проверьте также архив.',name);
      // Archiving changes availability only, retaining the previously saved audience for restoration.
      const programCodes = scope.value==='selected' ? checkedCodes() : scope.value==='off' ? savedCodes : [];
      if (scope.value==='selected' && !programCodes.length) {
        fail('Отметьте хотя бы одну специальность.', $('#ca-all'));
        programBox.querySelector('legend').scrollIntoView({block:'start'});
        programChecks[0]?.focus({preventScroll:true});
        return;
      }
      const type={...(initial || {id:ctx.id(),builtin:false}),name:title,active:scope.value!=='off',
        programCodes,fields:fields.map(f=>({...f,label:normalize(f.label)}))};
      const types=initial?ctx.state.types.map(t=>t.id===type.id?type:t):[...ctx.state.types,type];
      commit({types},initial?'Тип обновлён':'Тип материала создан',`[data-act=edit][data-index="${types.indexOf(type)}"]`);
    };
    if(!initial)name.focus();
  }

  function editBanner(index) {
    const initial = ctx.state.banners[index];
    let image = initial?.image || '';
    open(initial?'Изменить баннер':'Новый баннер',
      `<form>
        <label for="ca-name">Название баннера</label>
        <input id="ca-name" class="input" maxlength="60" placeholder="Например, Новый год" value="${esc(initial?.name || '')}" required>
        <div class="ca-line"><h3>Предпросмотр</h3><button type="button" class="ca-link" id="ca-pause" hidden>Пауза</button></div>
        <div id="ca-preview"><img alt="Обложка профиля" hidden><span>${icon('cloud-upload',28)}Выберите изображение</span></div>
        <input hidden type="file" id="ca-file" accept="image/jpeg,image/png,image/webp">
        <div class="ca-line">${btn('upload',image?'Заменить изображение':'Загрузить изображение','upload','ca-link')}</div>
        <small>JPG, PNG или WebP до 10 МБ. Лучше выбрать широкое изображение.</small>
        <label class="ca-label" for="ca-effect">Эффект</label>
        <select class="input" id="ca-effect">${options(motions,initial?.motion || 'none')}</select>
        <div class="ca-dates">
          <div><label for="ca-start">Начало показа</label><input class="input" id="ca-start" type="date" min="0001-01-01" max="9999-12-31" value="${esc(initial?.from||'')}"></div>
          <div><label for="ca-end">Последний день</label><input class="input" id="ca-end" type="date" min="0001-01-01" max="9999-12-31" value="${esc(initial?.until||'')}"></div>
        </div>
        <small>Для показа без ограничения по времени оставьте обе даты пустыми.</small>
        <label class="ca-check ca-label"><input type="checkbox" id="ca-active" ${initial?.active===false?'':'checked'}>Показывать студентам</label>
        <p class="hint" id="ca-hint" aria-live="polite"></p>
        ${actions(initial?'Сохранить':'Добавить баннер')}</form>`);
    const form=$('form'), input=$('#ca-file'), effect=$('#ca-effect'), preview=$('#ca-preview');
    const from=$('#ca-start'), until=$('#ca-end'), active=$('#ca-active'), name=$('#ca-name');
    const picture=$('#ca-preview img'), upload=$('[data-act=upload]'), pause=$('#ca-pause');
    const dates=()=>({active:active.checked,from:from.value,until:until.value});
    const badDates=()=>from.value&&until.value&&until.value<from.value;
    const hint=()=>{
      $('#ca-hint').textContent = badDates()?'Проверьте порядок дат.':!active.checked?'Баннер будет сохранён, но останется скрытым.':
        ctx.activeBanner(dates())?'После сохранения студенты смогут выбрать этот баннер в профиле.':
        from.value>localDate()?'Баннер появится в профилях с '+ctx.date(from.value)+'.':'Период закончился. Выберите другие даты, чтобы показать баннер.';
    };
    const redraw=()=>{
      const animated=image && effect.value!=='none';
      preview.dataset.motion=image?effect.value:'none';
      preview.classList.remove('ca-paused');
      pause.hidden=!animated;
      pause.textContent='Пауза';
      picture.hidden=!image;
      $('#ca-preview span').hidden=!!image;
      if(image && picture.getAttribute('src')!==image)picture.src=image;
      hint();
    };
    pause.onclick=()=>{pause.textContent=preview.classList.toggle('ca-paused')?'Продолжить':'Пауза'};
    upload.onclick=()=>{input.value='';input.click()};
    input.onchange=async()=>{
      const file=input.files[0];
      if(!file)return;
      $('.ca-error').hidden=true;
      upload.removeAttribute('aria-invalid');
      const submit=form.querySelector('[type=submit]');
      upload.disabled=submit.disabled=true;
      try {
        const next=await ctx.image(file,3000);
        if(!alive || !form.isConnected)return;
        image=next;
        upload.innerHTML=icon('upload')+'Заменить изображение';
        redraw();
      } catch(err) {
        if(alive && form.isConnected)fail(err.message,upload);
      } finally { upload.disabled=submit.disabled=false; }
    };
    effect.onchange=redraw;
    from.onchange=until.onchange=active.onchange=hint;
    redraw();
    form.onsubmit=e=>{
      e.preventDefault();
      if(upload.disabled)return;
      const title=normalize(name.value);
      if(!title)return fail('Укажите название баннера.',name);
      if([...ctx.state.banners.filter(b=>b.id!==initial?.id).map(b=>b.name),...Object.values(names)].some(n=>key(n)===key(title)))return fail('Уже есть баннер с таким названием.',name);
      if(!image)return fail('Сначала загрузите изображение.',upload);
      if(badDates())return fail('Последний день показа не может быть раньше первого.',until);
      const banner = {...(initial || {id:ctx.id()}),name:title,image,motion:effect.value,...dates()};
      const list=initial?ctx.state.banners.map(b=>b.id===banner.id?banner:b):[banner,...ctx.state.banners];
      commit({banners:list},initial?'Баннер обновлён':'Баннер добавлен',`[data-act=edit][data-index="${list.indexOf(banner)}"]`);
    };
    name.focus();
  }

  async function changeAvailability(index, remove) {
    const target=banners?'banners':'types';
    const record=ctx.state[target][index];
    if(!record||record.builtin)return;
    const enabled=!record.active;
    if(remove || !enabled){
      const prompt=remove?'Удалить баннер?':banners?'Скрыть баннер?':'Убрать тип в архив?';
      const message=banners?
        'В профилях с баннером «'+record.name+'» появится панорама Алматы.' :
        'Студенты не смогут добавлять новые материалы типа «'+record.name+'». Все прежние записи сохранятся.';
      if(!await ctx.confirm(prompt,message,remove?'Удалить':banners?'Скрыть':'В архив'))return;
    }
    const list=ctx.state[target];
    const next=remove?list.filter(r=>r.id!==record.id):list.map(r=>r.id===record.id?{...r,active:enabled}:r);
    const message=remove?'Баннер удалён':banners?(enabled?'Баннер включён':'Баннер скрыт'):(enabled?'Тип восстановлен':'Тип в архиве');
    await commit({[target]:next},message,remove?'[data-act=add]':`[data-act=toggle][data-index="${index}"]`);
  }
  app.onclick = e=>{
    const button=e.target.closest('button[data-act]');
    if(!button || busy || !alive)return;
    const action=button.dataset.act;
    if(action==='close'){dialog.close();return}
    if(['menu','overview','help'].includes(action)){menu(action);return}
    if(action==='password'||action==='logout'){
      dialog.close();
      return action==='password'?ctx.changePassword():ctx.logout();
    }
    const routes={types:'/admin/types',banners:'/admin/banners',students:'/admin/students',groups:'/admin/groups',settings:'/admin/settings'};
    if(routes[action]){
      if(dialog.open)dialog.close();
      if (action !== section || (action === 'students' && ctx.groupFilter)) ctx.go(routes[action]);
      return;
    }
    const index=action==='add'?-1:Number(button.dataset.index);
    if(action==='add'||action==='edit'){
      if(banners)editBanner(index);
      else editType(index);
    }
    if(action==='toggle'||action==='remove')changeAvailability(index,action==='remove');
  };
  paint();
  return ()=>{
    alive=false;
    if(dialog.open)dialog.close();
    app.onclick=null;
  };
}

function localDate() {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Almaty'}).format(new Date());
}
