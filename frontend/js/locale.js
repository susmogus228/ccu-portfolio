import {PROGRAMS} from './programs.js';

// Program names are translated only in the college identity line, never in user text.
const programNames = new Map(PROGRAMS.map(program=>[program.ru.normalize('NFC'),program]));

// Russian source strings are keys. Keep each entry a complete UI message.
// Do not put profile content, user-defined names or editable values into this catalogue.
const messages = new Map();
function section(rows) {
  for (const row of rows.trim().split('\n')) {
    const [ru, kk, en] = row.trim().split('|');
    if (!ru || !kk || !en) throw new Error('Incomplete interface translation');
    messages.set(ru, {kk, en});
  }
}

// Site header, navigation, profile summary and public preview
section(`
Портфолио студента|Студент портфолиосы|Student portfolio
Портфолио студентов|Студенттер портфолиосы|Student portfolios
Портфолио|Портфолио|Portfolio
Версия для слабовидящих|Көруі нашар адамдарға|Low vision mode
Сайт колледжа|Колледж сайты|College website
Колледж Каспийского|Каспий университетінің|Caspian University
Университета|колледжі|College
Колледж Каспийского Университета|Каспий университетінің колледжі|Caspian University College
Моё портфолио|Менің портфолиом|My portfolio
Поделиться|Бөлісу|Share
Помощь|Көмек|Help
Уведомления|Хабарландырулар|Notifications
Уведомлений пока нет|Хабарландырулар әзірге жоқ|No notifications yet
Меню|Мәзір|Menu
Меню профиля|Профиль мәзірі|Profile menu
Открыть меню|Мәзірді ашу|Open menu
Личный кабинет|Жеке кабинет|My account
Мой профиль|Менің профилім|My profile
Профиль|Профиль|Profile
Настройки|Баптаулар|Settings
Выйти|Шығу|Sign out
Выйти из аккаунта|Аккаунттан шығу|Sign out
Выход|Шығу|Sign out
Сменить пользователя|Пайдаланушыны ауыстыру|Switch user
Сменить профиль|Профильді ауыстыру|Switch profile
Сменить аккаунт|Аккаунтты ауыстыру|Switch account
Как видят другие|Басқаларға қалай көрінеді|View as guest
Обо мне|Мен туралы|About me
Навыки|Дағдылар|Skills
Все материалы|Барлығы|All materials
Мои материалы|Менің материалдарым|My materials
Проекты|Жобалар|Projects
Сертификаты|Сертификаттар|Certificates
Достижения|Жетістіктер|Achievements
Другое|Басқа|Other
Добавить|Қосу|Add
Добавить материал|Материал қосу|Add material
Главный проект|Басты жоба|Featured project
Другие проекты|Басқа жобалар|Other projects
Ещё один проект|Тағы бір жоба|Another project
Открыть проект|Жобаны ашу|View project
Открыть материал|Материалды ашу|View material
Сделать главным|Басты жоба ету|Feature project
Сделать главным проектом|Басты жоба ету|Feature project
Убрать из главных|Басты жобалардан алып тастау|Unfeature project
По ссылке|Сілтемемен|By link
Только я|Тек мен|Only me
Открыто по ссылке|Сілтеме арқылы ашық|Anyone with the link
Доступ по ссылке|Сілтеме арқылы ашу|Link access
Доступ|Қолжетімділік|Access
Видимость|Кімге көрінеді|Visibility
Инструкция для студентов|Студенттерге нұсқаулық|Student guide
Поддержка|Қолдау|Support
Алматы, 2026|Алматы, 2026|Almaty, 2026
Предпросмотр по ссылке|Сілтеме арқылы көрініс|Link preview
Вернуться к правке|Өңдеуге оралу|Back to editing
Вернуться в профиль|Профильге оралу|Back to profile
Вернуться в портфолио|Портфолиоға оралу|Back to portfolio
Предпросмотр|Алдын ала қарау|Preview
Посмотреть|Қарау|View
Поиск|Іздеу|Search
Поделиться портфолио|Портфолиомен бөлісу|Share portfolio
Ссылка на портфолио|Портфолио сілтемесі|Portfolio link
Скопировать ссылку|Сілтемені көшіру|Copy link
Скопировать|Көшіру|Copy
Копировать|Көшіру|Copy
Ссылка скопирована|Сілтеме көшірілді|Link copied
Создать ссылку|Сілтеме жасау|Create link
Отозвать ссылку|Сілтемені қайтарып алу|Revoke link
Открыть ссылку|Сілтемені ашу|Open link
Печать|Басып шығару|Print
Сохранить PDF|PDF түрінде сақтау|Save PDF
Сохранить в PDF|PDF түрінде сақтау|Save as PDF
`);

// Login, onboarding and global dialog actions
section(`
Помощь со входом|Кіруге көмек|Sign-in help
Храните проекты, сертификаты и достижения. Выбирайте, какие работы показать по ссылке.|Жобаларыңызды, сертификаттарыңыз бен жетістіктеріңізді сақтаңыз. Сілтеме арқылы қандай жұмыстарды көрсететініңізді таңдаңыз.|Keep your projects, certificates and achievements together. Choose what to share by link.
Вход в кабинет|Жеке кабинетке кіру|Sign in to your account
Логин|Логин|Username
Введите логин|Логинді енгізіңіз|Enter your username
Пароль|Құпиясөз|Password
Введите пароль|Құпиясөзді енгізіңіз|Enter your password
Показать пароль|Құпиясөзді көрсету|Show password
Скрыть пароль|Құпиясөзді жасыру|Hide password
Войти|Кіру|Sign in
Вход|Кіру|Sign in
Не получается войти?|Кіре алмай тұрсыз ба?|Can't sign in?
Студент|Студент|Student
Студенты|Студенттер|Students
Продолжить|Жалғастыру|Continue
Редактировать|Өңдеу|Edit
Изменить|Өзгерту|Change
Открыть|Ашу|Open
Новый материал|Жаңа материал|New material
Отмена|Болдырмау|Cancel
Сохранить|Сақтау|Save
Сохранить изменения|Өзгерістерді сақтау|Save changes
Сохранение…|Сақталуда…|Saving…
Удалить|Жою|Delete
Удалить материал|Материалды жою|Delete material
Удалить материал?|Материал жойылсын ба?|Delete material?
Закрыть|Жабу|Close
Закрыть без сохранения|Сақтамай жабу|Close without saving
Назад|Артқа|Back
Скачать|Жүктеп алу|Download
Скачать файл|Файлды жүктеп алу|Download file
Загрузить|Жүктеу|Upload
Подтвердить|Растау|Confirm
Понятно|Түсінікті|Got it
Готово|Дайын|Done
Повторить|Қайталау|Try again
Загрузка…|Жүктелуде…|Loading…
`);

