import {availableTo} from './programs.js';
// All user data goes through ctx.escape or a text node. File reads stay inside the adapter.
const TYPE_SPEC = new Map([
  ['project', { icon: 'folder-open', heading: 'Новый проект', title: 'Название проекта',
    note: 'Что вы сделали', date: 'Дата проекта', by: ['role', 'Моя роль'], files: 'Файлы проекта', save: 'Сохранить проект' }],
  ['certificate', { icon: 'award', heading: 'Новый сертификат', title: 'Название сертификата',
    note: 'Чему вы научились', date: 'Дата выдачи', by: ['issuer', 'Кто выдал'], files: 'Сертификат', save: 'Сохранить сертификат' }],
  ['achievement', { icon: 'trophy', heading: 'Новое достижение', title: 'Мероприятие или достижение',
    note: 'Описание достижения', date: 'Дата достижения', by: ['result', 'Результат'], files: 'Подтверждающие документы', save: 'Сохранить достижение' }]
]);
const OTHER = { icon: 'file-text', heading: 'Новый материал', title: 'Название',
  note: 'Описание', date: 'Дата', files: 'Вложения', save: 'Сохранить материал' };
const FILE_TYPES = 'application/pdf,image/jpeg,image/png,image/webp';
const FILE_TIP = 'PDF, JPG, PNG или WebP до 10 МБ';
const MONTHS = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');
const getSpec = id => TYPE_SPEC.get(id) || OTHER;
function localToday() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function shortDate(iso) {
  if (!iso) return '';
  const [year, month, day] = iso.split('-');
  return [day, MONTHS[Number(month) - 1], year].join(' ');
}
function fileCount(count) {
  const n = count % 10;
  const suffix = count % 100 >= 11 && count % 100 <= 14 ? 'ов' : n === 1 ? '' : n >= 2 && n <= 4 ? 'а' : 'ов';
  return count + ' файл' + suffix;
}
function fileInfo(file) {
  const parts = [file.name.split('.').pop().toUpperCase()];
  if (file.size > 0) {
    if (file.size >= 1048576) {
      parts.push((file.size / 1048576).toLocaleString('ru', { maximumFractionDigits: 1 }) + ' МБ');
    } else {
      parts.push(Math.ceil(file.size / 1024) + ' КБ');
    }
  }
  return parts.join(' · ');
}

