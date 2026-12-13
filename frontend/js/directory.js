const normalize = value => String(value ?? '').trim().replace(/\s+/g, ' ');
const lower = value => normalize(value).toLocaleLowerCase('ru');
const groupLabel = group => group.name + ' · ' + group.programCode;

export function mountDirectory(root, ctx, section, ui) {
  const isGroups = section === 'groups';
  const { escape: esc, icon } = ctx;
  const { students, groups } = ctx.state;
  const programmes = new Map(ctx.programs.map(p => [p.code, p]));
  const byGroup = new Map(groups.map(g => [g.id, g]));
  const counts = new Map();
  for (const student of students) counts.set(student.groupId, (counts.get(student.groupId) || 0) + 1);
  const studentsTab = '<button type="button" id="dir-students" aria-pressed="' + !isGroups + '">Студенты<span>' + students.length + '</span></button>';
  const groupsTab = '<button type="button" id="dir-groups" aria-pressed="' + isGroups + '">Группы<span>' + groups.length + '</span></button>';
  const $ = selector => root.querySelector(selector);
  root.innerHTML = '<div class="directory"><div class="title"><h1>Студенты и группы</h1>' +
    '<button type="button" class="btn" id="dir-add">' + icon('plus') + (isGroups ? 'Новая группа' : 'Новый студент') + '</button></div>' +
    '<div class="dir-tabs" role="group" aria-label="Студенты и группы">' + studentsTab + groupsTab + '</div>' +
    '<div class="panel dir-panel"><div class="dir-filters"></div><div id="dir-results"></div></div></div>';
  $('#dir-students').onclick = () => ctx.go('/admin/students');
  $('#dir-groups').onclick = () => ctx.go('/admin/groups');

  const shell = root.closest('.cc-admin');
  const initialGroup = !isGroups && byGroup.has(ctx.groupFilter) ? ctx.groupFilter : '';
  const course = n => n ? '<span>' + Number(n) + ' курс</span>' : '—';
  const sorted = list => [...list].sort((a,b) => a.name.localeCompare(b.name,'ru',{numeric:true}));
  const program = code => programmes.get(code)?.name || '—';
  const programOptions = () => ctx.programs.map(p =>
    `<option data-user value="${esc(p.code)}">${esc(p.code)} · ${esc(p.name)}</option>`).join('');
  const courseOptions = () => [1,2,3,4].map(n => `<option value="${n}">${n} курс</option>`).join('');
  const groupOptions = (list, code) => sorted(list).filter(g => !code || g.programCode === code).map(g =>
    `<option data-user value="${esc(g.id)}">${esc(groupLabel(g))}</option>`).join('');
  const optionsForFilter = isGroups ?
    `<select aria-label="Курс" id="dir-course-filter" class="input"><option value="">Все курсы</option>${courseOptions()}</select>` :
    `<select aria-label="Группа" id="dir-group" class="input"></select>`;
  const hint = isGroups ? 'Найти группу' : 'Найти по имени или логину';
  $('.dir-filters').innerHTML = `<div class="dir-find">${icon('search')}
    <input type="search" class="input" placeholder="${hint}" aria-label="${hint}" id="dir-search" autocomplete="off"></div>
    <select aria-label="Специальность" id="dir-program" class="input"><option value="">Все специальности</option>${programOptions()}</select>
    ${optionsForFilter}`;
  $('.dir-filters').insertAdjacentHTML('afterend', `<div class="dir-summary">
    <small role="status"><span>Найдено</span> · <b id="dir-count"></b></small>
    <button class="ca-link" type="button" id="dir-clear" hidden>Сбросить фильтры</button></div>`);
  const search = $('#dir-search'), programFilter = $('#dir-program');
  const filter = $(isGroups ? '#dir-course-filter' : '#dir-group');
  const pageSize = 20;
  let page = 0;
  const fillGroups = selection => {
    filter.innerHTML = '<option value="">Все группы</option>' + groupOptions(groups,programFilter.value);
    filter.value = byGroup.has(selection) && (!programFilter.value || byGroup.get(selection).programCode === programFilter.value)
      ? selection : '';
  };
  if (!isGroups) fillGroups(initialGroup);
  function studentRow(student) {
    const g = byGroup.get(student.groupId);
    return `<li class="dir-row"><button type="button" class="dir-record" data-student="${esc(student.id)}">
      <span class="dir-name" data-user><b id="dir-person-${esc(student.id)}">${esc(student.name)}</b><small>${esc(student.login)}</small></span>
      <span class="dir-meta"><b data-user>${esc(g?.name || '—')}</b><small>${course(g?.course)}</small></span>
      <span class="dir-major" data-user>${esc(program(g?.programCode))}<small>${esc(g?.programCode || '')}</small></span>
      <span class="dir-edit">${icon('pencil',17)}<span>Изменить</span></span></button>
      <button type="button" class="ca-icon" data-view="${esc(student.id)}" aria-label="Портфолио для посетителей" aria-describedby="dir-person-${esc(student.id)}" title="Портфолио для посетителей">${icon('eye',19)}</button></li>`;
  }
  function groupRow(group) {
    return `<li class="dir-row"><button type="button" class="dir-record" data-members="${esc(group.id)}">
      <span class="dir-name"><b data-user id="dir-class-${esc(group.id)}">${esc(group.name)}</b><small>${course(group.course)}</small></span>
      <span class="dir-major" data-user>${esc(program(group.programCode))}<small>${esc(group.programCode)}</small></span>
      <span class="dir-members"><span>Студенты</span> <b>${counts.get(group.id) || 0}</b>${icon('chevron-right',16)}</span></button>
      <button class="ca-icon" type="button" data-group="${esc(group.id)}" aria-label="Изменить группу" aria-describedby="dir-class-${esc(group.id)}" title="Изменить группу">${icon('pencil',17)}</button></li>`;
  }
  function refresh(reset = true) {
    if (reset) page = 0;
    const code = programFilter.value, query = lower(search.value);
    const entries = sorted((isGroups ? groups : students).filter(record => {
      const g = isGroups ? record : byGroup.get(record.groupId);
      if (code && code !== g?.programCode) return false;
      if (filter.value && filter.value !== (isGroups ? String(g?.course) : record.groupId)) return false;
      const text = [record.name,record.login,g?.name,g?.programCode,program(g?.programCode)].join(' ');
      return !query || lower(text).includes(query);
    }));
    $('#dir-count').textContent = entries.length;
    $('#dir-clear').hidden = !query && !code && !filter.value;
    const output = $('#dir-results');
    if (!entries.length) {
      const offerGroup = isGroups || !groups.some(g => !code || g.programCode === code);
      const label = offerGroup ? 'Создать группу' : 'Новый студент';
      output.innerHTML = `<div class="dir-empty"><h2>${isGroups ? 'Группы не найдены' : 'Студенты не найдены'}</h2>
        <p>${offerGroup ? 'Создайте группу, чтобы назначить её студентам.' : 'Измените условия поиска или добавьте студента.'}</p>
        <button type="button" class="ca-link" id="dir-empty-add">${icon('plus',16)}${label}</button></div>`;
      $('#dir-empty-add').onclick = () => offerGroup ? openGroup() : openStudent();
      return;
    }
    const pages = Math.ceil(entries.length / pageSize);
    const list = entries.slice(page * pageSize,(page + 1) * pageSize);
    const header = isGroups ? '<span>Группа</span><span>Специальность</span><span>Состав</span>' :
      '<span>Имя и логин</span><span>Группа</span><span>Специальность</span>';
    output.innerHTML = `<div class="dir-grid${isGroups ? ' dir-classes' : ''}">
      <div class="dir-head" aria-hidden="true">${header}</div>
      <ul>${list.map(isGroups ? groupRow : studentRow).join('')}</ul></div>` +
      (pages > 1 ? `<div class="dir-pages"><button id="dir-prev" class="ca-icon" aria-label="Предыдущая страница" ${page === 0 ? 'disabled' : ''}>${icon('arrow-left')}</button>
      <span>${page + 1} / ${pages}</span>
      <button id="dir-next" class="ca-icon" aria-label="Следующая страница" ${page + 1 === pages ? 'disabled' : ''}>${icon('arrow-right')}</button></div>` : '');
    const changePage = delta => {
      page += delta;
      refresh(false);
      $('#dir-results .dir-record')?.focus();
    };
    if (pages > 1) {
      $('#dir-prev').onclick = () => changePage(-1);
      $('#dir-next').onclick = () => changePage(1);
    }
    for (const button of output.querySelectorAll('[data-student]')) {
      button.onclick = () => openStudent(students.find(s => s.id === button.dataset.student));
    }
    for (const button of output.querySelectorAll('[data-view]')) button.onclick = () => ctx.go('/admin/view/' + button.dataset.view);
    for (const button of output.querySelectorAll('[data-group]')) button.onclick = () => openGroup(byGroup.get(button.dataset.group));
    for (const button of output.querySelectorAll('[data-members]')) button.onclick = () => ctx.go('/admin/students/' + button.dataset.members);
  }
  programFilter.onchange = () => {
    if (!isGroups) fillGroups(filter.value);
    refresh();
  };
  search.oninput = filter.onchange = () => refresh();
  $('#dir-clear').onclick = () => {
    search.value = programFilter.value = filter.value = '';
    if (!isGroups) fillGroups('');
    search.focus();
    refresh();
    if (initialGroup) ctx.go('/admin/students');
  };
  $('#dir-add').onclick = () => isGroups ? openGroup() : openStudent();
  refresh();

  function field(name, title, attributes, value = '') {
    return `<div class="field"><label for="dir-${name}">${title}</label>
      <input class="input" id="dir-${name}" name="${name}" value="${esc(value)}" ${attributes}></div>`;
  }
  function drop(name, title, options, prompt) {
    return `<div class="field"><label for="dir-${name}">${title}</label>
      <select class="input" name="${name}" id="dir-${name}" required>
      <option value="" disabled selected>${prompt}</option>${options}</select></div>`;
  }

  // Only hand a result to the still-mounted directory. Repainting replaces the drawer.
  async function save(dialog, operation, after) {
    if (dialog.inert || !dialog.open) return;
    const lock = e => e.preventDefault();
    dialog.addEventListener('cancel', lock);
    dialog.inert = true;
    dialog.setAttribute('aria-busy', 'true');
    let result;
    try {
      result = await operation();
    } catch (error) {
      if (shell.isConnected && dialog.open) {
        dialog.inert = false;
        ui.fail(error.message || 'Не удалось сохранить данные. Повторите попытку.');
      }
      return;
    } finally {
      dialog.inert = false;
      dialog.removeAttribute('aria-busy');
      dialog.removeEventListener('cancel', lock);
    }
    if (!shell.isConnected || !dialog.open) return;
    ui.repaint();
    after(result);
  }

  function credentials({student,code}, reset = false) {
    const dialog = ui.open(reset ? 'Новый код для входа' : 'Аккаунт создан', `<div class="dir-credentials">
      <p class="dir-identity" data-user>${esc(student.name)}</p>
      <p>Код виден только сейчас и действует 7 дней. Передайте его студенту для вкладки «Первый вход».</p>
      ${field('login','Логин','readonly autocomplete="off"',student.login)}
      ${field('code','Код для входа','readonly autocomplete="off"',code)}
      <div class="dir-copy-note" role="status" hidden></div>
      <textarea id="dir-copy-text" class="input" rows="2" aria-label="Данные для входа" readonly hidden></textarea>
      <div class="save"><button class="btn outline" id="dir-done" type="button">Готово</button>
        <button class="btn" id="dir-copy" type="button">Скопировать данные</button></div></div>`);
    const copy = dialog.querySelector('#dir-copy');
    const area = dialog.querySelector('#dir-copy-text');
    copy.onclick = async () => {
      const note = dialog.querySelector('.dir-copy-note');
      const message = [student.login,code].join('\n');
      try {
        await navigator.clipboard.writeText(message);
        area.hidden = true;
        note.textContent = 'Данные скопированы';
      } catch {
        area.value = message;
        area.hidden = false;
        area.select();
        note.textContent = 'Скопируйте выделенные данные вручную.';
      }
      note.hidden = false;
    };
    dialog.querySelector('#dir-done').onclick = () => dialog.close();
    copy.focus();
  }

  function openGroup(group, continuation) {
    const current = group?.programCode || continuation?.program || programFilter.value;
    const total = counts.get(group?.id) || 0;
    const info = total ? `<p class="dir-note">Изменение специальности или курса затронет всех студентов группы.</p>` : '';
    const dialog = ui.open(group ? 'Изменить группу' : 'Новая группа',
      `<form id="dir-editor" novalidate>
        ${field('name','Название группы','required maxlength="32" autocomplete="off" placeholder="Например, ПО-31"',group?.name)}
        ${drop('programCode','Специальность',programOptions(),'Выберите специальность')}
        <div class="dir-option-preview" id="dir-program-preview" role="status" hidden></div>
        ${drop('course','Курс',courseOptions(),'Выберите курс')}
        ${info}
        ${ui.actions(group ? 'Сохранить изменения' : 'Создать группу')}
      </form>`);
    const form = dialog.querySelector('form');
    const {name,programCode,course:level} = form.elements;
    programCode.value = current;
    level.value = group ? String(group.course) : isGroups ? filter.value : '';
    // The native select truncates long labels on narrow screens. Show the full title when needed.
    const preview = dialog.querySelector('#dir-program-preview');
    preview.setAttribute('data-user','');
    const showProgram = () => {
      const font = getComputedStyle(programCode);
      const measure = document.createElement('canvas').getContext('2d');
      measure.font = font.font;
      const availableWidth = programCode.clientWidth - parseFloat(font.paddingLeft) - parseFloat(font.paddingRight) - 20;
      preview.hidden = !programCode.value || measure.measureText(programCode.selectedOptions[0].textContent).width <= availableWidth;
      preview.textContent = program(programCode.value);
    };
    showProgram();
    const watcher = new ResizeObserver(showProgram);
    watcher.observe(programCode);
    dialog.addEventListener('close', () => watcher.disconnect(), {once:true});
    programCode.onchange = showProgram;
    if (continuation) {
      const resume = event => {
        event.preventDefault();
        event.stopPropagation();
        if (dialog.inert) return;
        watcher.disconnect();
        continuation.cancel();
      };
      for (const button of dialog.querySelectorAll('[data-act="close"]')) button.onclick = resume;
      dialog.oncancel = resume;
    }
    form.onsubmit = async event => {
      event.preventDefault();
      const title = normalize(name.value);
      if (!title) return ui.fail('Введите название группы.',name);
      if (!programCode.value) return ui.fail('Выберите специальность.',programCode);
      if (!level.value) return ui.fail('Выберите курс.',level);
      const duplicate = ctx.state.groups.some(g => g.id !== group?.id && lower(g.name) === lower(title));
      if (duplicate) return ui.fail('Группа с таким названием уже есть.',name);
      const fields = {name:title,programCode:programCode.value,course:Number(level.value)};
      if (group) fields.id = group.id;
      if (total && (group.programCode !== fields.programCode || group.course !== fields.course)) {
        const ok = await ctx.confirm('Изменить данные группы?',
          'Новые специальность и курс появятся в профилях всех студентов этой группы.', 'Сохранить изменения');
        if (!ok || !dialog.open) return;
      }
      await save(dialog, () => ctx.saveGroup(fields), saved => {
        if (continuation) continuation.done(saved);
        else if (!isGroups) {
          ctx.toast('Группа создана');
          ctx.go('/admin/students/' + saved.id);
        }
        else {
          ctx.toast(group ? 'Группа обновлена' : 'Группа создана');
          shell.querySelector('#dir-add')?.focus({preventScroll:true});
        }
      });
    };
    name.focus();
  }

  function confirmDeletion(student, draft) {
    const dialog = ui.open('Удалить аккаунт студента?', `<form id="dir-delete-form" novalidate>
      <div id="dir-delete-person" data-user>
        <strong>${esc(student.name)}</strong>
        <bdi dir="ltr">${esc(student.login)}</bdi>
      </div>
      <div id="dir-delete-warning">
        <p>${icon('circle-alert',19)}<strong>Портфолио и все файлы студента будут удалены безвозвратно.</strong></p>
        <p>Ссылки на портфолио перестанут работать. Все сеансы студента завершатся.</p>
      </div>
      <div class="field">
        <label for="dir-delete-login">Для подтверждения введите логин студента</label>
        <input id="dir-delete-login" class="input" dir="ltr" name="confirmation" required
          autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"
          aria-describedby="dir-delete-person dir-delete-warning dir-delete-mismatch">
        <small id="dir-delete-mismatch" aria-live="polite" hidden>Логин не совпадает. Проверьте регистр и пробелы.</small>
      </div>
      <div class="save">
        <button type="button" class="btn outline" id="dir-delete-cancel">Отмена</button>
        <button type="submit" class="btn" disabled id="dir-delete-confirm">Удалить навсегда</button>
      </div>
    </form>`);
    const form = dialog.querySelector('#dir-delete-form');
    const input = form.elements.confirmation;
    const confirm = form.querySelector('#dir-delete-confirm');
    const mismatch = form.querySelector('#dir-delete-mismatch');
    const cancel = event => {
      event.preventDefault();
      event.stopPropagation();
      if (dialog.inert) return;
      openStudent(student, draft);
      dialog.querySelector('#dir-delete').focus();
    };
    dialog.oncancel = cancel;
    dialog.querySelector('[data-act="close"]').onclick = cancel;
    form.querySelector('#dir-delete-cancel').onclick = cancel;
    const validate = (complete = false) => {
      const exact = input.value === student.login;
      const wrong = !exact && (complete || !student.login.startsWith(input.value));
      confirm.disabled = !exact;
      mismatch.hidden = !wrong;
      input.setAttribute('aria-invalid', String(wrong));
      return exact;
    };
    input.oninput = () => validate();
    input.onblur = () => validate(input.value.length > 0);
    form.onsubmit = async event => {
      event.preventDefault();
      if (dialog.inert || !dialog.open || !validate(true)) return;
      const confirmation = input.value;
      confirm.disabled = true;
      await save(dialog, () => ctx.deleteStudent(student.id, confirmation), () => {
        ctx.toast('Аккаунт студента удалён');
        shell.querySelector('#dir-search')?.focus({preventScroll:true});
      });
      // A rejected request leaves this form open. Require a fresh confirmation.
      if (form.isConnected && dialog.open) {
        input.value = '';
        validate();
        input.focus({preventScroll:true});
      }
    };
    input.focus({preventScroll:true});
  }

  function openStudent(student, draft) {
    const available = ctx.state.groups;
    const initial = draft?.groupId ?? student?.groupId ?? filter.value;
    const assigned = available.find(g => g.id === initial);
    const initialCode = draft?.program ?? assigned?.programCode ?? programFilter.value;
    const loginHelp = 'От 3 до 40 знаков. Латинские буквы, цифры, точка, дефис и нижнее подчёркивание. Первый знак — буква или цифра.';
    const dialog = ui.open(student ? 'Изменить данные студента' : 'Новый студент',
      `<form id="dir-editor" novalidate>
        ${field('name','ФИО','required autocomplete="off" maxlength="100"',draft?.name ?? student?.name)}
        ${field('login','Логин','required autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" aria-describedby="dir-login-info"',draft?.login ?? student?.login)}
        <small class="dir-guidance" id="dir-login-info">${loginHelp}</small>
        <div class="field"><label for="dir-program-choice">Отбор групп по специальности</label>
          <select id="dir-program-choice" class="input"><option value="">Все специальности</option>${programOptions()}</select></div>
        <div class="field"><label for="dir-groupId">Группа</label><select class="input" id="dir-groupId" name="groupId" required></select></div>
        <button type="button" class="ca-link" id="dir-new-group">${icon('plus',16)}Создать группу</button>
        <div id="dir-assigned" aria-live="polite"></div>
        ${!student ? '<p class="dir-note">После создания аккаунта вы увидите логин и код для входа.</p>' : ''}
        ${student ? `<div class="dir-account-actions">
          <button type="button" id="dir-reset" class="ca-link">Сбросить код</button>
          <button type="button" id="dir-delete">${icon('circle-alert',17)}Удалить аккаунт</button>
        </div>` : ''}
        ${ui.actions(student ? 'Сохранить изменения' : 'Создать аккаунт')}
      </form>`);
    const form = dialog.querySelector('form');
    const {name,login,groupId} = form.elements;
    const chooser = dialog.querySelector('#dir-program-choice');
    chooser.value = initialCode;
    const showAssignment = () => {
      const g = available.find(entry => entry.id === groupId.value);
      const summary = dialog.querySelector('#dir-assigned');
      summary.innerHTML = g ? `<div class="dir-assigned">
        <small>Специальность</small><b data-user>${esc(program(g.programCode))}</b>
        <div><span data-user>${esc(g.programCode)}</span> · ${course(g.course)}</div></div>` : '';
    };
    const refreshChoices = desired => {
      const choices = groupOptions(available, chooser.value);
      const placeholder = choices ? 'Выберите группу' : 'Нет подходящих групп';
      groupId.innerHTML = `<option disabled selected value="">${placeholder}</option>` + choices;
      groupId.disabled = !choices;
      if (desired && [...groupId.options].some(o => o.value === desired)) groupId.value = desired;
      showAssignment();
    };
    refreshChoices(initial);
    chooser.onchange = () => refreshChoices(groupId.value);
    groupId.onchange = showAssignment;
    dialog.querySelector('#dir-new-group').onclick = () => {
      const state = {name:name.value,login:login.value};
      const previous = { ...state, groupId:groupId.value, program:chooser.value };
      openGroup(null, {
        program:chooser.value,
        done:group => openStudent(student, {...state,groupId:group.id}),
        cancel:() => openStudent(student, previous)
      });
    };
    const remove = dialog.querySelector('#dir-delete');
    if (remove) remove.onclick = () => confirmDeletion(student, {
      name:name.value, login:login.value, groupId:groupId.value, program:chooser.value
    });
    const reset = dialog.querySelector('#dir-reset');
    if (reset) reset.onclick = async () => {
      if (normalize(name.value) !== student.name || lower(login.value) !== lower(student.login) || groupId.value !== student.groupId) {
        return ui.fail('Сначала сохраните изменения в аккаунте.',reset);
      }
      const accepted = await ctx.confirm('Сбросить код для входа?', 'Текущий пароль или код перестанет действовать. Студент войдёт по новому коду и задаст пароль в профиле.', 'Сбросить код');
      if (accepted && dialog.open) await save(dialog, () => ctx.resetCode(student.id), result => credentials(result,true));
    };
    form.onsubmit = async event => {
      event.preventDefault();
      const fullName = normalize(name.value);
      if (fullName.length < 2) return ui.fail('Введите ФИО. Минимум два знака.', name);
      const handle = lower(login.value);
      if (!/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(handle)) return ui.fail('Проверьте длину и символы логина.',login);
      if (ctx.state.students.some(s => s.id !== student?.id && lower(s.login) === handle)) return ui.fail('Этот логин уже занят.', login);
      if (!groupId.value) return ui.fail('Выберите группу или создайте новую.',groupId.disabled ? dialog.querySelector('#dir-new-group') : groupId);
      const fields = { name:fullName,login:handle,groupId:groupId.value };
      if (student) fields.id = student.id;
      await save(dialog, () => ctx.saveStudent(fields), result => {
        if (result.code) credentials(result);
        else {
          ctx.toast('Данные студента обновлены');
          shell.querySelector('#dir-add')?.focus({preventScroll:true});
        }
      });
    };
    name.focus();
  }
}