// Profile editor, image positioning, skills and validation
section(`
Изменить профиль|Профильді өзгерту|Edit profile
Редактировать профиль|Профильді өңдеу|Edit profile
Изменить фото профиля|Профиль суретін өзгерту|Change profile photo
Оформление|Безендіру|Appearance
Обо мне и навыки|Мен және дағдыларым|About me and skills
Обложка|Мұқаба|Cover
Компьютер|Компьютер|Desktop
Телефон|Телефон|Phone
Вид обложки|Мұқаба көрінісі|Cover preview
Сдвинуть обложку мышью, касанием или стрелками|Мұқабаны тінтуірмен, саусақпен немесе бағыттау пернелерімен жылжытыңыз|Move the cover by dragging, touching or using arrow keys
Выбор обложки|Мұқабаны таңдау|Choose a cover
Алматы|Алматы|Almaty
Горы|Таулар|Mountains
Космос|Ғарыш|Space
Моя|Өзімнің|Mine
Своя обложка|Өз мұқабам|Upload cover
Анимация панорамы|Панорама анимациясы|Animate panorama
Масштаб|Масштаб|Zoom
По центру|Ортаға|Center
Двигайте обложку пальцем, мышью или стрелками. Для каждого экрана свой кадр.|Мұқабаны саусақпен, тінтуірмен немесе бағыттау пернелерімен жылжытыңыз. Әр экранның көрінісін бөлек реттеңіз.|Drag the cover or use the arrow keys. Adjust the crop for each screen separately.
Сдвинуть фото мышью, касанием или стрелками|Суретті тінтуірмен, саусақпен немесе бағыттау пернелерімен жылжытыңыз|Move the photo by dragging, touching or using arrow keys
Фото профиля|Профиль суреті|Profile photo
Квадратное фото лучше впишется в круг.|Шаршы сурет шеңберге жақсырақ сыяды.|A square photo fits the circle best.
Выбрать фото|Сурет таңдау|Choose photo
Убрать|Алып тастау|Remove
Масштаб фото|Сурет масштабы|Photo zoom
Для фото и обложки подойдут JPG, PNG и WebP до 10 МБ.|Сурет пен мұқаба үшін 10 МБ-қа дейінгі JPG, PNG немесе WebP файлдарын таңдаңыз.|Use JPG, PNG or WebP files up to 10 MB for your photo and cover.
Что вы умеете и над чем сейчас работаете?|Қандай дағдыларыңыз бар? Қазір немен айналысып жүрсіз?|What are your skills and current projects?
Навык|Дағды|Skill
До 12 навыков. Нажмите Enter или «Добавить».|12 дағдыға дейін енгізіңіз. Enter немесе «Қосу» түймесін басыңыз.|Add up to 12 skills. Press Enter or select Add.
Описание и навыки увидят те, кому вы откроете портфолио.|Портфолиоңызды көруге рұқсаты бар адамдар сипаттама мен дағдыларыңызды көре алады.|Anyone with access to your portfolio can see your bio and skills.
Заменить файл|Файлды ауыстыру|Replace file
В системе включено уменьшение движения.|Жүйеде қозғалысты азайту қосулы.|Reduced motion is enabled on your device.
Вернуть аватар|Аватарды қайтару|Restore avatar
Передвиньте изображение в круге, чтобы выбрать кадр.|Кадрды таңдау үшін суретті шеңбер ішінде жылжытыңыз.|Move the image inside the circle to adjust the crop.
Вместо фото видны инициалы.|Суреттің орнына аты-жөніңіздің бас әріптері көрсетіледі.|Your initials appear instead of a photo.
Выберите изображение JPG, PNG или WebP.|JPG, PNG немесе WebP суретін таңдаңыз.|Choose a JPG, PNG or WebP image.
Размер файла превышает 10 МБ. Выберите изображение поменьше.|Файл 10 МБ-тан асады. Кішірек сурет таңдаңыз.|This file exceeds 10 MB. Choose a smaller image.
Не удалось открыть изображение. Проверьте файл.|Сурет ашылмады. Файлды тексеріңіз.|Could not open the image. Check the file.
Изображение слишком большое. Уменьшите разрешение до 36 мегапикселей и 12 000 пикселей по длинной стороне.|Сурет тым үлкен. Ажыратымдылықты 36 мегапиксельге, ұзын жағын 12 000 пиксельге дейін азайтыңыз.|Reduce the image to 36 megapixels or less and no more than 12,000 pixels on its longest side.
Не удалось обработать файл. Попробуйте другое изображение.|Файл өңделмеді. Басқа суретті таңдаңыз.|Could not process the file. Try another image.
Можно указать до 12 навыков. Удалите один из них, чтобы добавить новый.|12 дағдыға дейін көрсетуге болады. Жаңасын қосу үшін біреуін жойыңыз.|You can list up to 12 skills. Remove one to add another.
Этот навык уже есть в списке.|Бұл дағды тізімде бар.|This skill is already on the list.
Не удалось сохранить изменения. Проверьте, разрешено ли браузеру хранить данные, и повторите попытку.|Өзгерістер сақталмады. Браузерге деректерді сақтауға рұқсат беріп, қайталап көріңіз.|Changes could not be saved. Allow browser storage and try again.
Хранилище браузера недоступно. Можно посмотреть изменения до сохранения.|Браузер қоймасы қолжетімсіз. Өзгерістерді алдын ала көруге болады.|Browser storage is unavailable. You can still preview changes.
`);

// Content is rendered in Russian by the app. Only replace exact UI messages, never
// whole elements: event listeners, form values and any inline markup must survive.
const storageKey = 'ccu.ui.locale';
const supported = new Set(['ru', 'kk', 'en']);
const skip = 'svg,script,style,template,code,pre,[data-user],[translate="no"],[contenteditable]:not([contenteditable=false]),.lang,.student-about p,.skills';
const properties = ['title', 'placeholder','aria-label','aria-description','alt'];
const sources = new WeakMap();
const frames = new WeakSet();
const watched = new WeakMap();
let current = 'ru';
try {
  const value = localStorage.getItem(storageKey);
  if (supported.has(value)) current = value;
} catch { /* Private windows can deny storage. */ }

