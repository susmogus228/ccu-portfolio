// CCU public programme catalogue. Use strings to retain leading zeroes.
// Source and differences between the published lists: docs/programs.md.
export const PROGRAMS = [
  { code: '04140100', ru: 'Маркетинг', kk: 'Маркетинг', en: 'Marketing' },
  { code: '04130100', ru: 'Менеджмент', kk: 'Менеджмент', en: 'Management' },
  { code: '04110100', ru: 'Учет и аудит', kk: 'Есеп және аудит', en: 'Accounting and auditing' },
  { code: '10130100', ru: 'Гостиничный бизнес', kk: 'Қонақ үй бизнесі', en: 'Hotel management' },
  { code: '10150100', ru: 'Туризм', kk: 'Туризм', en: 'Tourism' },
  { code: '04210100', ru: 'Правоведение', kk: 'Құқықтану', en: 'Law' },
  { code: '02310100', ru: 'Переводческое дело', kk: 'Аударма ісі', en: 'Translation studies' },
  { code: '06130100', ru: 'Программное обеспечение', kk: 'Бағдарламалық қамтамасыз ету', en: 'Software' }
];

export const availableTo = (type,code) =>
  !!type && type.active !== false && (!type.programCodes?.length || type.programCodes.includes(code));