export function renderForm(root, ctx, item = null) {
  const { icon, escape: esc } = ctx;
  const $ = selector => root.querySelector(selector);
  const editing = Boolean(item);
  const drafts = new Map();
  const types = ctx.state.types.filter(type => availableTo(type, ctx.person.programCode) || type.id === item?.type);
  if (editing && !types.some(t => t.id === item.type)) {
    types.push({ id: item.type, name: 'Другой материал', active: false, fields: [] });
  }
  if (!types.length) {
    root.innerHTML = '<div class="mf stage"><div class="wrap"><h1>Нет доступных типов материалов</h1><button class="btn">Моё портфолио</button></div></div>';
    $('button').onclick = () => ctx.go('/profile');
    return;
  }
  let type, data, spec, disposed = false, changed = false, busy = false;
  const back = () => editing ? '/material/' + item.id : '/profile';
  const customKey = index => 'mf-extra-' + index;

  function textField(key, label, value, { kind = 'text', required = false, max = 160, placeholder = '', extra = '' } = {}) {
    const id = key.startsWith('mf-') ? key : 'mf-' + key;
    const attrs = 'id="' + id + '" name="' + key + '" class="input"' +
      (required ? ' required' : '') + (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '');
    const safe = esc(String(value ?? ''));
    let control;
    if (kind === 'textarea') {
      control = '<textarea ' + attrs + ' rows="3" maxlength="' + max + '">' + safe + '</textarea>';
    } else {
      control = '<input ' + attrs + ' type="' + kind + '" value="' + safe + '" ' +
        (kind === 'date' ? 'min="0001-01-01" max="9999-12-31"' : 'maxlength="' + max + '"') + '>';
    }
    return '<div class="field"><div class="mf-label"><label for="' + id + '">' + (key.startsWith('mf-extra-')
      ? '<span data-user>' + esc(label) + '</span>' + (required ? ' <span>(обязательно)</span>' : '') : esc(label)) + '</label>' +
      extra + '</div>' + control + '</div>';
  }

  function fileSection(index, label, required = false) {
    return '<div class="mf-files" data-files="' + index + '" role="group" aria-label="' + esc(label) + '">' +
      '<div class="mf-label"><span' + (index >= 0 ? ' data-user' : '') + '>' + esc(label) + '</span>' +
      (required ? '<span>(обязательно)</span>' : '') + '</div>' +
      '<div class="mf-list"></div>' +
      '<input type="file" id="mf-files-' + index + '" hidden accept="' + FILE_TYPES + '"' + (index < 0 ? ' multiple' : '') + '>' +
      '<button type="button" class="mf-pick"></button></div>';
  }

  function fields() {
    const title = textField('title', spec.title, data.title, { required: true });
    const date = textField('date', spec.date, data.date, { kind: 'date', required: true });
    const pair = spec.by ? '<div class="pair">' + textField(...spec.by, data[spec.by[0]]) + date + '</div>' : date;
    const project = type.id === 'project';
    const more = project ? '<button type="button" aria-expanded="false" aria-controls="mf-extended" id="mf-expand">Подробнее ' + icon('chevron-down', 15) + '</button>' : '';
    let html = title + pair + textField('description', spec.note, data.description, { kind: 'textarea', max: 1800, extra: more });
    if (project) {
      html += '<div id="mf-extended" hidden>' +
        textField('subtitle', 'Вид проекта', data.subtitle, { placeholder: 'Например, веб-сервис' }) +
        textField('goal', 'Задача', data.goal, { max: 1000, kind: 'textarea' }) +
        textField('contribution', 'Мой вклад', data.contribution, {
          kind: 'textarea', max: 3000, placeholder: 'Если оставить поле пустым, здесь будет показано описание проекта.'
        }) +
        textField('result', 'Результат', data.result, { kind: 'textarea', max: 1800 }) + '</div>';
    }
    if (type.id === 'achievement') {
      const projects = ctx.state.items.filter(x => x.type === 'project');
      const options = projects.map(x => '<option data-user value="' + esc(x.id) + '"' +
        (x.id === data.relatedId ? ' selected' : '') + '>' + esc(x.title) + '</option>');
      html += '<div class="field"><label for="mf-relatedId">Связанный проект</label>' +
        '<select class="input" id="mf-relatedId" name="relatedId"><option value="">Без привязки к проекту</option>' +
        options.join('') + '</select></div>';
    }
    (type.fields || []).forEach((field, i) => {
      const value = data.extra[field.id];
      const label = field.label;
      if (field.kind === 'file') {
        html += fileSection(i, label, field.required);
      } else {
        html += textField(customKey(i), label, typeof value === 'string' ? value : '', {
          kind: field.kind === 'date' ? 'date' : 'text', required: field.required, max: 500
        });
      }
    });
    return html + fileSection(-1, spec.files);
  }

  function choices() {
    if (editing) {
      return '<div class="mf-current">' + icon(spec.icon) + '<span' + (type.builtin ? '' : ' data-user') + '>' +
        esc(type.name) + '</span>' + (type.active === false ? '<span>В архиве</span>' : '') + '</div>';
    }
    const builtin = types.filter(t => TYPE_SPEC.has(t.id));
    const custom = types.filter(t => !TYPE_SPEC.has(t.id));
    const buttons = builtin.map(t =>
      '<button type="button" data-type="' + esc(t.id) + '" aria-pressed="' + (type.id === t.id) + '">' +
      icon(getSpec(t.id).icon) + esc(t.name) + '</button>');
    const select = custom.length ? '<label class="mf-other"><span>Другие типы</span><select class="input" id="mf-more-types">' +
      '<option value="" disabled' + (builtin.includes(type) ? ' selected' : '') + '>Выберите тип материала</option>' +
      custom.map(t => '<option data-user value="' + esc(t.id) + '"' + (t.id === type.id ? ' selected' : '') +
        '>' + esc(t.name) + '</option>').join('') + '</select></label>' : '';
    return '<div class="types" role="group" aria-label="Тип материала">' + buttons.join('') + '</div>' + select;
  }

  function mount(selected, focusType = false) {
    type = selected;
    spec = getSpec(type.id);
    if (!drafts.has(type.id)) {
      drafts.set(type.id, {
        date: localToday(), public: false, ...item, type: type.id,
        files: [...(item?.files || [])], extra: { ...item?.extra }
      });
    }
    data = drafts.get(type.id);
    root.innerHTML = '<main class="mf stage"><div class="wrap">' +
      '<button class="return" id="mf-back">' + icon('arrow-left', 17) + 'Моё портфолио</button>' +
      '<h1>' + (editing ? 'Редактировать материал' : spec.heading) + '</h1>' +
      '<form class="create" novalidate><div class="panel">' + choices() + fields() +
      '<label class="private" for="mf-visibility">' +
      '<span id="mf-privacy-icon"></span><span class="dd"><b></b><small></small></span>' + icon('chevron-down', 17) +
      '<select id="mf-visibility" name="visibility" aria-label="Кто увидит материал">' +
      '<option value="private">Только я</option><option value="link">По ссылке</option></select></label>' +
      '<div class="mf-error" id="mf-validation" role="alert" hidden></div>' +
      '<div class="save"><button type="button" class="btn outline" id="mf-cancel">Отмена</button>' +
      '<button class="btn" type="submit">' + icon('check', 19) + (editing ? 'Сохранить изменения' : spec.save) + '</button>' +
      '</div></div><div class="example"><h3>Предпросмотр</h3><article>' +
      '<div class="planart"></div><div class="caption"><small></small><div class="ctitle"></div><p data-user></p><div class="inf"></div>' +
      '</div></article><input id="mf-cover" hidden type="file" accept="image/jpeg,image/png,image/webp">' +
      '<div class="mf-cover-actions"><button class="more" id="mf-replace" type="button">' + icon('upload', 17) +
      'Заменить обложку</button><button class="more" type="button" id="mf-reset" hidden>Убрать обложку</button></div>' +
      '</div></form></div></main>';
    $('#mf-visibility').value = data.public ? 'link' : 'private';
    bind();
    renderFiles();
    renderCover();
    refresh();
    if (focusType) {
      const selectedButton = $('.types [aria-pressed=true]') || $('#mf-more-types');
      selectedButton?.focus({ preventScroll: true });
    }
  }

  function sync() {
    const form = $('form');
    for (const el of form.elements) {
      if (!el.name) continue;
      if (el.name === 'visibility') data.public = el.value === 'link';
      else if (el.name.startsWith('mf-extra-')) {
        const field = type.fields[Number(el.name.slice('mf-extra-'.length))];
        data.extra[field.id] = el.value;
      } else data[el.name] = el.value;
    }
  }

  function refresh() {
    const label = data.public ? 'По ссылке' : 'Только я';
    const sign = icon(data.public ? 'link-horizontal' : 'lock-keyhole', 16);
    const number = data.files.length + (type.fields || []).filter(field => field.kind === 'file' && data.extra[field.id]).length;
    $('.private b').textContent = label;
    $('#mf-privacy-icon').innerHTML = icon(data.public ? 'link-horizontal' : 'lock-keyhole', 19);
    $('.private small').textContent = data.public
      ? 'Материал и прикреплённые файлы будут видны в портфолио по ссылке.'
      : 'В портфолио по ссылке этот материал не появится.';
    $('.caption small').innerHTML = '<span' + (type.builtin ? '' : ' data-user') + '>' + esc(type.name) + '</span>' +
      (data.date ? ' · <span>' + esc(shortDate(data.date)) + '</span>' : '');
    $('.ctitle').toggleAttribute('data-user', Boolean(data.title?.trim()));
    $('.ctitle').textContent = data.title?.trim() || spec.title;
    $('.caption p').textContent = data.description?.trim() || '';
    $('.inf').innerHTML = '<span class="meta">' + sign + label + '</span><span class="meta">' +
      icon('paperclip', 16) + fileCount(number) + '</span>';
  }

  function renderCover() {
    const box = $('.planart');
    if (data.cover) {
      const img = document.createElement('img');
      img.src = data.cover;
      img.alt = '';
      box.replaceChildren(img);
    } else {
      box.innerHTML = ctx.art(data.art || type.id);
    }
    $('#mf-reset').hidden = !data.cover;
  }

  function renderFiles() {
    for (const group of root.querySelectorAll('[data-files]')) {
      const index = Number(group.dataset.files);
      const field = type.fields?.[index];
      const files = field ? [data.extra[field.id]].filter(Boolean) : data.files;
      const picker = group.querySelector('.mf-pick');
      const input = group.querySelector('input');
      const rows = files.map((file, i) => {
        const row = document.createElement('div');
        row.className = 'attach';
        row.innerHTML = icon('file-text', 23) + '<button type="button" class="dd" title="Скачать файл"><b data-user>' +
          esc(file.name) + '</b><small><span>' + esc(fileInfo(file)) + '</span> · <span>Файл загружен</span></small></button><div class="sp"></div>' +
          '<button type="button" class="mf-delete" aria-label="Удалить файл ' + esc(file.name) + '">' + icon('x') + '</button>';
        row.querySelector('.dd').onclick = () => ctx.download(file);
        row.querySelector('.mf-delete').onclick = () => {
          if (field) delete data.extra[field.id];
          else data.files.splice(i, 1);
          changed = true;
          clearError();
          renderFiles();
          refresh();
          picker.focus();
        };
        return row;
      });
      group.querySelector('.mf-list').replaceChildren(...rows);
      picker.classList.toggle('more', Boolean(files.length));
      picker.classList.toggle('mf-empty', !files.length);
      picker.innerHTML = files.length ? icon('paperclip', 16) + (field ? 'Заменить файл' : 'Прикрепить ещё файл') :
        icon('cloud-upload', 22) + '<span>Прикрепить файл<small>' + FILE_TIP + '</small></span>';
      picker.onclick = () => input.click();
      input.onchange = () => readFiles(input, picker, index);
    }
  }

  function clearError() {
    const area = $('.mf-error');
    area.hidden = true;
    area.textContent = '';
    if (area.parentElement !== $('.panel')) $('.panel').insertBefore(area, $('.save'));
    root.querySelectorAll('[aria-invalid]').forEach(el => {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
  }

  function showError(message, target) {
    const area = $('.mf-error');
    area.textContent = message;
    area.hidden = false;
    if (target) {
      const parent = target.closest('.field, .mf-files');
      if (parent) parent.append(area);
      target.setAttribute('aria-invalid', 'true');
      target.setAttribute('aria-describedby', area.id);
      target.focus();
      target.scrollIntoView({ block: 'center' });
    } else area.scrollIntoView({ block: 'center' });
  }

  function setBusy(active) {
    busy = active;
    $('form').setAttribute('aria-busy', String(active));
    for (const el of root.querySelectorAll('button,input,textarea,select')) el.disabled = active;
  }

  async function readFiles(input, picker, index) {
    if (busy || !input.files.length) return;
    const files = [...input.files];
    input.value = '';
    clearError();
    setBusy(true);
    const original = picker.innerHTML;
    picker.textContent = 'Обработка файла…';
    try {
      if (index === 'cover') {
        const cover = await ctx.image(files[0]);
        if (disposed) return;
        data.cover = cover;
        renderCover();
      } else if (index >= 0) {
        const value = await ctx.file(files[0]);
        if (disposed) return;
        data.extra[type.fields[index].id] = value;
      } else {
        const added = [];
        for (const file of files) {
          if ([...data.files, ...added].some(f => f.name === file.name && f.size === file.size)) {
            throw new Error('Этот файл уже прикреплён. Выберите другой файл.');
          }
          added.push(await ctx.file(file));
          if (disposed) return;
        }
        data.files.push(...added);
      }
      changed = true;
    } catch (err) {
      if (!disposed) {
        setBusy(false);
        showError(err.message || 'Не удалось прочитать файл. Попробуйте ещё раз.', picker);
      }
    } finally {
      if (!disposed) {
        picker.innerHTML = original;
        renderFiles();
        refresh();
        setBusy(false);
        if ($('.mf-error').hidden) picker.focus({ preventScroll: true });
      }
    }
  }

  function validate() {
    for (const el of $('form').elements) {
      if (!el.name) continue;
      if ((el.required && !el.value.trim()) || !el.validity.valid) {
        const label = el.labels?.[0];
        const title = label?.querySelector('[data-user]')?.textContent || label?.textContent || 'Название';
        showError((el.type === 'date' ? 'Укажите корректную дату в поле «' : 'Заполните поле «') +
          title + '».', el);
        return false;
      }
    }
    for (const [i, field] of (type.fields || []).entries()) {
      if (field.kind === 'file' && field.required && !data.extra[field.id]) {
        showError('Прикрепите файл для поля «' + field.label + '».', $('[data-files="' + i + '"] .mf-pick'));
        return false;
      }
    }
    return true;
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    clearError();
    sync();
    if (!validate()) return;
    const record = { ...data, id: item?.id || ctx.id() };
    for (const key of ['title', 'role', 'issuer', 'description', 'result', 'goal', 'subtitle', 'contribution']) {
      if (typeof record[key] === 'string') record[key] = record[key].trim();
    }
    const oldItems = ctx.state.items;
    if (editing && !oldItems.some(x => x.id === record.id)) {
      showError('Этот материал уже удалён. Вернитесь в портфолио.');
      return;
    }
    const changes = {
      items: editing ? oldItems.map(x => x.id === record.id ? record : x) : [record, ...oldItems]
    };
    if (!editing && record.type === 'project' && !oldItems.some(x => x.type === 'project')) {
      changes.featuredId = record.id;
    }
    setBusy(true);
    const submit = $('[type=submit]');
    const previous = submit.innerHTML;
    submit.textContent = 'Сохранение…';
    try {
      await ctx.update(changes);
      if (disposed) return;
      changed = false;
      ctx.go('/material/' + record.id);
      ctx.toast(editing ? 'Изменения сохранены' : 'Материал добавлен');
    } catch (e) {
      if (!disposed) showError(e.message || 'Не удалось сохранить материал. Попробуйте ещё раз.');
    } finally {
      if (!disposed && submit.isConnected) {
        submit.innerHTML = previous;
        setBusy(false);
      }
    }
  }

  async function leave(destination) {
    if (busy) return;
    if (changed && !(await ctx.confirm('Отменить изменения?', 'Введённые данные и новые файлы не сохранятся.', 'Отменить изменения'))) return;
    if (!disposed) { changed = false; ctx.go(destination); }
  }

  function bind() {
    $('#mf-back').onclick = () => leave('/profile');
    $('#mf-cancel').onclick = () => leave(back());
    const form = $('form');
    form.onsubmit = save;
    const update = e => {
      if (!e.target.name) return;
      changed = true;
      clearError();
      sync();
      refresh();
    };
    form.oninput = update;
    form.onchange = update;
    function select(id) {
      if (id === type.id || busy) return;
      sync();
      mount(types.find(t => t.id === id), true);
    }
    for (const button of root.querySelectorAll('.types button')) button.onclick = () => select(button.dataset.type);
    if ($('#mf-more-types')) $('#mf-more-types').onchange = e => select(e.target.value);
    if ($('#mf-expand')) $('#mf-expand').onclick = e => {
      const panel = $('#mf-extended');
      panel.hidden = !panel.hidden;
      e.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
    };
    const cover = $('#mf-cover');
    $('#mf-replace').onclick = () => cover.click();
    cover.onchange = () => readFiles(cover, $('#mf-replace'), 'cover');
    $('#mf-reset').onclick = () => {
      clearError();
      data.cover = null;
      changed = true;
      renderCover();
      $('#mf-replace').focus();
    };
  }

  mount(types.find(t => t.id === (item?.type || 'project')) || types[0]);
  const cleanup = () => { disposed = true; };
  cleanup.hasChanges = () => changed || busy;
  return cleanup;
}