const counts = {
  ['студент']:['студент','student','students'],
  ['студента']:['студент','student','students'],
  ['студентов']:['студент','student','students'],
  ['группа']:['топ','group','groups'],
  ['группы']:['топ','group','groups'],
  ['групп']:['топ','group','groups'],
  ['специальность']:['мамандық','program','programs'],
  ['специальности']:['мамандық','program','programs'],
  ['специальностей']:['мамандық','program','programs'],
  ['документа']:['құжат','document','documents'],
  ['документ']:['құжат','document','documents'],
  ['документов']:['құжат','document','documents'],
  ['файл']:['файл','file','files'],
  ['файла']:['файл','file','files'],
  ['файлов']:['файл','file','files'],
  ['запись']:['жазба','entry','entries'],
  ['записи']:['жазба','entry','entries'],
  ['записей']:['жазба','entry','entries'],
  ['активный тип']:['белсенді түр','active type','active types'],
  ['активных типа']:['белсенді түр','active type','active types'],
  ['активных типов']:['белсенді түр','active type','active types'],
};
const locales = {kk:'kk-KZ', en:'en-GB',ru:'ru-KZ'};
const shortMonths = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const longMonths = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function dynamicMessage(text, lang) {
  const locale = locales[lang];
  const created = text.match(/^В форме добавления появится «(.+)»\. Название, дата и описание входят в каждую запись\.$/u);
  if(created) return (lang==='kk'?'Қосу формасында «{type}» пайда болады. Әр жазбада атауы, күні және сипаттамасы болады.':'“{type}” will appear in the entry form. Each entry includes a title, date and description.').replace('{type}',()=>created[1]);
  const schedule = text.match(/^Баннер появится в профилях с (.+)\.$/u);
  if(schedule) return (lang==='kk'?'Баннер профильдерде {date} күнінен бастап көрінеді.':'The banner will be available in profiles from {date}.').replace('{date}',()=>dynamicMessage(schedule[1],lang));
  const visibility = text.match(/^В профилях с баннером «(.+)» появится панорама Алматы\.$/u);
  if(visibility) return (lang==='kk'?'«{banner}» баннерінің орнына Алматы панорамасы көрінеді.':'Profiles using “{banner}” will show the Almaty panorama instead.').replace('{banner}',()=>visibility[1]);
  const archive = text.match(/^Студенты не смогут добавлять новые материалы типа «(.+)»\. Все прежние записи сохранятся\.$/u);
  if(archive) return (lang==='kk'?'Студенттер енді «{type}» түріндегі материал қоса алмайды. Бұрынғы жазбалар сақталады.':'Students will no longer be able to add “{type}” entries. Existing entries will remain.').replace('{type}',()=>archive[1]);
  const share = text.match(/^Открытых материалов — (\d+)\. Остальные записи и номер группы скрыты\.$/u);
  if(share) return (lang==='kk'?'Ашық материал саны — {count}. Қалған жазбалар мен топ нөмірі жасырылған.':'Public materials — {count}. Other entries and your group number are hidden.').replace('{count}',new Intl.NumberFormat(locale).format(Number(share[1])));
  const sized = text.match(/^((?:PDF|PNG|JPEG|JPG|WEBP|WebP) · )?(\d+(?:[,.]\d+)?)\s+(КБ|МБ)$/);
  if(sized) {
    const unit = lang==='kk' ? sized[3] : sized[3]==='КБ'?'KB':'MB';
    const n = Number(sized[2].replace(',','.'));
    return (sized[1]||'') + new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(n) + ' ' + unit;
  }
  const composite = text.match(/^(Доступно студентам|Баннеры|Типы материалов|Плавное движение|Без движения|Снег|Специальности|Студенты и группы|Студенты|Группы) ·(?: (\d+))?$/);
  if(composite) return messages.get(composite[1])[lang]+' ·'+(composite[2]?' '+new Intl.NumberFormat(locale).format(Number(composite[2])):'');
  const label = text.match(/^(Изменить баннер|Изменить тип|Удалить баннер|Удалить файл|Править поле) (.+)$/u);
  if(label) return messages.get(label[1])[lang]+' — '+label[2];
  const error = text.match(/^(Прикрепите файл для поля|Заполните поле|Укажите корректную дату в поле) «(.+)»\.$/);
  if(error) {
    const field=messages.get(error[2])?.[lang]??error[2];
    const templates={
      'Прикрепите файл для поля':['«{field}» өрісіне файл тіркеңіз.','Attach a file for “{field}”.'],
      'Заполните поле':['«{field}» өрісін толтырыңыз.','Fill in “{field}”.'],
      'Укажите корректную дату в поле':['«{field}» өрісіне күнді дұрыс енгізіңіз.','Enter a valid date for “{field}”.'],
    };
    return templates[error[1]][lang==='kk'?0:1].replace('{field}',()=>field);
  }
  const event=text.match(/^(.+) — запись и её файлы будут удалены\. Восстановить их не получится\.$/);
  if(event) return (lang==='kk'?'«{title}» жазбасы мен оның файлдары жойылады. Оларды қалпына келтіру мүмкін болмайды.':'“{title}” and all its files will be permanently deleted.').replace('{title}',()=>event[1]);
  const framed=text.match(/^· (.+)$/);
  if(framed) return '· '+dynamicMessage(framed[1],lang);
  const count = text.match(/^(\d+)\s+([а-я ]+)$/u);
  if (count && Object.hasOwn(counts,count[2])) {
    const n = Number(count[1]), words = counts[count[2]];
    const word = lang === 'kk' ? words[0] : words[new Intl.PluralRules(locale).select(n)==='one' ? 1 : 2];
    return new Intl.NumberFormat(locale).format(n)+' '+word;
  }
  const date = text.match(/^(\d{1,2})\s+([а-я]+)\.?\s+(\d{4})(?:\s+г\.)?$/u);
  if (date) {
    const month = shortMonths.indexOf(date[2]);
    const index = month < 0 ? longMonths.indexOf(date[2]) : month;
    // Small-ICU browsers may silently substitute Russian for Kazakh.
    // Use the locale-neutral numeric day/month/year convention in that case.
    if(index>=0 && lang==='kk' && !Intl.DateTimeFormat.supportedLocalesOf(['kk-KZ']).length)
      return new Intl.DateTimeFormat('ru-KZ',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'})
        .format(new Date(Date.UTC(+date[3],index,+date[1])));
    if(index>=0) return new Intl.DateTimeFormat(locale, {year:'numeric',month:month<0?'long':'short',day:'numeric',timeZone:'UTC'})
      .format(new Date(Date.UTC(+date[3],index,+date[1])));
  }
  const course = text.match(/^(\d+)\s+курс$/);
  if(course) return lang==='kk' ? course[1]+'-курс' : 'Year '+course[1];
  const removeSkill = text.match(/^Удалить навык «(.+)»$/u);
  if(removeSkill) return lang==='kk' ? '«'+removeSkill[1]+'» дағдысын жою' : 'Remove skill “'+removeSkill[1]+'”';
  const page = text.match(/^(CCU · )(.+)$/);
  if(page && messages.has(page[2])) return page[1]+messages.get(page[2])[lang];
  return text;
}
function processField(node, name, raw) {
  if (!raw) return;
  const previous = sources.get(node)?.[name];
  const source = previous?.rendered === raw ? previous.source : raw;
  const key = source.trim().normalize('NFC');
  if(!key || (!previous && (current === 'ru' || !/[а-яё]/i.test(key)))) return;
  const program = name==='text' && node.parentElement?.matches('.land .by') ? programNames.get(key) : null;
  const value = current === 'ru' ? key : program?.[current] ?? messages.get(key)?.[current] ?? dynamicMessage(key,current);
  const rendered = value === key ? source : source.replace(source.trim(),()=>value);
  if (rendered === raw) return;
  const record = sources.get(node) || Object.create(null);
  record[name] = {source,rendered};
  sources.set(node,record);
  if (name==='text') node.data=rendered;
  else node.setAttribute(name,rendered);
}
function update(node) {
  if(node.nodeType===3) {
    const parent=node.parentElement;
    if(!parent || parent.matches('textarea,option:not([value]),#tags button') || parent.closest(skip)) return;
    // Group labels are free text. A label may even match a translated action.
    if(parent.matches('.land .by > span') && node.previousElementSibling?.matches('em:nth-of-type(2)')) return;
    processField(node,'text',node.data);
    return;
  }
  if(node.nodeType!==1 || node.closest(skip)) return;
  for(const prop of properties) {
    if(node.hasAttribute(prop)) processField(node,prop,node.getAttribute(prop));
  }
  if(node.matches('iframe#sample')) {
    const attach=()=>{
      try { if(node.contentDocument?.documentElement) watch(node.contentDocument); } catch { /* Same-origin preview only. */ }
    };
    if(!frames.has(node)){frames.add(node);node.addEventListener('load',attach)}
    attach();
  }
  for (const child of node.childNodes) update(child);
}
function watch(doc) {
  let observer=watched.get(doc);
  if(!observer) {
    observer=new MutationObserver(records=>{
      const targets=new Set();
      for(const record of records) {
        if(record.type==='childList') {
          for (const node of record.addedNodes) targets.add(node);
        } else targets.add(record.target);
      }
      for(const node of targets) if(node.isConnected) update(node);
    });
    watched.set(doc,observer);
  }
  observer.disconnect();
  doc.documentElement.lang=current;
  update(doc.documentElement);
  if(current!=='ru') observer.observe(doc.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:properties});
}

export function getLocale() {return current}
export function setLocale(code) {
  current=supported.has(code)?code:'ru';
  try { localStorage.setItem(storageKey,current); } catch { /* Keep the active session's choice. */ }
  watch(document);
}

// Materials, details, validation and attachments
section(`
Новый проект|Жаңа жоба|New project
Название проекта|Жоба атауы|Project title
Что вы сделали|Не істедіңіз?|What did you do?
Дата проекта|Жоба күні|Project date
Моя роль|Менің рөлім|My role
Файлы проекта|Жоба файлдары|Project files
Сохранить проект|Жобаны сақтау|Save project
Новый сертификат|Жаңа сертификат|New certificate
Название сертификата|Сертификат атауы|Certificate title
Чему вы научились|Не үйрендіңіз?|What did you learn?
Дата выдачи|Берілген күні|Issue date
Кто выдал|Кім берді?|Issued by
Сертификат|Сертификат|Certificate
Проект|Жоба|Project
Достижение|Жетістік|Achievement
Сохранить сертификат|Сертификатты сақтау|Save certificate
Новое достижение|Жаңа жетістік|New achievement
Мероприятие или достижение|Іс-шара немесе жетістік|Event or achievement
Описание достижения|Жетістік сипаттамасы|Describe your achievement
Дата достижения|Жетістік күні|Achievement date
Результат|Нәтиже|Outcome
Подтверждающие документы|Растайтын құжаттар|Supporting documents
Сохранить достижение|Жетістікті сақтау|Save achievement
Название|Атауы|Title
Описание|Сипаттама|Description
Дата|Күні|Date
Вложения|Тіркемелер|Attachments
Сохранить материал|Материалды сақтау|Save material
PDF, JPG, PNG или WebP до 10 МБ|PDF, JPG, PNG немесе WebP, 10 МБ-қа дейін|PDF, JPG, PNG or WebP up to 10 MB
Другой материал|Басқа материал|Other material
Нет доступных типов материалов|Қолжетімді материал түрлері жоқ|No material types available
Подробнее|Толығырақ|More details
Вид проекта|Жоба түрі|Project type
Например, веб-сервис|Мысалы, веб-сервис|For example, a web service
Задача|Міндет|Objective
Мой вклад|Менің үлесім|My contribution
Если оставить поле пустым, здесь будет показано описание проекта.|Өрісті бос қалдырсаңыз, мұнда жобаның сипаттамасы көрсетіледі.|Leave this blank to show the project description here.
Связанный проект|Байланысты жоба|Related project
Без привязки к проекту|Жобаға байланыстырмау|No related project
(обязательно)|(міндетті)|(required)
В архиве|Мұрағатта|Archived
Другие типы|Басқа түрлер|Other types
Выберите тип материала|Материал түрін таңдаңыз|Select a material type
Тип материала|Материал түрі|Material type
Редактировать материал|Материалды өңдеу|Edit material
Кто увидит материал|Материалды кім көреді?|Who can see this material?
Заменить обложку|Мұқабаны ауыстыру|Replace cover
Убрать обложку|Мұқабаны алып тастау|Remove cover
Материал и прикреплённые файлы будут видны в портфолио по ссылке.|Сілтемені ашқанда материал мен оған тіркелген файлдар көрінеді.|Anyone with the link can see this material and its attachments.
В портфолио по ссылке этот материал не появится.|Сілтемемен ашылған портфолиода бұл материал көрсетілмейді.|This material is hidden from people with the link.
Файл загружен|Файл жүктелді|File uploaded
Удалить файл|Файлды жою|Remove file
Прикрепить ещё файл|Тағы файл тіркеу|Attach another file
Прикрепить файл|Файл тіркеу|Attach file
Обработка файла…|Файл өңделуде…|Processing file…
Этот файл уже прикреплён. Выберите другой файл.|Бұл файл тіркелген. Басқа файлды таңдаңыз.|This file is already attached. Choose a different file.
Не удалось прочитать файл. Попробуйте ещё раз.|Файл оқылмады. Қайталап көріңіз.|Could not read the file. Try again.
Этот материал уже удалён. Вернитесь в портфолио.|Бұл материал жойылған. Портфолиоға оралыңыз.|This material was deleted. Return to your portfolio.
Изменения сохранены|Өзгерістер сақталды|Changes saved
Материал добавлен|Материал қосылды|Material added
Не удалось сохранить материал. Попробуйте ещё раз.|Материал сақталмады. Қайталап көріңіз.|Could not save the material. Try again.
Отменить изменения?|Өзгерістерден бас тартасыз ба?|Discard changes?
Введённые данные и новые файлы не сохранятся.|Енгізген деректеріңіз бен жаңа файлдар сақталмайды.|Your edits and new files will be lost.
Отменить изменения|Өзгерістерден бас тарту|Discard changes
Пустой файл. Выберите другой.|Файл бос. Басқа файлды таңдаңыз.|This file is empty. Choose a different file.
Размер файла превышает 10 МБ. Выберите файл поменьше.|Файл 10 МБ-тан асады. Кішірек файлды таңдаңыз.|This file exceeds 10 MB. Choose a smaller file.
Выберите PDF, JPG, PNG или WebP.|PDF, JPG, PNG немесе WebP таңдаңыз.|Choose a PDF, JPG, PNG or WebP file.
Изображение повреждено. Выберите другой файл.|Сурет зақымдалған. Басқа файлды таңдаңыз.|The image is damaged. Choose another file.
PDF повреждён или прочитан не полностью.|PDF зақымдалған немесе толық оқылмады.|This PDF is damaged or incomplete.
Файлы|Файлдар|Files
Файл|Файл|File
`);

// Admin navigation, type definitions, banner scheduling
section(`
Типы материалов|Материал түрлері|Material types
Баннеры|Баннерлер|Banners
Управление|Басқару|Management
Обзор|Шолу|Overview
Профиль студента|Студент профилі|Student profile
Справочники|Анықтамалықтар|Directories
Инструкция|Нұсқаулық|Guide
Администрирование|Басқару тақтасы|Administration
Администратор|Әкімші|Administrator
Админка|Басқару тақтасы|Admin panel
Панель администратора|Әкімші панелі|Admin panel
Новый тип|Жаңа түр|New type
Новый баннер|Жаңа баннер|New banner
Название, роль, дата, описание|Атауы, рөлі, күні, сипаттамасы|Title, role, date, description
Название, организация, дата выдачи|Атауы, ұйым, берілген күні|Title, organization, issue date
Мероприятие, результат, дата|Іс-шара, нәтиже, күні|Event, outcome, date
Название, дата, описание|Атауы, күні, сипаттамасы|Title, date, description
В архив|Мұрағаттау|Archive
Вернуть|Қайтару|Restore
Изменить тип|Түрін өзгерту|Edit type
Архив|Мұрағат|Archive
Скрыт|Жасырылған|Hidden
Доступен|Қолжетімді|Available
Запланирован|Жоспарланған|Scheduled
Период завершён|Мерзімі аяқталды|Expired
Скрыть|Жасыру|Hide
Включить|Қосу|Enable
Изменить баннер|Баннерді өзгерту|Edit banner
Удалить баннер|Баннерді жою|Delete banner
По умолчанию|Әдепкі|Default
Встроенный баннер|Дайын баннер|Built-in banner
Баннеры колледжа|Колледж баннерлері|College banners
Добавьте обложку для студенческого профиля. Для праздничного баннера можно выбрать эффект и даты показа.|Студент профиліне мұқаба қосыңыз. Мерекелік баннерге әсер мен көрсетілім мерзімін таңдауға болады.|Add a student profile cover. You can choose an effect and dates for a holiday banner.
Всегда доступны|Әрдайым қолжетімді|Always available
Материалов в профиле|Профильдегі материал саны|Materials in profile
Оформление админки|Панель көрінісі|Admin appearance
Светлое|Ашық|Light
Тёмное|Күңгірт|Dark
Как в системе|Жүйедегідей|System
Изменить тип материала|Материал түрін өзгерту|Edit material type
Новый тип материала|Жаңа материал түрі|New material type
Название типа|Түр атауы|Type name
Например, практика|Мысалы, тәжірибе|For example, internship
Поля для студента|Студент толтыратын өрістер|Fields for students
Добавить поле|Өріс қосу|Add field
Пример «Практика»|«Тәжірибе» мысалы|Internship example
Кто может добавить запись|Жазбаны кім қоса алады?|Who can add entries?
Студенты всех специальностей|Барлық мамандық студенттері|Students in all programs
Никто · тип в архиве|Ешкім · түр мұрағатта|Nobody · archived type
Создать тип|Түрді қосу|Create type
При добавлении этот тип будет скрыт. Существующие записи сохранятся.|Жаңа жазба қосқанда бұл түр көрінбейді. Бұрынғы жазбалар сақталады.|This type will be hidden for new entries. Existing entries will remain.
Формат поля|Өріс пішімі|Field format
Название поля|Өріс атауы|Field name
Например, организация|Мысалы, ұйым|For example, organization
Обязательно|Міндетті|Required
По желанию|Міндетті емес|Optional
Поле уже заполнено в материалах. Формат и удаление недоступны.|Бұл өрісте дерек бар. Оны жоюға немесе пішімін өзгертуге болмайды.|This field already contains data. You cannot remove it or change its format.
Удалить поле|Өрісті жою|Remove field
Править поле|Өрісті өзгерту|Edit field
Без названия|Атаусыз|Untitled
Укажите название поля.|Өріс атауын енгізіңіз.|Enter a field name.
Поле с таким названием уже есть.|Мұндай өріс бар.|This field name is already in use.
Текст|Мәтін|Text
Организация|Ұйым|Organization
Укажите название типа.|Түр атауын енгізіңіз.|Enter a type name.
Тип с таким названием уже существует. Проверьте также архив.|Мұндай түр бар. Мұрағатты да тексеріңіз.|This type already exists. Check the archive too.
Тип обновлён|Түр жаңартылды|Type updated
Тип материала создан|Материал түрі жасалды|Material type created
Название баннера|Баннер атауы|Banner name
Например, Новый год|Мысалы, Жаңа жыл|For example, New Year
Пауза|Кідірту|Pause
Обложка профиля|Профиль мұқабасы|Profile cover
Выберите изображение|Суретті таңдаңыз|Choose image
Заменить изображение|Суретті ауыстыру|Replace image
Загрузить изображение|Сурет жүктеу|Upload image
JPG, PNG или WebP до 10 МБ. Лучше выбрать широкое изображение.|JPG, PNG немесе WebP, 10 МБ-қа дейін. Көлденең сурет таңдаған дұрыс.|JPG, PNG or WebP up to 10 MB. A wide image works best.
Эффект|Әсер|Effect
Без движения|Қозғалыссыз|No motion
Плавное движение|Баяу қозғалыс|Slow pan
Снег|Қар|Snow
Начало показа|Көрсету басталатын күн|Start date
Конец показа|Көрсету аяқталатын күн|End date
Окончание показа|Көрсету аяқталатын күн|End date
Для показа без ограничения по времени оставьте обе даты пустыми.|Мерзімін шектемеу үшін екі күнді де бос қалдырыңыз.|Leave both dates blank to show the banner indefinitely.
Показывать студентам|Студенттерге көрсету|Show to students
Создать баннер|Баннер жасау|Create banner
Добавить баннер|Баннер қосу|Add banner
Сохранить баннер|Баннерді сақтау|Save banner
Проверьте порядок дат.|Күндердің ретін тексеріңіз.|Check the order of the dates.
Баннер будет сохранён, но останется скрытым.|Баннер сақталады, бірақ жасырын қалады.|The banner will be saved and remain hidden.
После сохранения студенты смогут выбрать этот баннер в профиле.|Сақтағаннан кейін студенттер бұл баннерді профилінен таңдай алады.|Students can choose this banner in their profile once you save it.
Период закончился. Выберите другие даты, чтобы показать баннер.|Көрсету мерзімі аяқталды. Баннерді көрсету үшін басқа күндерді таңдаңыз.|This period has ended. Choose new dates to show the banner.
Укажите название баннера.|Баннер атауын енгізіңіз.|Enter a banner name.
Уже есть баннер с таким названием.|Мұндай баннер бар.|This banner name is already in use.
Сначала загрузите изображение.|Алдымен сурет жүктеңіз.|Upload an image first.
Последний день показа не может быть раньше первого.|Соңғы күн алғашқы күннен бұрын болмауы керек.|The end date cannot be before the start date.
Баннер обновлён|Баннер жаңартылды|Banner updated
Баннер добавлен|Баннер қосылды|Banner added
Удалить баннер?|Баннер жойылсын ба?|Delete banner?
Скрыть баннер?|Баннер жасырылсын ба?|Hide banner?
Убрать тип в архив?|Түр мұрағатталсын ба?|Archive this type?
Баннер удалён|Баннер жойылды|Banner deleted
Баннер включён|Баннер қосылды|Banner enabled
Баннер скрыт|Баннер жасырылды|Banner hidden
Тип восстановлен|Түр қалпына келтірілді|Type restored
Тип в архиве|Түр мұрағатта|Type archived
`);

// Additional project states, administration guidance and local storage
section(`
Портфолио студента · CCU|Студент портфолиосы · CCU|Student portfolio · CCU
Открываем портфолио…|Портфолио ашылуда…|Opening portfolio…
Анимация обложки|Мұқаба анимациясы|Animate cover
Материал|Материал|Material
Нет открытых материалов|Ашық материалдар жоқ|No public materials
Начните с первой работы|Алғашқы жұмысыңызды қосыңыз|Add your first item
Нажмите «Добавить» и выберите доступный тип материала.|«Қосу» түймесін басып, қолжетімді материал түрін таңдаңыз.|Select Add and choose an available material type.
За доступом обратитесь к администратору колледжа.|Рұқсат алу үшін колледж әкімшісіне жүгініңіз.|Contact your college administrator for access.
В этом разделе пока пусто|Бұл бөлім әзірге бос|This section is empty
Здесь появятся материалы, для которых автор откроет доступ.|Автор бөліскен материалдар осында көрсетіледі.|Materials the author shares will appear here.
Нажмите «Добавить», чтобы сохранить проект, сертификат или достижение.|Жоба, сертификат не жетістік сақтау үшін «Қосу» түймесін басыңыз.|Select Add to save a project, certificate or achievement.
Закрыть доступ|Қолжетімділікті жабу|Stop sharing
Открыть доступ|Рұқсат беру|Allow access
Открыть по ссылке|Сілтемемен бөлісу|Share by link
Главный проект обновлён|Басты жоба жаңартылды|Featured project updated
Открыть материал по ссылке?|Материал сілтеме арқылы қолжетімді болсын ба?|Share this material by link?
В портфолио будут видны описание и все вложения этой записи.|Портфолиода осы жазбаның сипаттамасы мен барлық тіркемесі көрінеді.|The description and all attachments will be visible in the portfolio.
Материал скрыт|Материал жасырылды|Material hidden
Материал виден по ссылке|Материал сілтеме арқылы көрінеді|Material shared by link
Материал удалён|Материал жойылды|Material deleted
Последний день|Соңғы күн|Last day
Доступно студентам|Студенттерге қолжетімді|Available to students
Откройте «Новый тип». Назовите его и добавьте поля, которые заполнят студенты. Для каждого поля выберите формат и укажите, обязательно ли оно.|«Жаңа түр» түймесін басыңыз. Атауын енгізіп, студенттер толтыратын өрістерді қосыңыз. Әр өрістің пішімін таңдаңыз және оны толтыру міндетті ме екенін көрсетіңіз.|Select New type. Enter a name and add fields for students to complete. Choose each field’s format and whether it is required.
В архиве тип скрыт при добавлении. Существующие записи сохраняются. Поля с ответами можно переименовать, их формат изменить нельзя.|Мұрағатталған түр жаңа жазба қосқанда көрсетілмейді. Бұрынғы жазбалар сақталады. Толтырылған өрістердің атауын өзгертуге болады. Пішімі өзгермейді.|Archived types are hidden when adding an entry. Existing entries remain. Fields with data can be renamed, but their format is fixed.
Нажмите «Новый баннер», загрузите JPG, PNG или WebP и выберите эффект. Для праздничной обложки задайте даты начала и окончания включительно.|«Жаңа баннер» түймесін басып, JPG, PNG немесе WebP жүктеңіз және әсер таңдаңыз. Мерекелік мұқаба үшін алғашқы және соңғы көрсетілім күндерін енгізіңіз.|Select New banner, upload a JPG, PNG or WebP image, then choose an effect. Set the first and last day for a holiday cover.
Студент выбирает баннер через карандаш в профиле. Если баннер недоступен, вместо него видна панорама Алматы.|Студент профильдегі қарындаш белгішесін басып, баннер таңдайды. Баннер қолжетімсіз болса, Алматы панорамасы көрінеді.|Students can choose a banner using the pencil icon on their profile. If a banner is unavailable, the Almaty panorama appears instead.
Не удалось открыть хранилище браузера.|Браузер қоймасы ашылмады.|Could not open browser storage.
Закройте другие вкладки портфолио и повторите попытку.|Портфолионың басқа қойындыларын жауып, қайталап көріңіз.|Close other portfolio tabs and try again.
Ошибка чтения профиля. Перезагрузите страницу.|Профиль оқылмады. Бетті қайта жүктеңіз.|Could not load the profile. Reload this page.
Данные изменились в другой вкладке. Обновите страницу перед повторным сохранением.|Басқа қойындыда деректер өзгерді. Қайта сақтау алдында бетті жаңартыңыз.|Changes were made in another tab. Reload this page before saving again.
Данные не сохранены. Проверьте свободное место в браузере.|Деректер сақталмады. Браузердегі бос орынды тексеріңіз.|Data not saved. Check available browser storage.
`);

// Account menu, sharing and help
section(`
Как пользоваться портфолио|Портфолионы пайдалану|Using your portfolio
Оформление профиля|Профильді безендіру|Profile appearance
Нажмите на аватар или карандаш. Выберите обложку, добавьте фотографию и заполните раздел «Обо мне».|Аватарды не қарындаш белгішесін басыңыз. Мұқаба таңдап, сурет қосыңыз және «Мен туралы» бөлімін толтырыңыз.|Select your avatar or the pencil. Choose a cover, add a photo and fill out About me.
Материалы|Материалдар|Materials
Нажмите «Добавить», выберите тип и прикрепите файл. Откройте материал, чтобы изменить его или сделать проект главным.|«Қосу» түймесін басып, материал түрін таңдаңыз да, файл тіркеңіз. Өңдеу немесе басты жоба ету үшін материалды ашыңыз.|Select Add, choose a type and attach a file. Open a material to edit it or feature a project.
Кто видит мои работы?|Жұмыстарымды кім көреді?|Who can see my work?
У новых записей выбран режим «Только я». В раздел «Как видят другие» попадут только записи с доступом «По ссылке».|Жаңа жазбаларды алдымен тек өзіңіз көресіз. «Басқаларға қалай көрінеді» бөлімінде «Сілтемемен» режиміндегі жазбалар ғана көрсетіледі.|New entries are private. View as guest only shows entries shared by link.
Отозвать|Қайтарып алу|Revoke
Копировать ссылку|Сілтемені көшіру|Copy link
Отозвать ссылку?|Сілтемені қайтарып алу керек пе?|Revoke link?
Эта ссылка больше не будет открывать портфолио.|Бұл сілтемемен портфолио енді ашылмайды.|This link will no longer open the portfolio.
Ссылка отозвана|Сілтеме қайтарылды|Link revoked
Скопировано|Көшірілді|Copied
Нажмите Ctrl+C|Ctrl+C басыңыз|Press Ctrl+C
Админка · типы материалов|Басқару · материал түрлері|Admin · material types
Админка · баннеры|Басқару · баннерлер|Admin · banners
Увеличенный шрифт и контраст включены|Ірі қаріп пен жоғары контраст қосылды|Larger text and high contrast enabled
Обычный режим|Қалыпты режим|Standard view
Новых уведомлений нет.|Жаңа хабарландырулар жоқ.|No new notifications.
Для получения доступа обратитесь к администратору колледжа.|Рұқсат алу үшін колледж әкімшісіне жүгініңіз.|Contact your college administrator for access.
В личный кабинет|Жеке кабинетке|Go to account
Ссылка недействительна|Сілтеме жарамсыз|Invalid link
Ссылка недействительна или отозвана|Сілтеме жарамсыз не қайтарылған|Invalid or revoked link
Материал не найден|Материал табылмады|Material not found
Материал не найден или скрыт|Материал табылмады не жасырылған|Material not found or hidden
Страница не найдена|Бет табылмады|Page not found
Не удалось открыть страницу|Бетті ашу мүмкін болмады|Could not open the page
Новый студент|Жаңа студент|New student
`);

section(`
В форме добавления появится новый тип. Название, дата и описание входят в каждую запись.|Қосу формасында жаңа түр пайда болады. Әр жазбада атауы, күні және сипаттамасы болады.|The new type will appear in the entry form. Each entry includes a title, date and description.
`);

// Administrator settings, scope of material types and student directory
section(`
Студенты и группы|Студенттер мен топтар|Students and groups
Группы|Топтар|Groups
Специальности|Мамандықтар|Programs
Язык интерфейса|Интерфейс тілі|Interface language
Применяются сразу и сохраняются в этом браузере.|Өзгерістер бірден қолданылады және осы браузерде сақталады.|Changes take effect immediately and are saved in this browser.
Выбранные специальности|Таңдалған мамандықтар|Selected programs
Отметьте хотя бы одну специальность.|Кемінде бір мамандықты таңдаңыз.|Select at least one program.
Выбрать все|Бәрін таңдау|Select all
Снять выбор|Таңдауды алып тастау|Clear selection
Выберите группу и создайте учётную запись. Специальность и курс определяются по группе.|Топты таңдап, тіркелгі жасаңыз. Мамандық пен курс топ бойынша анықталады.|Select a group and create an account. The group determines the program and year of study.
Укажите специальности, которым разрешено добавлять записи. Студенты по-прежнему смогут открыть и изменить свои прежние материалы.|Жазба қосуға рұқсат берілетін мамандықтарды көрсетіңіз. Студенттер бұрынғы материалдарын әлі де ашып, өңдей алады.|Select the programs allowed to add entries. Students can still view and edit their existing materials.
Новая группа|Жаңа топ|New group
Найти по имени или логину|Аты немесе логині бойынша іздеу|Search by name or username
Найти группу|Топты іздеу|Search groups
Все специальности|Барлық мамандықтар|All programs
Все группы|Барлық топтар|All groups
Все курсы|Барлық курстар|All years
Сбросить фильтры|Сүзгілерді тазарту|Clear filters
Имя и логин|Аты-жөні және логині|Name and username
Группа|Топ|Group
Специальность|Мамандық|Program
Курс|Курс|Year of study
Название группы|Топ атауы|Group name
Изменить группу|Топты өзгерту|Edit group
Создать группу|Топ құру|Create group
Изменить данные студента|Студент деректерін өзгерту|Edit student details
Создать аккаунт|Тіркелгі жасау|Create account
ФИО|Аты-жөні|Full name
Код для входа|Кіру коды|Sign-in code
Сбросить код|Кодты жаңарту|Reset code
Скопировать данные|Деректерді көшіру|Copy details
`);

// Directory forms, credentials, filter feedback and confirmations
section(`
Найдено|Табылды|Results
Портфолио для посетителей|Портфолионы қонақ ретінде көру|View public portfolio
Группы не найдены|Топтар табылмады|No matching groups
Студенты не найдены|Студенттер табылмады|No matching students
Создайте группу, чтобы назначить её студентам.|Студенттерді қосу үшін топ құрыңыз.|Create a group to assign students to it.
Измените условия поиска или добавьте студента.|Іздеу шарттарын өзгертіңіз немесе студент қосыңыз.|Change your search criteria or add a student.
Состав|Құрамы|Members
Предыдущая страница|Алдыңғы бет|Previous page
Следующая страница|Келесі бет|Next page
Не удалось сохранить данные. Повторите попытку.|Деректер сақталмады. Қайталап көріңіз.|Could not save the data. Try again.
Новый код для входа|Жаңа кіру коды|New sign-in code
Аккаунт создан|Тіркелгі жасалды|Account created
Данные для входа|Кіру деректері|Sign-in details
Данные скопированы|Деректер көшірілді|Details copied
Скопируйте выделенные данные вручную.|Белгіленген деректерді қолмен көшіріңіз.|Copy the selected details manually.
Изменение специальности или курса затронет всех студентов группы.|Мамандықты немесе курсты өзгерту топтағы барлық студентке әсер етеді.|Changing the program or year of study affects every student in this group.
Например, ПО-31|Мысалы, ПО-31|For example, ПО-31
Выберите специальность|Мамандықты таңдаңыз|Select a program
Выберите курс|Курсты таңдаңыз|Select a year
Введите название группы.|Топ атауын енгізіңіз.|Enter a group name.
Выберите специальность.|Мамандықты таңдаңыз.|Select a program.
Выберите курс.|Курсты таңдаңыз.|Select a year of study.
Группа с таким названием уже есть.|Мұндай топ бар.|A group with this name already exists.
Изменить данные группы?|Топ деректерін өзгерту керек пе?|Update group details?
Новые специальность и курс появятся в профилях всех студентов этой группы.|Осы топтағы барлық студенттің профилінде жаңа мамандық пен курс көрсетіледі.|The new program and year of study will appear on every student profile in this group.
Группа обновлена|Топ жаңартылды|Group updated
Группа создана|Топ құрылды|Group created
От 3 до 40 знаков. Латинские буквы, цифры, точка, дефис и нижнее подчёркивание. Первый знак — буква или цифра.|3–40 таңба. Латын әріптерін, цифрларды, нүкте, дефис пен төменгі сызықшаны пайдалануға болады. Әріптен немесе цифрдан бастаңыз.|Use 3 to 40 characters. Start with a Latin letter or number. Periods, hyphens and underscores are also allowed after the first character.
Отбор групп по специальности|Мамандық бойынша топтарды сүзу|Filter groups by program
Нет подходящих групп|Сәйкес топтар жоқ|No matching groups
Сначала сохраните изменения в аккаунте.|Алдымен тіркелгідегі өзгерістерді сақтаңыз.|Save your account changes first.
Сбросить код для входа?|Кіру кодын жаңарту керек пе?|Reset sign-in code?
Введите ФИО. Минимум два знака.|Аты-жөнін енгізіңіз. Кемінде екі таңба керек.|Enter a full name with at least two characters.
Проверьте длину и символы логина.|Логиннің ұзындығы мен таңбаларын тексеріңіз.|Check the username length and characters.
Этот логин уже занят.|Бұл логин пайдаланылуда.|This username is already taken.
Выберите группу или создайте новую.|Топты таңдаңыз немесе жаңасын құрыңыз.|Select a group or create one.
Данные студента обновлены|Студент деректері жаңартылды|Student details updated
Стандартные поля · Название, роль, дата, описание|Стандартты өрістер · Атауы, рөлі, күні, сипаттамасы|Standard fields · Title, role, date, description
Стандартные поля · Название, организация, дата выдачи|Стандартты өрістер · Атауы, ұйым, берілген күні|Standard fields · Title, organization, issue date
Стандартные поля · Мероприятие, результат, дата|Стандартты өрістер · Іс-шара, нәтиже, күні|Standard fields · Event, outcome, date
Учетная запись не найдена.|Тіркелгі табылмады.|Account not found.
Неизвестное поле данных.|Деректер өрісі белгісіз.|Unrecognized data field.
`);

section(`
К списку студентов|Студенттер тізіміне|Back to students
Запись не найдена. Обновите страницу.|Жазба табылмады. Бетті жаңартыңыз.|Entry not found. Reload the page.
Настройки админки|Басқару тақтасының баптаулары|Admin settings
Для вашей специальности этот тип материала недоступен.|Бұл материал түрі сіздің мамандығыңызға қолжетімсіз.|This material type is unavailable for your program.
`);

section(`
Выберите группу|Топты таңдаңыз|Select a group
Дополнительные сведения|Қосымша мәліметтер|Additional details
`);

// Server-backed accounts, file access and sharing
section(`
Если вы забыли пароль, обратитесь к администратору за новым кодом.|Құпиясөзді ұмытсаңыз, әкімшіден жаңа код сұраңыз.|If you forgot your password, ask your administrator for a new code.
Доступ к аккаунту|Аккаунтқа кіру|Account access
Нажмите на имя в шапке, чтобы сменить пароль или выйти из аккаунта.|Құпиясөзді өзгерту немесе аккаунттан шығу үшін жоғарыдағы атыңызды басыңыз.|Select your name at the top of the page to change your password or sign out.
Если студент забыл пароль, откройте его запись и нажмите «Сбросить код». Передайте новый код только этому студенту.|Студент құпиясөзін ұмытса, оның жазбасын ашып, «Кодты жаңарту» түймесін басыңыз. Жаңа кодты сол студентке ғана беріңіз.|If a student forgets their password, open their record and select Reset code. Give the new code only to that student.
Код виден только сейчас и действует 7 дней. Передайте его студенту для вкладки «Первый вход».|Код тек қазір көрсетіледі және 7 күн жарамды. Оны студентке «Алғашқы кіру» қойындысы үшін беріңіз.|This code is shown once and expires in 7 days. Give it to the student to use under First sign-in.
После создания аккаунта вы увидите логин и код для входа.|Аккаунт жасалғаннан кейін логин мен кіру кодын көресіз.|Once the account is created, you will see the username and sign-in code.
Сменить пароль|Құпиясөзді өзгерту|Change password
Новый пароль|Жаңа құпиясөз|New password
Повторите новый пароль|Жаңа құпиясөзді қайталаңыз|Repeat new password
От 12 до 128 символов.|12–128 таңба.|Use 12 to 128 characters.
Сохранить пароль|Құпиясөзді сақтау|Save password
Пароль должен содержать не менее 12 символов.|Құпиясөз кемінде 12 таңбадан тұруы керек.|Use at least 12 characters for your password.
Пароли не совпадают.|Құпиясөздер сәйкес келмейді.|The passwords do not match.
Выберите другой пароль.|Басқа құпиясөзді таңдаңыз.|Choose a different password.
Пароль изменён|Құпиясөз өзгертілді|Password changed
Сервер запущен на этом компьютере. Ссылку можно открыть в другом браузере на нём. Для отправки сохраните портфолио в PDF.|Сервер осы компьютерде жұмыс істеп тұр. Сілтемені осы компьютердегі басқа браузерде ашуға болады. Жіберу үшін портфолионы PDF форматында сақтаңыз.|The server runs on this computer. You can open the link in another browser on this computer. Save a PDF to send your portfolio elsewhere.
Любой, у кого есть ссылка и доступ к сайту, сможет увидеть открытые материалы и скачать вложения.|Сілтемесі бар және сайтқа кіре алатын кез келген адам ашық материалдарды көріп, тіркемелерді жүктей алады.|Anyone with the link and access to this site can view your shared work and download its attachments.
Создать ссылку|Сілтеме жасау|Create link
Профиль сохранён|Профиль сақталды|Profile saved
Файл недоступен.|Файл қолжетімсіз.|File unavailable.
Нет связи с сервером. Проверьте подключение и повторите попытку.|Сервермен байланыс жоқ. Байланысты тексеріп, қайталап көріңіз.|Cannot reach the server. Check your connection and try again.
Не удалось выполнить запрос. Повторите попытку.|Сұрау орындалмады. Қайталап көріңіз.|The request failed. Please try again.
Уменьшите размер файлов и повторите сохранение.|Файлдардың көлемін кішірейтіп, қайта сақтап көріңіз.|Reduce the file sizes and try saving again.
За одно сохранение можно загрузить до 15 файлов.|Бір уақытта 15 файлға дейін жүктеуге болады.|You can upload up to 15 files at a time.
`);

section(`
Текущий пароль неверен.|Қазіргі құпиясөз қате.|The current password is incorrect.
Новый пароль должен отличаться от текущего.|Жаңа құпиясөз қазіргі құпиясөзден өзгеше болуы керек.|Choose a password different from your current one.
Выберите более сложный пароль.|Күрделірек құпиясөз таңдаңыз.|Choose a stronger password.
Введите пароль длиной от 12 до 128 символов.|12–128 таңбалы құпиясөз енгізіңіз.|Enter a password of 12 to 128 characters.
Слишком много попыток. Повторите вход через пять минут.|Тым көп әрекет жасалды. Бес минуттан кейін қайталап көріңіз.|Too many attempts. Try again in five minutes.
Проверьте данные формы.|Пішіндегі деректерді тексеріңіз.|Check the form details.
Обновите страницу и повторите действие.|Бетті жаңартып, әрекетті қайталаңыз.|Refresh the page and try again.
Недостаточно прав.|Рұқсат жоқ.|You do not have permission to do this.
Ошибка сервера. Повторите попытку.|Сервер қатесі. Қайталап көріңіз.|Server error. Please try again.
Для загрузки выберите PDF без пароля.|Құпиясөзбен қорғалмаған PDF файлын таңдаңыз.|Choose a PDF without password protection.
Имя файла слишком длинное.|Файл атауы тым ұзын.|The file name is too long.
Переименуйте файл перед загрузкой.|Жүктеу алдында файлдың атын өзгертіңіз.|Rename the file before uploading.
Запись уже существует. Проверьте данные.|Жазба бар. Деректерді тексеріңіз.|This record already exists. Check the details.
Проверьте дату.|Күнді тексеріңіз.|Check the date.
`);
section(`
Первый вход|Алғашқы кіру|First sign-in
Введите код|Кодты енгізіңіз|Enter your code
Показать код|Кодты көрсету|Show code
Скрыть код|Кодты жасыру|Hide code
Проверяем…|Тексерілуде…|Checking…
Пароль должен отличаться от кода для входа.|Құпиясөз кіру кодынан өзгеше болуы керек.|Your password must be different from your sign-in code.
Проверьте логин и код от администратора.|Логин мен әкімші берген кодты тексеріңіз.|Check your username and the code from your administrator.
Удалить аккаунт|Аккаунтты жою|Delete account
Удалить аккаунт студента?|Студенттің аккаунтын жою керек пе?|Delete student account?
Портфолио и все файлы студента будут удалены безвозвратно.|Студенттің портфолиосы мен барлық файлы біржола жойылады.|The student’s portfolio and all their files will be permanently deleted.
Ссылки на портфолио перестанут работать. Все сеансы студента завершатся.|Портфолио сілтемелері жарамсыз болады. Студенттің барлық сеансы аяқталады.|Portfolio links will stop working. The student will be signed out on every device.
Для подтверждения введите логин студента|Растау үшін студенттің логинін енгізіңіз|Enter the student’s username to confirm
Логин не совпадает. Проверьте регистр и пробелы.|Логин сәйкес келмейді. Бас және кіші әріптерді, бос орындарды тексеріңіз.|The username does not match. Check capitalization and spaces.
Удалить навсегда|Біржола жою|Delete permanently
Аккаунт студента удалён|Студенттің аккаунты жойылды|Student account deleted
`);
section(`
Введите свой пароль. Если получили код от администратора, выберите «Первый вход».|Құпиясөзіңізді енгізіңіз. Әкімшіден код алсаңыз, «Алғашқы кіру» қойындысын таңдаңыз.|Enter your password. If you received a code from your administrator, select First sign-in.
Введите логин и одноразовый код от администратора. Пароль можно задать в профиле.|Логиніңізді және әкімші берген бір реттік кодты енгізіңіз. Құпиясөзді профильде орнатуға болады.|Enter your username and the one-time code from your administrator. You can set a password in your profile.
Во вкладке «Первый вход» введите логин и одноразовый код от администратора. Нажмите «Войти».|«Алғашқы кіру» қойындысында логиніңізді және әкімші берген бір реттік кодты енгізіңіз. «Кіру» түймесін басыңыз.|On the First sign-in tab, enter your username and the one-time code from your administrator. Select Sign in.
В профиле нажмите «Задать пароль». В следующий раз войдите с этим паролем на вкладке «Вход».|Профильде «Құпиясөз орнату» түймесін басыңыз. Келесі жолы «Кіру» қойындысында осы құпиясөзді пайдаланыңыз.|Select Set password in your profile. Next time, use this password on the Sign in tab.
Текущий пароль или код перестанет действовать. Студент войдёт по новому коду и задаст пароль в профиле.|Қазіргі құпиясөз немесе код жарамсыз болады. Студент жаңа кодпен кіріп, профильде құпиясөз орнатады.|The current password or code will stop working. The student can sign in with the new code and set a password in their profile.
Задать пароль|Құпиясөз орнату|Set password
Код уже использован. Задайте пароль для следующего входа.|Код қолданылды. Келесі жолы кіру үшін құпиясөз орнатыңыз.|You’ve used your one-time code. Set a password for your next sign-in.
Пароль сохранён|Құпиясөз сақталды|Password saved
Выйти без пароля?|Құпиясөз орнатпай шығасыз ба?|Sign out without setting a password?
Код уже использован. Для следующего входа потребуется новый код от администратора.|Код қолданылды. Келесі жолы кіру үшін әкімшіден жаңа код алуыңыз керек.|You’ve used your one-time code. You’ll need a new code from your administrator to sign in again.
Код уже использован. Для следующего входа потребуется новый код от администратора. Несохранённые изменения будут потеряны.|Код қолданылды. Келесі жолы кіру үшін әкімшіден жаңа код алуыңыз керек. Сақталмаған өзгерістер жоғалады.|You’ve used your one-time code. You’ll need a new code from your administrator to sign in again. Any unsaved changes will be lost.
Код от администратора|Әкімші берген код|Code from administrator
Проверьте логин и пароль. Для кода выберите «Первый вход».|Логин мен құпиясөзді тексеріңіз. Кодты енгізу үшін «Алғашқы кіру» қойындысын таңдаңыз.|Check your username and password. To use a code, select First sign-in.
Текущий пароль|Қазіргі құпиясөз|Current password
`);
