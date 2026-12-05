'use strict';

const MINISTRY_SITE = window.MAKS_SITE === 'ministry';
document.title = MINISTRY_SITE
  ? 'Министерство образования — портал доступа'
  : 'МАКСимальный Уровень';

const SUBJECTS = [];
const emptyDB = () => ({
  users: [],
  tasks: [],
  submissions: [],
  notifications: [],
  exchanges: [],
  ledger: [],
});
let db = emptyDB(),
  session = null,
  revision = 0,
  admin = null,
  syncing = false,
  committing = false;
let refreshTask = null,
  avatarBusy = false,
  sessionGeneration = 0;
async function api(path, body) {
  const protectedWrite =
    body !== undefined &&
    [
      'commit',
      'tasks/update',
      'ministry/import',
      'ministry/reissue',
      'packages/send',
      'packages/distribute',
    ].includes(path);
  const signature = protectedWrite ? path + ':' + JSON.stringify(body) : '';
  if (protectedWrite) {
    if (!pendingRequestKeys.has(signature)) {
      if (pendingRequestKeys.size >= 20)
        pendingRequestKeys.delete(pendingRequestKeys.keys().next().value);
      pendingRequestKeys.set(signature, crypto.randomUUID());
    }
    body = { ...body, requestId: pendingRequestKeys.get(signature) };
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch((window.MAKS_API_BASE || '/api/') + path, {
        method: body === undefined ? 'GET' : 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Maks-Request': '1',
          ...(window.self !== window.top ? { 'X-Maks-Embedded': '1' } : {}),
          ...(location.hostname.endsWith('.serveousercontent.com')
            ? { 'serveo-skip-browser-warning': 'true' }
            : {}),
        },
        signal: controller.signal,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      let payload;
      try {
        payload = await response.json();
      } catch {
        const error = new Error(
          'Сервер временно недоступен. Изменения не подтверждены. Повторите подключение.'
        );
        error.status = 503;
        throw error;
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload))
        throw new Error('Сервер вернул некорректный ответ. Повторите попытку.');
      connectionState(true);
      if (!response.ok) {
        const error = new Error(payload.error || 'Ошибка сервера');
        error.status = response.status;
        throw error;
      }
      if (protectedWrite) pendingRequestKeys.delete(signature);
      return payload;
    } catch (error) {
      const unavailable =
        error.name === 'AbortError' || error instanceof TypeError || error.status >= 500;
      if (unavailable) connectionState(false);
      if (unavailable && attempt === 0 && (body === undefined || protectedWrite)) continue;
      if (error.name === 'AbortError')
        throw new Error(
          'Сервер не ответил вовремя. Результат нужно уточнить после восстановления связи; черновик сохранён.'
        );
      if (error instanceof TypeError)
        throw new Error(
          'Нет связи с сервером. Изменения не подтверждены. Текст черновика сохранён.'
        );
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
function acceptState(state) {
  if (state.config?.subjects) SUBJECTS.splice(0, SUBJECTS.length, ...state.config.subjects);
  db = state.db;
  revision = state.revision;
  admin = state.admin || null;
  session = { userId: state.userId };
}
function backgroundRefreshDeferred() {
  return modal.open || ['create', 'ministryUpload'].includes(page()) || photoBusy;
}

function refreshFromServer(force = false) {
  if (committing || processing || avatarBusy || (!force && !session)) return Promise.resolve();
  if (refreshTask) return refreshTask;
  const generation = sessionGeneration;
  syncing = true;
  refreshTask = (async () => {
    try {
      if (session && !force) {
        const version = await api('revision');
        if (version.revision === revision) return;
        if (backgroundRefreshDeferred()) return;
      }
      if (generation !== sessionGeneration || committing || processing || avatarBusy) return;
      const state = await api('state');
      if (generation !== sessionGeneration || committing || processing || avatarBusy) return;
      if (force || !session || state.revision !== revision) {
        if (!force && backgroundRefreshDeferred()) return;
        acceptState(state);
        render();
      }
    } catch (error) {
      if (error.status === 401) {
        if (session && generation === sessionGeneration) {
          session = null;
          db = emptyDB();
          admin = null;
          closeModal();
          render();
        }
      } else if (force) toast(error.message);
    } finally {
      syncing = false;
      refreshTask = null;
    }
  })();
  return refreshTask;
}
let peopleRole = 'teacher';
let taskTab = 'available',
  ratingScope = 'class',
  search = '',
  subjectFilter = 'Все предметы';
let loginRole = MINISTRY_SITE ? 'ministry' : 'student',
  processing = false,
  rewardOpen = false;

let pendingPhotos = [],
  photoBusy = false;
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const uid = () => crypto.randomUUID();
const currentUser = () => db.users.find((user) => user.id === session?.userId);
const isMinistry = () => currentUser()?.role === 'ministry';
const isDirector = () => currentUser()?.role === 'director';
const isTeacher = () => currentUser()?.role === 'teacher';
const page = () => location.hash.slice(1).split('?')[0] || 'home';
const dateLabel = (value) =>
  new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
const today = () => new Date().toLocaleDateString('en-CA');
const classKey = (value) =>
  String(value || '')
    .toLocaleLowerCase('ru-RU')
    .replace(/[\s«»"'-]/g, '');
const schoolKey = (value) =>
  String(value || '')
    .trim()
    .toLocaleLowerCase('ru-RU');
const grade = (value) => String(value || '').match(/^\s*(\d{1,2})/)?.[1] || '';
const sameSchool = (a, b) => schoolKey(a.school) === schoolKey(b.school);
const levelName = (points) => (points >= 120 ? 'Лидер' : points >= 60 ? 'Активный' : 'Новичок');
const givenName = (user) => {
  const parts = (user?.name || '').trim().split(/\s+/);
  return parts[1] || parts[0] || '';
};
const balance = (userId) =>
  db.ledger.filter((row) => row.userId === userId).reduce((sum, row) => sum + row.amount, 0);
const experience = (userId) =>
  db.ledger
    .filter((row) => row.userId === userId && row.amount > 0)
    .reduce((sum, row) => sum + row.amount, 0);
const visibleTo = (task, user) =>
  user?.role === 'student' &&
  sameSchool(task, user) &&
  (task.targetType === 'student'
    ? task.target === user.id
    : task.targetType === 'class'
      ? classKey(task.target) === classKey(user.className)
      : grade(task.target) !== '' && grade(task.target) === grade(user.className));
const myTasks = () =>
  db.tasks.filter((task) =>
    isTeacher() ? task.teacherId === currentUser().id : visibleTo(task, currentUser())
  );
const mySubmission = (taskId) =>
  db.submissions.find((row) => row.taskId === taskId && row.userId === currentUser()?.id);
const taskStatus = (task) => {
  const row = mySubmission(task.id);
  return row?.status === 'rejected' && row.reviewOutcome === 'rejected'
    ? 'declined'
    : row?.status || 'available';
};
const statusText = {
  available: 'Доступно',
  pending: 'На проверке',
  approved: 'Выполнено',
  rejected: 'Нужна доработка',
  declined: 'Отклонено',
  revision: 'На доработке',
};
const students = () =>
  db.users.filter((user) => user.role === 'student' && sameSchool(user, currentUser()));
const myNotifications = () =>
  db.notifications
    .filter((row) => row.userId === currentUser()?.id)
    .sort((a, b) => b.createdAt - a.createdAt);

async function mutate(change) {
  if (refreshTask) await refreshTask;
  if (committing) throw new Error('Дождитесь сохранения предыдущего действия');
  committing = true;
  let before;
  try {
    acceptState(await api('state'));
    before = structuredClone(db);
    const result = change(db);
    const changes = {};
    for (const table of Object.keys(emptyDB())) {
      const originals = new Map(before[table].map((row) => [row.id, JSON.stringify(row)]));
      const rows = db[table].filter((row) => originals.get(row.id) !== JSON.stringify(row));
      if (rows.length) changes[table] = rows;
    }
    acceptState(await api('commit', { revision, changes }));
    return result;
  } catch (error) {
    if (before) db = before;
    if (error.status === 409) {
      try {
        acceptState(await api('state'));
      } catch {}
    }
    throw error;
  } finally {
    committing = false;
  }
}
function notify(userId, type, title, text, target, eventId) {
  if (db.notifications.some((row) => row.userId === userId && row.eventId === eventId)) return;
  db.notifications.push({
    id: uid(),
    userId,
    type,
    title,
    text,
    target,
    eventId,
    createdAt: Date.now(),
    read: false,
    celebrated: false,
  });
}
function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 3600);
}
function go(target, tab) {
  if (tab) {
    taskTab = tab;
    if (target === 'tasks') {
      search = '';
      subjectFilter = 'Все предметы';
    }
  }
  if (location.hash.slice(1) === target) render();
  else location.hash = target;
  window.scrollTo(0, 0);
}
function openSubjectTasks(subject) {
  taskTab = 'available';
  search = '';
  subjectFilter = subject;
  go('tasks');
}
function empty(title, description = '') {
  return `<div class="empty"><span class="empty-symbol">✧</span><h3>${esc(title)}</h3><p>${esc(description)}</p></div>`;
}
const AVATAR_PRESETS = {
  orbit: 'Орбита',
  ember: 'Искра',
  mint: 'Мята',
  berry: 'Ягода',
  moon: 'Луна',
  sky: 'Облако',
};
function avatarPreset(value) {
  const id = value?.startsWith('preset:') ? value.slice(7) : '';
  return Object.hasOwn(AVATAR_PRESETS, id) ? id : '';
}
function avatarFace(id) {
  return `<span class="avatar-face" data-avatar-face="${id}" aria-hidden="true"><span></span></span>`;
}
function avatar(user, extra = '') {
  const initials = (user?.name || '')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('');
  const value = user?.avatar;
  const preset = avatarPreset(value);
  const photo = value && /^(data:image\/(jpeg|png|webp);base64,|\/api\/media\/avatar\/)/.test(value);
  return `<span class="avatar portrait initial-avatar ${extra}">${preset ? avatarFace(preset) : photo ? `<img src="${esc(value)}" alt="Аватар: ${esc(user.name)}">` : esc(initials) || '♙'}</span>`;
}
const IMAGE_UPLOAD_ACCEPT = 'image/jpeg,image/png,image/webp';

function fileUpload(id, title, details, options = {}) {
  const { accept = IMAGE_UPLOAD_ACCEPT, multiple = false, required = false } = options;
  return `<div class="file-upload">
    <label class="file-upload-drop" for="${id}">
      <span class="file-upload-icon" aria-hidden="true">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6"/></svg>
      </span>
      <span class="file-upload-copy"><strong id="${id}-title">${title}</strong><small id="${id}-details">${details}</small></span>
      <span class="file-upload-action" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 18V6m-5 5 5-5 5 5"/></svg>
      </span>
      <input id="${id}" type="file" accept="${accept}" ${multiple ? 'multiple' : ''} ${required ? 'required' : ''}
        aria-labelledby="${id}-title" aria-describedby="${id}-details ${id}-status">
    </label>
    <p class="file-upload-status" id="${id}-status" aria-live="polite"></p>
  </div>`;
}

function fileUploadStatus(input, state, message) {
  const uploader = input?.closest('.file-upload');
  if (!uploader) return;
  uploader.dataset.uploadState = state;
  $('.file-upload-status', uploader).textContent = message;
}

function bindFileUpload(input, onFiles) {
  if (!input) return;
  const drop = input.closest('.file-upload-drop');
  input.addEventListener('change', () => onFiles([...input.files]));
  drop.addEventListener('dragover', (event) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    const disabled = input.matches(':disabled');
    event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
    if (!disabled) drop.classList.add('is-dragging');
  });
  drop.addEventListener('dragleave', (event) => {
    if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dragging');
  });
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('is-dragging');
    if (input.matches(':disabled')) return;
    const files = event.dataTransfer.files;
    if (!files.length) return;
    if (!input.multiple && files.length > 1) {
      fileUploadStatus(input, 'error', 'Перетащите только один файл.');
      return;
    }
    input.files = files;
    onFiles([...files]);
  });
}

function avatarEditor(user) {
  const selected = avatarPreset(user.avatar);
  return `<fieldset class="profile-avatar-editor">
    <legend>Аватар</legend>
    <div class="avatar-options" role="group" aria-label="Готовые аватары">
      ${Object.entries(AVATAR_PRESETS).map(([id, label]) => `
        <button type="button" data-avatar-preset="${id}" aria-pressed="${id === selected}">
          ${avatarFace(id)}<span class="avatar-option-name">${label}</span>
        </button>`).join('')}
    </div>
    <div class="profile-avatar-actions">
      ${fileUpload('avatar-upload', 'Загрузить своё фото', 'JPG, PNG, WebP · до 8 МБ')}
      ${user.avatar ? `<button type="button" id="remove-avatar" class="profile-photo-reset">Вернуть инициалы</button>` : ''}
    </div>
    <p class="avatar-edit-message" aria-live="polite"></p>
  </fieldset>`;
}
function heading(title, subtitle, action = '') {
  return `<div class="heading"><div><h1>${title}</h1><p class="subtitle">${subtitle}</p></div>${action}</div>`;
}
function documentSymbol() {
  return '<img class="document-symbol subject-symbol subject-symbol--line" src="/assets/document.png" width="30" height="30" alt="" aria-hidden="true">';
}
function renderBalance(value, clickable = false) {
  const contents = `<span class="balance-label">Текущий баланс</span><strong class="balance-number">${value}</strong><span class="balance-unit">баллов</span>`;
  return clickable
    ? `<button type="button" class="balance-display" data-go="exchange">${contents}</button>`
    : `<div class="balance-display exchange-balance">${contents}</div>`;
}

function metric(icon, tone, label, value, target = '', tab = '') {
  return `<button class="card metric metric-button" ${target ? `data-go="${target}" data-task-tab="${tab}"` : ''}><span class="tile ${tone}">${icon}</span><span><small>${label}</small><strong>${value}</strong></span>${target ? '<span class="metric-arrow"><svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M5,19L19,5M5,5H19V19></path></svg></span>' : ''}</button>`;
}
const SUBJECT_ICONS = {
  'Математика': ['math', 'line'],
  'Алгебра': ['math', 'line'],
  'Геометрия': ['math', 'line'],
  'Вероятность и статистика': ['math', 'line'],
  'Русский язык': ['russian', 'color'],
  'Родный язык': ['russian', 'color'],
  'Литература': ['literature', 'color'],
  'Родная литература': ['literature', 'color'],
  'География': ['geography', 'color'],
  'История': ['history', 'color'],
  'Информатика': ['informatics', 'color'],
  'Биология': ['biology', 'line'],
  'Физика': ['physics', 'line'],
  'Химия': ['chemistry', 'line'],
  'Иностранный язык': ['languages', 'line'],
  'Второй иностранный язык': ['languages', 'line'],
  'Обществознание': ['social-studies', 'line'],
  'Основы духовно-нравственной культуры народов России': ['culture', 'color'],
  'Труд (технология)': ['technology', 'line'],
  'Музыка': ['music', 'line'],
  'Изобразительное искусство': ['art', 'line'],
  'Физическая культура': ['sports', 'line'],
  'Основы безопасности и защиты Родины': ['safety', 'line'],
};
const SUBJECT_PHOTO_VARIANTS = {
  'Алгебра': 'algebra',
  'Геометрия': 'geometry',
  'Вероятность и статистика': 'statistics',
  'Родный язык': 'native-language',
  'Родная литература': 'native-literature',
  'Второй иностранный язык': 'second-language',
};
function subjectPhotoStyle(subject) {
  const photo = SUBJECT_PHOTO_VARIANTS[subject] || SUBJECT_ICONS[subject]?.[0] || 'school';
  return `style="--subject-photo:url('/assets/subject-${photo}.webp')"`;
}
function subjectSymbol(subject) {
  const icon = SUBJECT_ICONS[subject];
  return icon
    ? `<img class="subject-symbol subject-symbol--${icon[1]}" src="/assets/${icon[0]}.png" width="36" height="36" alt="" aria-hidden="true">`
    : documentSymbol();
}
function revisionSymbol() {
  return '<svg class="status-symbol" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6H7a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-2M13 5l3-3 4 4-3 3-7 7-4 1 1-4Z"/></svg>';
}
function notificationSymbol(row) {
  if (row.type === 'level')
    return '<img class="subject-symbol" src="/assets/hero-medal.png" width="32" height="32" alt="" aria-hidden="true">';
  const [kind, id] = (row.eventId || '').split(':');
  const submission = db.submissions.find((item) => item.id === (row.submissionId || id));
  const task = db.tasks.find((item) => item.id === (kind === 'task' ? id : submission?.taskId));
  const request = db.exchanges.find((item) => item.id === id);
  const subject = task?.subject || request?.subject || (SUBJECT_ICONS[row.text] ? row.text : '');
  if (row.type === 'revision') {
    const icon = row.title.includes('отклон') ? navIcon('close') : revisionSymbol();
    return subject ? `${subjectSymbol(subject)}<span class="notification-status">${icon}</span>` : icon;
  }
  if (subject) return subjectSymbol(subject);
  return navIcon(
    row.type.startsWith('exchange') ? 'exchange' : row.type === 'reward' ? 'tasks' : 'reports'
  );
}
function taskRow(task) {
  const status = taskStatus(task);
  const pending = db.submissions.filter(
    (row) => row.taskId === task.id && row.status === 'pending'
  );
  return `<article class="task subject-photo" ${subjectPhotoStyle(task.subject)}><div class="task-body"><h3><button class="link task-name" data-detail="${task.id}">${esc(task.title)}</button></h3><div class="meta"><span class="pill">${esc(task.subject)}</span><span class="points">✦ +${task.points} баллов</span><span>до ${dateLabel(task.deadline)}</span></div></div>${isTeacher() ? `<span class="pill">${task.archived ? 'В архиве' : pending.length ? `${pending.length} на проверке` : 'Опубликовано'}</span>${taskTools(task)}` : `<button class="btn ${status === 'available' || status === 'rejected' ? 'soft' : 'outline'}" data-detail="${task.id}">${status === 'available' ? 'Выполнить <svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M5,19L19,5M5,5H19V19></path></svg>' : statusText[status]}</button>`}</article>`;
}
function closeModal() {
  const clearCode = modal.classList.contains('credential-sheet');
  modal.close();
  if (clearCode) modal.innerHTML = '';
  modal.className = '';
  rewardOpen = false;
}
function showModal(content, className = '', titleId = '') {
  if (titleId) modal.setAttribute('aria-labelledby', titleId);
  else modal.removeAttribute('aria-labelledby');
  modal.className = className;
  modal.innerHTML = content;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $$('[data-close]', modal).forEach((button) => (button.onclick = closeModal));
}

function navIcon(name) {
  name =
    {
      directorInbox: 'reports',
      directorTeachers: 'people',
      directorStudents: 'people',
      ministryUpload: 'subjects',
      ministryPackages: 'reports',
      ministryAccounts: 'people',
    }[name] || name;
  const paths = {
    exchange: '<path d="M20 4v7h-7M4 20v-7h7M5.4 7a8 8 0 0 1 13-2L20 7M4 17l1.6 2a8 8 0 0 0 13-2"/>',
    exchangeDock: '<path d="M13.8 21.65c-6.02 1.09-11.75-3.55-11.75-9.68 0-2.95 1.43-5.64 5.08-7.72M2.45 4.25h4.68v4.81M10.2 2.35c6.02-1.09 11.75 3.55 11.75 9.68 0 2.95-1.43 5.64-5.08 7.72m4.68 0h-4.68v-4.81"/>',
    home: '<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3Z"/>',
    tasks:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6m-9 7 3 3 5-6"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 6v7l4 2"/>',
    subjects:
      '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 3h6v5H9zM9 12h2m3 0h1m-6 4h6"/>',
    rating: '<path d="M5 20V10M12 20V4M19 20v-7" stroke-width="4"/>',
    stats: '<path d="M4 20h16M6 16V9m6 7V4m6 12v-5"/>',
    reports: '<path d="M6 3h9l4 4v14H6ZM14 3v6h5M9 13h7m-7 4h7"/>',
    people:
      '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>',
    school: '<path d="M3 10 12 4l9 6v10H3zM9 20v-7h6v7M12 8v1"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  };
  return (
    `<svg${name === 'exchangeDock' ? ' class="dock-exchange-glyph"' : ''} width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    (paths[name] || paths.profile) +
    '</svg>'
  );
}

const AWARDS = [
  {
    id: 'first-task',
    kind: 'tasks',
    threshold: 1,
    title: 'Первый шаг',
    description: 'Первое задание подтверждено учителем.',
    icon: '🌱',
  },
  {
    id: 'five-tasks',
    kind: 'tasks',
    threshold: 5,
    title: 'В ритме школы',
    description: 'Выполнено 5 заданий.',
    icon: '✦',
  },
  {
    id: 'ten-tasks',
    kind: 'tasks',
    threshold: 10,
    title: 'Десятка достижений',
    description: 'Выполнено 10 заданий.',
    icon: '🎯',
  },
  {
    id: 'level-active',
    kind: 'level',
    threshold: 60,
    title: 'Активный',
    description: 'Достигнут второй уровень — 60 баллов опыта.',
    icon: '⚡',
  },
  {
    id: 'level-leader',
    kind: 'level',
    threshold: 120,
    title: 'Лидер',
    description: 'Достигнут третий уровень — 120 баллов опыта.',
    icon: '🏆',
  },
];
function earnedAchievements(user) {
  if (user?.role !== 'student') return [];
  const saved = new Map((user.achievements || []).map((award) => [award.id, award]));
  const entries = db.ledger
    .filter((row) => row.userId === user.id && row.amount > 0)
    .sort((a, b) => a.createdAt - b.createdAt);
  const completed = db.submissions
    .filter((row) => row.userId === user.id && row.status === 'approved')
    .sort((a, b) => a.checkedAt - b.checkedAt);
  for (const award of AWARDS) {
    if (saved.has(award.id)) continue;
    let earnedAt = null;
    if (award.kind === 'tasks' && completed.length >= award.threshold)
      earnedAt = completed[award.threshold - 1].checkedAt;
    if (award.kind === 'level') {
      let total = 0;
      for (const entry of entries) {
        total += entry.amount;
        if (total >= award.threshold) {
          earnedAt = entry.createdAt;
          break;
        }
      }
    }
    if (earnedAt) saved.set(award.id, { ...award, earnedAt });
  }
  return [...saved.values()].map((award) => ({
    ...award,
    description: AWARDS.find((item) => item.id === award.id)?.description || award.description,
  }));
}
function recordAchievements(userId, submissionId, checkedAt) {
  const user = db.users.find((row) => row.id === userId);
  const previous = new Set((user.achievements || []).map((award) => award.id));
  const awards = earnedAchievements(user);
  user.achievements = awards;
  const awardedPoints =
    db.ledger.find((row) => row.eventId === `approved:${submissionId}`)?.amount || 0;
  const priorExperience = experience(userId) - awardedPoints;
  for (const award of awards.filter(
    (award) =>
      award.kind === 'level' && !previous.has(award.id) && priorExperience < award.threshold
  )) {
    const eventId = `level:${userId}:${award.id}`;
    notify(
      userId,
      'level',
      'Новый уровень!',
      `Поздравляем! Ты достиг(ла) уровня «${award.title}».`,
      'profile',
      eventId
    );
    const notice = db.notifications.find((row) => row.userId === userId && row.eventId === eventId);
    if (notice)
      Object.assign(notice, {
        levelTitle: award.title,
        levelThreshold: award.threshold,
        submissionId,
        createdAt: checkedAt,
      });
  }
}

function showLogin() {
  document.body.classList.add('signed-out');
  const screen = $('#auth-screen');
  screen.hidden = false;
  if (MINISTRY_SITE) loginRole = 'ministry';
  const ministry = MINISTRY_SITE;
  const director = loginRole === 'director' || ministry;
  const title = ministry
    ? 'Вход в ведомственный портал'
    : director
      ? 'Вход директора'
      : loginRole === 'teacher'
        ? 'Вход учителя'
        : 'Вход ученика';
  document.title = title + ' — МАКСимальный уровень';
  const brand = ministry ? 'Министерство образования' : 'МАКСимальный уровень';
  const hint = ministry || director
    ? 'Если доступ потерян, обратитесь к администратору платформы.'
    : 'Если у вас нет кода или он потерян, обратитесь к директору школы.';
  const roles = [['student', 'Ученик'], ['teacher', 'Учитель'], ['director', 'Директор']];
  const demoEntry = !director && loginRole === 'student' &&
    location.origin === 'https://maksimalny-uroven-30d.alwaysdata.net';
  $('#auth-content', screen).innerHTML = `
    <div class="portal-login">
      <div class="login-brand">
        <img src="/favicon.svg" width="54" height="54" alt="">
        <span>${brand}</span>
      </div>
      <h1>${title}</h1>
      <p class="login-instruction">${director ? 'Введите персональный код вашего кабинета.' : 'Используйте ФИО и персональный код для входа.'}</p>
      ${ministry ? '' : `
        <div class="login-roles" role="group" aria-label="Роль для входа">
          ${roles.map(([role, label]) => `
            <button type="button" data-login-role="${role}" aria-pressed="${loginRole === role}">${label}</button>
          `).join('')}
        </div>`}
      <form id="platform-login-form">
        ${director ? '' : `
          <div class="login-field">
            <label for="login-name">ФИО</label>
            <input id="login-name" name="name" maxlength="80" required autocomplete="username" placeholder="Фамилия, имя и отчество">
          </div>`}
        <div class="login-field">
          <label for="access-code">${director ? 'Код кабинета' : 'Код доступа'}</label>
          <div class="login-code">
            <input id="access-code" name="code" type="password" minlength="6" maxlength="128" required autocomplete="off"
              spellcheck="false" autocapitalize="off" placeholder="Введите выданный код">
            <button type="button" id="toggle-code" aria-label="Показать код" aria-controls="access-code" aria-pressed="false">${navIcon('eye')}</button>
          </div>
        </div>
        <p class="login-error" id="login-error" role="alert"></p>
        <button class="login-submit" type="submit">Войти ${director ? 'в кабинет' : 'на платформу'} ${navIcon('chevron')}</button>
        ${demoEntry ? `<button class="login-demo" type="submit" id="login-demo" formnovalidate>
          <strong>Открыть демо-кабинет</strong>
          <span>Демонстрационный Алексей Андреевич</span>
        </button>` : ''}
      </form>
      <p class="login-help">${hint}</p>
    </div>`;
  $$('[data-login-role]', screen).forEach((button) => {
    button.onclick = () => {
      if (loginRole === button.dataset.loginRole) return;
      const name = $('#login-name', screen)?.value;
      loginRole = button.dataset.loginRole;
      showLogin();
      if (name && $('#login-name', screen)) $('#login-name', screen).value = name;
      $(`[data-login-role="${loginRole}"]`, screen)?.focus({ preventScroll: true });
    };
  });
  $('#toggle-code').onclick = () => {
    const input = $('#access-code'),
      button = $('#toggle-code');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-label', visible ? 'Скрыть код' : 'Показать код');
    button.setAttribute('aria-pressed', String(visible));
  };
  $('#platform-login-form').onsubmit = async (event) => {
    event.preventDefault();
    if (processing) return;
    const demo = demoEntry && event.submitter?.id === 'login-demo';
    const fields = demo
      ? { name: 'Демонстрационный Алексей Андреевич', code: 'STD-2AEF2FA1E4-QY8hbWqGdDrRF4Oz9dV_wo5X' }
      : Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]));
    processing = true;
    const submit = event.submitter || $('button[type="submit"]', event.currentTarget);
    const originalLabel = submit.innerHTML;
    const buttons = $$('[data-login-role], #platform-login-form button[type="submit"]', screen);
    buttons.forEach((button) => (button.disabled = true));
    submit.textContent = 'Входим…';
    $('#login-error').textContent = '';
    try {
      const state = await api('login', { ...fields, role: loginRole });
      try {
        await api('revision');
      } catch (error) {
        if (error.status === 401) throw new Error(
          'Браузер не сохранил сеанс входа. Обновите браузер или откройте платформу в отдельной вкладке.'
        );
        throw error;
      }
      sessionGeneration++;
      acceptState(state);
      go('home');
    } catch (error) {
      $('#login-error').textContent =
        error instanceof TypeError
          ? 'Не удалось связаться с платформой. Проверьте подключение и повторите вход.'
          : error.message;
    } finally {
      processing = false;
      submit.innerHTML = originalLabel;
      buttons.forEach((button) => (button.disabled = false));
    }
  };
}

async function logout() {
  try {
    await api('logout', {});
  } catch (error) {
    toast(error.message);
    return;
  }
  sessionGeneration++;
  session = null;
  db = emptyDB();
  closeModal();
  loginRole = MINISTRY_SITE ? 'ministry' : 'student';
  admin = null;
  taskTab = 'available';
  subjectFilter = 'Все предметы';
  search = '';
  peopleRole = 'teacher';
  go('login');
}

function home() {
  const user = currentUser();
  if (isTeacher()) return teacherHome();
  const done = db.submissions.filter(
    (row) => row.userId === user.id && row.status === 'approved'
  ).length;
  const points = experience(user.id);
  const rank = ranking('class').findIndex(({ person }) => person.id === user.id) + 1;
  return (
    heading(`Привет, ${esc(givenName(user))}!`, 'Новый день — новые возможности.') +
    `${studentMotivation()}<div class="metrics student-metrics">${renderBalance(balance(user.id), true)}${metric('✓', 'green', 'Выполненные задания', done, 'tasks', 'completed')}${metric('<svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M5,19L19,5M5,5H19V19></path></svg>', '', 'Место в классе', points > 0 ? rank : '—', 'rating')}</div><div class="columns"><section class="card"><div class="cardhead"><h2>Твои задания</h2><button class="link" data-go="tasks">Смотреть все <svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M4,12H20M14,6L20,12L14,18></path></svg></button></div><div class="student-home-task-list">${
      myTasks()
        .filter((task) => !task.archived && taskStatus(task) !== 'approved')
        .slice(0, 3)
        .map(taskRow)
        .join('') ||
      empty('Заданий пока нет', 'Они появятся, когда учитель опубликует задание для тебя.')
    }</div></section>${studentLevelProgress(points)}</div>`
  );
}
function teacherHome() {
  const tasks = myTasks();
  const pending = db.submissions.filter(
    (row) => row.status === 'pending' && tasks.some((task) => task.id === row.taskId)
  );
  return (
    heading(
      'Кабинет учителя',
      'Замечайте инициативу. Поддерживайте достижения.',
      '<button class="btn" data-go="create">+ Создать задание</button>'
    ) +
    `<div class="metrics">${metric('♙', 'green', 'Учеников школы', students().length)}${metric(documentSymbol(), '', 'Опубликовано заданий', tasks.length, 'tasks')}${metric('◷', 'gold', 'Ожидают проверки', pending.length, 'tasks', 'pending')}</div><section class="card"><div class="cardhead"><h2>Работы на проверке</h2><button class="link" data-go="tasks" data-task-tab="pending">Все работы <svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M4,12H20M14,6L20,12L14,18></path></svg></button></div>${pending.map((row) => reviewRow(row)).join('') || empty('Новых работ пока нет', 'Здесь появятся отзывы и фотографии учеников.')}</section>${exchangeRequests()}`
  );
}
function reviewRow(submission, pending = true) {
  const task = db.tasks.find((row) => row.id === submission.taskId),
    user = db.users.find((row) => row.id === submission.userId);
  return `<article class="task subject-photo" ${subjectPhotoStyle(task?.subject)}><div class="task-body"><h3>${esc(task?.title)}</h3><span class="meta">${esc(user?.name)}${pending ? ` · ${esc(user?.className)} · ${dateLabel(submission.createdAt)}` : ''}</span></div><button class="btn ${pending ? 'soft' : 'outline'}" data-review="${submission.id}">${pending ? 'Проверить' : 'Посмотреть работу'}</button></article>`;
}
function tasks() {
  const teacher = isTeacher();
  let tasks = myTasks().filter(
    (task) =>
      (subjectFilter === 'Все предметы' || task.subject === subjectFilter) &&
      task.title.toLocaleLowerCase('ru-RU').includes(search.toLocaleLowerCase('ru-RU'))
  );
  const tabs = teacher
    ? [
        ['available', 'Опубликованные'],
        ['pending', 'На проверке'],
        ['revision', 'На доработке'],
        ['declined', 'Отклонённые'],
        ['completed', 'Подтверждённые'],
        ['archived', 'Архив'],
      ]
    : [
        ['available', 'Доступные'],
        ['revision', 'На доработке'],
        ['pending', 'На проверке'],
        ['completed', 'Выполненные задания'],
        ['declined', 'Отклонённые'],
      ];
  tasks = tasks.filter((task) =>
    taskTab === 'archived' ? task.archived : taskTab === 'available' ? !task.archived : true
  );
  if (teacher && (taskClassChoice || taskLearnerChoice))
    tasks = tasks.filter((task) =>
      students().some((user) => visibleTo(task, user) && matchingLearner({ userId: user.id }))
    );
  let content;
  if (teacher && !['available', 'archived'].includes(taskTab)) {
    content = db.submissions
      .filter(
        (row) =>
          tasks.some((task) => task.id === row.taskId) &&
          matchingLearner(row) &&
          (taskTab === 'pending'
            ? row.status === 'pending'
            : taskTab === 'revision'
              ? row.status === 'rejected' && row.reviewOutcome !== 'rejected'
              : taskTab === 'declined'
                ? row.status === 'rejected' && row.reviewOutcome === 'rejected'
                : row.status === 'approved')
      )
      .map((row) => reviewRow(row, taskTab === 'pending'))
      .join('');
  } else {
    if (!teacher)
      tasks = tasks.filter((task) =>
        taskTab === 'completed'
          ? taskStatus(task) === 'approved'
          : taskTab === 'pending'
            ? taskStatus(task) === 'pending'
            : taskTab === 'declined'
              ? taskStatus(task) === 'declined'
              : taskTab === 'revision'
                ? taskStatus(task) === 'rejected'
                : taskStatus(task) === 'available'
      );
    content = tasks.map(taskRow).join('');
  }
  return (
    heading(
      'Задания',
      teacher
        ? 'Публикуйте задания и проверяйте результаты.'
        : 'От полезного действия к новому достижению.',
      teacher ? '<button class="btn" data-go="create">+ Создать задание</button>' : ''
    ) +
    `<div class="tabs portal-segments" data-segments="tasks" role="group" aria-label="Статус задания"><span class="segment-indicator" aria-hidden="true"></span>${tabs.map(([value, label]) => `<button type="button" data-tab="${value}" aria-pressed="${taskTab === value}" class="${taskTab === value ? 'active' : ''}">${label}</button>`).join('')}</div><div class="filters"><input id="task-search" aria-label="Поиск заданий" placeholder="Найти задание…" value="${esc(search)}"><select id="subject-filter" aria-label="Предмет">${['Все предметы', ...SUBJECTS.map((row) => row[0]), 'Внеурочная деятельность'].map((name) => `<option ${subjectFilter === name ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></div>${teacherFilters()}<section class="card task-list">${content || empty(taskTab === 'completed' ? 'Выполненных заданий пока нет' : taskTab === 'pending' ? 'Работ на проверке пока нет' : taskTab === 'declined' ? 'Отклонённых заданий пока нет' : 'Заданий пока нет', 'Здесь появятся задания и их результаты.')}</section>`
  );
}
function createTask() {
  return (
    heading('Новое задание', 'Выберите, кому будет доступно задание.') +
    `<section class="card create-card"><form id="create-task-form"><label>Название<input name="title" required maxlength="120" placeholder="Что нужно сделать?"></label><label>Описание<textarea name="description" required maxlength="3000" placeholder="Опишите условия выполнения задания"></textarea></label><label>Как выполнить<textarea name="instructions" maxlength="2000" placeholder="Каждый шаг с новой строки"></textarea></label><div class="formrow"><label>Предмет<select name="subject">${[...(currentUser().subjects || []), 'Внеурочная деятельность'].map((name) => `<option>${esc(name)}</option>`).join('')}</select></label><label>Баллы<input name="points" type="number" min="1" max="100" required placeholder="От 1 до 100"></label></div><label>Срок выполнения<input name="deadline" type="date" min="${today()}" required></label><div class="audience-box"><h3>Кому отправить</h3><label>Доступность<select name="targetType" id="audience-type"><option value="class">Всему классу</option><option value="parallel">Всей параллели</option><option value="student">Конкретному ученику</option></select></label><div id="audience-target"></div><p class="level-foot">Задание доступно только ученикам вашей школы. Уведомление придёт каждому получателю.</p></div><div class="modal-actions"><button type="button" class="btn outline" data-go="tasks">Отмена</button><button type="submit" class="btn">Опубликовать <svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M5,19L19,5M5,5H19V19></path></svg></button></div><p class="form-error" role="alert"></p></form></section>`
  );
}
function targetField(type) {
  if (type === 'student')
    return `<label>Ученик<select name="target" required ${students().length ? '' : 'disabled'}><option value="">Выберите ученика</option>${students()
      .map(
        (user) => `<option value="${user.id}">${esc(user.name)} · ${esc(user.className)}</option>`
      )
      .join(
        ''
      )}</select></label>${students().length ? '' : '<p class="notice">В организации пока нет учеников. После выдачи доступа их профили появятся в этом списке.</p>'}`;
  return `<label>${type === 'parallel' ? 'Параллель' : 'Класс'}<input name="target" required maxlength="15" placeholder="${type === 'parallel' ? 'Например, 8' : 'Например, 8А'}" value="${esc(type === 'parallel' ? grade(currentUser().className) : currentUser().className)}"></label>`;
}
function subjects() {
  const title = heading('Мои предметы', 'Все предметы, по которым можно получить оценку.');
  if (!SUBJECTS.length) return title + empty('Предметов пока нет');
  return title + `<ul class="subject-list">
    ${SUBJECTS.map(([name, cost]) => `
      <li>
        <button type="button" class="subject-row subject-photo" data-subject="${esc(name)}" ${subjectPhotoStyle(name)}>
          <span class="subject-row-text"><strong>${esc(name)}</strong><small>${cost} баллов для запроса оценки</small></span>
          <span class="subject-row-arrow">${navIcon('chevron')}</span>
        </button>
      </li>`).join('')}
  </ul>`;
}
function ranking(scope = ratingScope) {
  const user = currentUser();
  const participants = students()
    .filter((student) =>
      scope === 'parallel'
        ? grade(student.className) === grade(user.className)
        : classKey(student.className) === classKey(user.className)
    );
  const scores = new Map(participants.map(({ id }) => [id, 0]));
  for (const { userId, amount } of db.ledger) {
    if (amount > 0 && scores.has(userId)) scores.set(userId, scores.get(userId) + amount);
  }
  return participants
    .map((person) => ({ person, score: scores.get(person.id) }))
    .sort((a, b) => b.score - a.score || a.person.createdAt - b.person.createdAt);
}
function leaderboardLaurel() {
  const branch = `
    <path d="M45 58C24 57 13 44 12 23" fill="none" stroke="currentColor" stroke-width="1.2"/>
    <path d="M13 33C4 30 3 24 4 18c6 3 9 9 9 15Zm1 4c-1-7 1-12 7-16 1 7-2 13-7 16Zm5 9C9 46 4 41 3 35c8 1 13 5 16 11Zm2 2c-3-7-2-13 2-18 4 6 3 12-2 18Zm10 7c-9 3-16 0-19-5 8-2 14 0 19 5Zm2 1c-5-6-6-12-3-18 5 4 7 10 3 18Z" fill="currentColor" fill-opacity=".4" stroke="currentColor" stroke-width="1"/>`;
  return `<svg class="leaderboard-laurel" viewBox="0 0 96 66" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    ${branch}<g transform="translate(96 0) scale(-1 1)">${branch}</g>
  </svg>`;
}
function rating() {
  const user = currentUser();
  const entries = ranking().map(({ person, score }, index) => ({
    person, score, place: score > 0 ? index + 1 : null,
  }));
  const ownEntry = entries.find(({ person }) => person.id === user.id);
  const leaders = entries.filter(({ place }) => place !== null).slice(0, 3);
  const number = new Intl.NumberFormat('ru-RU');
  return (
    heading('Рейтинг', 'Места учеников по баллам опыта за подтверждённые задания.') +
    `
    <section class="leaderboard" aria-labelledby="leaderboard-title">
      <div class="leaderboard-heading">
        <h2 id="leaderboard-title">Таблица лидеров</h2>
        <div class="tabs portal-segments" data-segments="rating" role="group" aria-label="Группа рейтинга">
          <span class="segment-indicator" aria-hidden="true"></span>
          <button type="button" data-scope="class" aria-pressed="${ratingScope === 'class'}" class="${ratingScope === 'class' ? 'active' : ''}">Мой класс</button>
          <button type="button" data-scope="parallel" aria-pressed="${ratingScope === 'parallel'}" class="${ratingScope === 'parallel' ? 'active' : ''}">Параллель</button>
        </div>
      </div>
      ${leaders.length ? `<ol class="leaderboard-podium" aria-label="Первые места">
        ${leaders.map(({ person, score, place }) => `
          <li data-place="${place}">
            <button type="button" class="leaderboard-leader" data-profile="${esc(person.id)}" aria-label="Открыть профиль ${esc(person.name)}">
              ${place === 1 ? '<svg class="leaderboard-crown" viewBox="0 0 20 14" aria-hidden="true" focusable="false"><path d="m1.5 3.5 4.5 3L10 1l4 5.5 4.5-3-2.5 9H4z" fill="currentColor"/></svg>' : ''}
              ${leaderboardLaurel()}
              <span class="leaderboard-portrait">${avatar(person)}</span>
              <span class="leaderboard-place">${place}</span>
              <strong class="leaderboard-name">${esc(person.name.trim().split(/\s+/).slice(0, 2).join(' '))}</strong>
              <span class="leaderboard-score">${number.format(score)} <small>опыта</small></span>
            </button>
          </li>`).join('')}
      </ol>` : '<p class="leaderboard-empty">Первые места появятся после подтверждения заданий.</p>'}
      ${ownEntry ? `<div class="leaderboard-personal">
        <div><strong>${ownEntry.place ? 'Твоё место · ' + ownEntry.place : 'Твоё место пока не присвоено'}</strong>
          <small>Опыт: ${number.format(ownEntry.score)}</small></div>
        <button type="button" id="find-my-position">Найти себя</button>
      </div>` : ''}
      <table class="leaderboard-table" aria-labelledby="leaderboard-title">
        <thead><tr><th scope="col">Место</th><th scope="col">Ученик</th><th scope="col">Опыт</th></tr></thead>
        <tbody>${entries.map(({ person, score, place }) => `
          <tr${person.id === user.id ? ' class="leaderboard-self"' : ''}>
            <td><span class="leaderboard-place"${place && place <= 3 ? ` data-place="${place}"` : ''}>${place ?? '—'}</span></td>
            <th scope="row">
              <button type="button" id="ranking-user-${esc(person.id)}" class="leaderboard-profile" data-profile="${esc(person.id)}" aria-label="Открыть профиль ${esc(person.name)}">
                ${avatar(person)}
                <span><strong class="leaderboard-name">${esc(person.name)}</strong><small>${esc(person.className)}${person.id === user.id ? ' · Это ты' : ''}</small></span>
              </button>
            </th>
            <td class="leaderboard-score">${number.format(score)}</td>
          </tr>`).join('')}</tbody>
      </table>
    </section>`
  );
}

function findMyPosition() {
  const user = currentUser();
  if (!user) return;
  const row = document.getElementById('ranking-user-' + user.id);
  if (!row) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  row.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'center' });
  row.focus({ preventScroll: true });
  row.classList.add('is-located');
  clearTimeout(findMyPosition.timer);
  findMyPosition.timer = setTimeout(() => row.classList.remove('is-located'), 2800);
}

function exchange() {
  if (isTeacher())
    return (
      heading(
        'Запросы на оценку',
        'Проверьте запросы учеников. Баллы списываются после одобрения.'
      ) + exchangeRequests()
    );
  const points = balance(currentUser().id);
  return (
    heading('Баллы превращаются в результат', 'Выбери предмет и отправь запрос своему учителю.') +
    `${renderBalance(points)}<div class="exchange-list">${SUBJECTS.map(
      ([name, cost], index) => {
        const pending = db.exchanges.some(
          (row) =>
            row.userId === currentUser().id && row.subject === name && row.status === 'pending'
        );
        const teachers = db.users.filter(
          (u) => u.role === 'teacher' && (u.subjects || []).includes(name)
        );
        return `<section class="card exchange-row subject-photo" ${subjectPhotoStyle(name)}><div class="exchange-row-body"><h3>${esc(name)}</h3><p>${teachers.length ? 'Учителей по предмету: ' + teachers.length : 'Учитель пока не указал этот предмет'}</p></div><span class="exchange-price">✦ ${cost}<small>баллов</small></span><div class="exchange-row-progress"><div class="progress"><i style="width:${Math.min(100, (points / cost) * 100)}%"></i></div><small>${points >= cost ? 'Баллов достаточно' : 'Ещё ' + (cost - points) + ' баллов'}</small></div><button class="btn ${points < cost ? 'outline' : 'soft'}" data-exchange="${esc(name)}" ${points < cost || pending || !teachers.length ? 'disabled' : ''}>${pending ? 'На рассмотрении' : !teachers.length ? 'Нет учителя' : 'Запросить оценку <svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M5,19L19,5M5,5H19V19></path></svg>'}</button></section>`;
      }
    ).join('')}</div>${exchangeRequests()}`
  );
}
const EXCHANGE_SUBJECT_GLYPHS = {
  math: '<path d="M6 3.5v6m-3-3h6m6 0h6M4 15l4.5 4.5m0-4.5L4 19.5m11-3.75h6m-6 3.5h6"/>',
  russian: '<path d="m4 19 2-5L16.5 3.5l4 4L10 18zm2-5 4 4m5-13 4 4M3 21h18"/>',
  literature: '<path d="M12 7c-2.5-2-5.5-2.5-9-1v13c3.5-1.5 6.5-1 9 1 2.5-2 5.5-2.5 9-1V6c-3.5-1.5-6.5-1-9 1Zm0 0v13"/>',
  geography: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.5 12h17"/>',
  history: '<path d="m3 8 9-5 9 5ZM5 11v6m4.5-6v6m5-6v6m4.5-6v6M3 20h18"/>',
  informatics: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 20h8m-4-3v3M10 8l-2 2 2 2m4-4 2 2-2 2"/>',
  biology: '<path d="M19.5 4c-.1 7-2.5 12-8.5 12a5 5 0 0 1-5-5c0-5 5.5-6.5 13.5-7ZM4 20l11-11"/>',
  physics: '<path d="m13 2-8 12h6l-1 8 9-12h-6z"/>',
  chemistry: '<path d="M9 3h6m-5 0v6l-5 8a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3M8.5 14h7"/>',
  languages: '<path d="M4 4h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-5l-4 3v-3H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm14 4h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-4-3h-3m-5-8 3-3 3 3"/>',
  'social-studies': '<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-16a3 3 0 0 1 0 6m6 10v-2a5 5 0 0 0-4-5"/>',
  culture: '<path d="M12 2.8v3.5m-5 6V10c0-2 2.5-3.5 5-5.2 2.5 1.7 5 3.2 5 5.2v2.3M5 20h14v-7.5H5Zm5 0v-3a2 2 0 0 1 4 0v3"/>',
  technology: '<path d="m5 19 9-9m-2-4 5-3 4 4-3 5-4-1ZM5 5l3 3m-5-1 4-4m9 13 4 4"/>',
  music: '<path d="M9 17V6l10-2v11M9 10l10-2"/><ellipse cx="6" cy="17" rx="3" ry="2.3"/><ellipse cx="16" cy="15" rx="3" ry="2.3"/>',
  art: '<path d="M20.5 10.5c0 3-2 4.5-5 4.5h-1.2a1.7 1.7 0 0 0-1.2 3c1.1 1.1.2 2.5-1.4 2.5a8.5 8.5 0 0 1 .3-17c4.7 0 8.5 3.1 8.5 7Z"/><path d="M7 10h.1m3-3h.1m4.3.5h.1m2.9 3h.1"/>',
  sports: '<circle cx="12" cy="12" r="9"/><path d="M3.5 12h17M12 3.5v17M5.1 6.4a7 7 0 0 1 0 11.2m13.8-11.2a7 7 0 0 0 0 11.2"/>',
  safety: '<path d="M12 3 4.5 6.2v5.3c0 4.3 2.5 7 7.5 9.5 5-2.5 7.5-5.2 7.5-9.5V6.2ZM8.5 12l2.2 2.2 4.8-4.8"/>',
};

function exchangeRequestIcon(subject) {
  const glyph = EXCHANGE_SUBJECT_GLYPHS[SUBJECT_ICONS[subject]?.[0]] ||
    '<path d="M6 3h8l4 4v14H6Zm8 0v5h4M9 12h6m-6 4h6"/>';
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${glyph}</svg>`;
}

function exchangeRequests() {
  const teacher = isTeacher();
  const userId = currentUser().id;
  const rows = db.exchanges.filter((row) => (teacher ? row.teacherId : row.userId) === userId);
  if (!rows.length) return '';
  const states = {
    pending: ['На рассмотрении', navIcon('history')],
    approved: ['Одобрено', '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.3 2.3 4.7-4.7"/></svg>'],
    rejected: ['Отклонено', navIcon('close')],
  };
  return `<section class="exchange-requests" aria-labelledby="exchange-requests-title">
    <h2 id="exchange-requests-title">Запросы на обмен</h2>
    <div class="exchange-request-list">
      ${rows.map((row, index) => {
        const person = db.users.find((entry) => entry.id === (teacher ? row.userId : row.teacherId));
        const [label, icon] = states[row.status] || states.pending;
        return `<article class="exchange-request" style="--request-delay:${Math.min(index, 4) * 32}ms">
          <span class="exchange-request-icon">${exchangeRequestIcon(row.subject)}</span>
          <div class="exchange-request-body">
            <h3>${esc(row.subject)}</h3>
            <p><span>${row.cost} баллов</span>${person ? `<span class="exchange-request-person">${esc(person.name)}</span>` : ''}</p>
          </div>
          <div class="exchange-request-end">
            <span class="exchange-request-status" data-status="${esc(row.status)}">${icon}${label}</span>
            ${teacher && row.status === 'pending' ? `<div class="exchange-request-actions">
              <button type="button" data-exchange-approve="${esc(row.id)}">Одобрить</button>
              <button type="button" data-exchange-reject="${esc(row.id)}">Отклонить</button>
            </div>` : ''}
          </div>
        </article>`;
      }).join('')}
    </div>
  </section>`;
}
function historyPage() {
  const activities = (db.activities || []).map((event) => {
    const submission = db.submissions.find((row) => row.id === event.submissionId);
    const task = db.tasks.find((row) => row.id === submission?.taskId);
    return { ...event, task, submission, kind: 'submission' };
  });
  const exchanges = db.ledger
    .filter((row) => row.userId === currentUser().id && !row.eventId.startsWith('approved:'))
    .map((row) => ({ ...row, kind: 'exchange' }));
  const rows = [...activities, ...exchanges].sort((a, b) => b.createdAt - a.createdAt);
  const labels = {
    pending: 'Отправлено на проверку',
    approved: 'Принято',
    revision: 'На доработке',
    rejected: 'Отклонено',
  };
  const cards = rows.map((row) => {
    if (row.kind === 'exchange') {
      return `<article class="activity-row activity-exchange">
        <div class="activity-body"><strong>${esc(row.text)}</strong><span class="meta">${dateLabel(row.createdAt)}</span></div>
        <strong class="activity-result">${row.amount > 0 ? '+' : ''}${row.amount}</strong>
      </article>`;
    }
    const subject = row.task?.subject;
    const result = row.status === 'approved' && row.task ? '+' + row.task.points + ' баллов' : 'Подробнее';
    return `<button type="button" class="activity-row subject-photo" data-activity="${esc(row.id)}" ${subjectPhotoStyle(subject)}>
      <span class="activity-body">
        <strong>${esc(row.task?.title || 'Задание')}</strong>
        <span class="meta">
          ${subject ? `<span class="pill">${esc(subject)}</span>` : ''}
          <span class="activity-status" data-status="${esc(row.status)}">${esc(labels[row.status] || row.status)}</span>
          <span>${dateLabel(row.createdAt)}</span>
        </span>
        ${row.teacherComment ? `<span class="activity-comment">Учитель: ${esc(row.teacherComment)}</span>` : ''}
      </span>
      <span class="activity-result">${result}</span>
    </button>`;
  }).join('');
  return (
    heading('История активности', 'Задания, решения учителей и обмен баллов.') +
    `<section class="card activity-list">${cards || empty('История пока пуста', 'Здесь сохранятся отправки работ и решения учителей.')}</section>`
  );
}
function activityDetail(eventId) {
  const event = (db.activities || []).find((row) => row.id === eventId);
  const submission = db.submissions.find((row) => row.id === event?.submissionId);
  if (submission) taskDetail(submission.taskId, event);
}
function profileSymbol(name) {
  const paths = {
    points: '<path d="M12 3c1.3 5.1 3.9 7.7 9 9-5.1 1.3-7.7 3.9-9 9-1.3-5.1-3.9-7.7-9-9 5.1-1.3 7.7-3.9 9-9Z"/>',
    award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.4 13.2-2.1 7 3.4-1.2 2.3 1.7 2.3-1.7 3.4 1.2-2.1-7"/>',
    'first-task': '<path d="M12 20v-8m0 3c-4.8 0-7.5-2.6-7.5-7 4.5 0 7.5 2 7.5 7Zm0-2c0-4.8 2.6-7.4 7.4-7.4 0 4.5-2.4 7.4-7.4 7.4Z"/>',
    'five-tasks': '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8ZM18.5 14v6m-3-3h6"/>',
    'ten-tasks': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    'level-active': '<path d="m13.8 3-8 11h5.4L10.2 21l8-11h-5.4Z"/>',
    'level-leader': '<path d="m4 7 4 3.5L12 5l4 5.5L20 7l-2 10H6ZM8 20h8"/>',
    arrow: '<path d="M6 18 18 6M8 6h10v10"/>',
  };
  if (name === 'tasks') return navIcon(name);
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name] || paths.award}</svg>`;
}

function profileMetric(icon, value, label) {
  return `<span class="profile-glyph">${profileSymbol(icon)}</span>
    <span class="profile-metric-copy"><strong>${value}</strong><small>${label}</small></span>`;
}

function profile() {
  const requested = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
  const user = db.users.find((row) => row.id === (requested || currentUser().id));
  if (!user) return heading('Профиль', 'Участник не найден.') + empty('Профиль недоступен');
  const own = user.id === currentUser().id;
  const completed =
    user.completedCount ??
    db.submissions.filter((row) => row.userId === user.id && row.status === 'approved').length;
  const earned = experience(user.id);
  const awards = earnedAchievements(user);
  return (
    heading(
      own ? 'Мой профиль' : 'Профиль участника',
      own ? 'Твоё пространство и участники школы.' : 'Достижения и предметы участника.',
      own
        ? '<button type="button" class="btn outline" id="show-school-directory">Участники школы</button>'
        : '<button class="btn outline" data-go="profile"><svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M20,12H4M10,6L4,12L10,18></path></svg> Мой профиль</button>'
    ) +
    `
    <section class="card public-profile">
      <div class="public-profile-cover profile-cover-neon" aria-hidden="true"></div>
      <div class="public-profile-content">
        ${avatar(user, 'public-profile-avatar')}
        <div class="public-profile-title"><h2>${esc(user.name)}</h2><span class="profile-role-pill">${user.role === 'teacher' ? 'Учитель' : levelName(earned)}</span></div>
        <p class="subtitle">${esc(user.school)}${user.className ? ' · ' + esc(user.className) : ''}</p>
        ${own ? avatarEditor(user) : ''}
        ${
          user.role === 'student'
            ? `<div class="public-profile-stats">
                <div class="profile-stat">${profileMetric('points', earned, 'Всего заработано баллов')}</div>
                <div class="profile-stat">${profileMetric('tasks', completed, 'Всего выполнено заданий')}</div>
                <button type="button" data-achievements="${user.id}" class="profile-stat achievement-stat">
                  ${profileMetric('award', awards.length, 'Достижения')}
                  <span class="profile-link-arrow">${profileSymbol('arrow')}</span>
                </button>
              </div>
              <button type="button" class="btn achievements-button" data-achievements="${user.id}">
                Открыть достижения <span>${awards.length}</span>${profileSymbol('arrow')}
              </button>
              <div class="profile-awards-preview">${
                awards
                  .slice(-3)
                  .reverse()
                  .map(
                    (award) =>
                      `<article class="mini-award">
                        <span class="profile-glyph">${profileSymbol(award.id)}</span>
                        <div><strong>${esc(award.title)}</strong><small>${esc(award.description)}</small><time>${dateLabel(award.earnedAt)}</time></div>
                      </article>`
                  )
                  .join('') || '<p class="level-foot">Здесь появятся первые достижения ученика.</p>'
              }</div>`
            : `<section class="teacher-subject-section"><h3>Преподаёт</h3><div class="subject-tags">${(user.subjects || []).map((subject) => `<span class="pill">${esc(subject)}</span>`).join('') || '<p class="level-foot">Предметы пока не указаны</p>'}</div>${own ? '<button class="btn soft" id="edit-teacher-subjects">Выбрать предметы</button>' : ''}</section>`
        }
        ${own ? '<button class="btn outline profile-logout" id="profile-logout">Выйти из аккаунта</button>' : '<p class="public-view-note">Просмотр публичного профиля</p>'}
      </div>
    </section>${own ? people() : ''}`
  );
}

function people() {
  const members = db.users.filter((user) => sameSchool(user, currentUser()));
  const users = members
    .filter((user) => user.role === peopleRole)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const labels = [['teacher', 'Учителя'], ['student', 'Ученики']];
  return `<section class="profile-directory" id="school-directory" aria-labelledby="directory-title">
    <div class="directory-heading"><h2 id="directory-title">Участники школы</h2></div>
    <div class="tabs portal-segments" data-segments="people" role="tablist" aria-label="Участники школы">
      <span class="segment-indicator" aria-hidden="true"></span>
      ${labels.map(([role, label]) => `
        <button type="button" role="tab" id="people-tab-${role}" aria-controls="people-panel"
          tabindex="${peopleRole === role ? 0 : -1}" aria-selected="${peopleRole === role}"
          data-people-role="${role}" class="${peopleRole === role ? 'active' : ''}">
          ${label}<span>${members.filter((user) => user.role === role).length}</span>
        </button>`).join('')}
    </div>
    <div id="people-panel" role="tabpanel" aria-labelledby="people-tab-${peopleRole}">
      ${users.length ? `<ul class="member-list">${users.map((user) => {
        const own = user.id === currentUser().id;
        const details = user.role === 'teacher'
          ? (user.subjects || []).join(' · ') || 'Предметы не указаны'
          : user.className ? 'Класс ' + user.className : 'Класс не указан';
        return `<li><button type="button" class="member-row" data-profile="${esc(user.id)}">
          <span class="member-avatar" aria-hidden="true">${avatar(user)}</span>
          <span class="member-info">
            <span class="member-name"><strong>${esc(user.name)}</strong>${own ? '<small>Вы</small>' : ''}</span>
            <span class="member-detail">${esc(details)}</span>
          </span>
          <span class="member-open">${navIcon('chevron')}</span>
        </button></li>`;
      }).join('')}</ul>` : empty(peopleRole === 'teacher' ? 'Учителей пока нет' : 'Учеников пока нет')}
    </div>
  </section>`;
}
function editTeacherSubjects() {
  const user = currentUser();
  if (user.role !== 'teacher') return;
  showModal(
    `<div class="sheet-header"><h2>Мои предметы</h2><button class="sheet-close" data-close aria-label="Закрыть">×</button></div><form id="teacher-subject-form"><p class="subtitle">Выбери один или несколько предметов. Ученики увидят их в профиле и смогут отправлять тебе запросы на обмен.</p><div class="teacher-subject-options">${SUBJECTS.map(([subject]) => `<label><input type="checkbox" name="subjects" value="${esc(subject)}" ${(user.subjects || []).includes(subject) ? 'checked' : ''}><span>${esc(subject)}</span></label>`).join('')}</div><button class="btn" type="submit">Сохранить предметы</button><p class="form-error" role="alert"></p></form>`,
    'task-sheet'
  );
  $('#teacher-subject-form').onsubmit = async (event) => {
    event.preventDefault();
    const selected = new FormData(event.target).getAll('subjects');
    try {
      await mutate(() => {
        currentUser().subjects = selected;
      });
      closeModal();
      render();
      toast('Предметы сохранены');
    } catch (error) {
      $('.form-error', modal).textContent = error.message;
    }
  };
}

function achievementDialog(userId) {
  const user = db.users.find((row) => row.id === userId);
  if (!user || user.role !== 'student') return;
  const awards = earnedAchievements(user).sort((a, b) => b.earnedAt - a.earnedAt);
  showModal(
    `<div class="sheet-header"><h2 id="achievement-title">Достижения</h2><button type="button" class="sheet-close" data-close aria-label="Закрыть">${navIcon('close')}</button></div>
    <div class="achievement-catalog">
      <div class="achievement-owner">${avatar(user)}<div><strong>${esc(user.name)}</strong><small>Получено за всё время: ${awards.length}</small></div></div>
      ${awards.length ? `<div class="achievement-grid">${awards.map((award) => `<article class="earned-achievement">
        <span class="profile-glyph">${profileSymbol(award.id)}</span>
        <div><h3>${esc(award.title)}</h3><p>${esc(award.description)}</p><time>Получено ${dateLabel(award.earnedAt)}</time></div>
      </article>`).join('')}</div>` : empty('Достижений пока нет', 'Выполняй задания и открывай новые уровни.')}
    </div>`,
    'task-sheet achievements-sheet',
    'achievement-title'
  );
}

function stats() {
  return workspaceStats();
}
function reports() {
  return (
    heading(
      'Отчёты',
      'Сводка опубликованных заданий.',
      '<button type="button" class="btn" id="export">Скачать CSV</button>'
    ) +
    `<section class="card"><div class="task-list report-task-list">${myTasks().map(taskRow).join('') || empty('Заданий пока нет')}</div></section>${exchangeRequests()}`
  );
}

function taskDetail(taskId, activity = null) {
  const task = myTasks().find((row) => row.id === taskId);
  if (!task) return;
  const submission = mySubmission(task.id);
  const outcome =
    activity?.status ||
    (submission?.status === 'rejected'
      ? submission.reviewOutcome || 'revision'
      : submission?.status);
  const teacherComment = activity ? activity.teacherComment : submission?.teacherComment;
  const steps =
    task.instructions
      ?.split('\n')
      .map((row) => row.trim())
      .filter(Boolean) || [];
  const canSubmit = !isTeacher() && !activity && !task.archived && (!submission || outcome === 'revision');
  const status = {
    pending: ['На проверке', 'Результат отправлен. Ожидай подтверждения учителя.'],
    approved: ['Принято', 'Баллы начислены.'],
    revision: ['На доработке', 'Уточни результат и отправь работу повторно.'],
    rejected: ['Отклонено', 'Повторная отправка закрыта.'],
  }[outcome];
  const audience = isTeacher()
    ? task.targetType === 'student'
      ? db.users.find((user) => user.id === task.target)?.name
      : task.targetType === 'parallel' ? task.target + ' классы' : task.target
    : '';
  showModal(
    `<div class="sheet-header">
      <button type="button" class="sheet-back" data-close aria-label="Назад">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m6-6-6 6 6 6"/></svg>
      </button>
      <span>Задание</span>
      <button type="button" class="sheet-close" data-close aria-label="Закрыть">${navIcon('close')}</button>
    </div>
    <div class="task-detail-content">
      <div class="task-detail-hero" ${subjectPhotoStyle(task.subject)}>
        <h2 id="task-detail-title" tabindex="-1">${esc(task.title)}</h2>
        <div class="task-detail-tags"><span>${esc(task.subject)}</span><strong>+${task.points} баллов</strong></div>
      </div>
      <p class="task-description">${esc(task.description)}</p>
      <div class="task-detail-meta"><span>Срок до ${dateLabel(task.deadline)}</span><span>Баллы после подтверждения учителя</span></div>
      <section class="task-detail-steps">
        <h3>Как выполнить</h3>
        <ol class="instruction-list">${(steps.length ? steps : ['Выполни условия задания.', 'Напиши отзыв и при необходимости добавь фотографии.', 'Отправь результат учителю на проверку.']).map((step) => `<li>${esc(step)}</li>`).join('')}</ol>
      </section>
      ${teacherComment ? `<section class="teacher-feedback"><h3>Сообщение учителя</h3><p>${esc(teacherComment)}</p></section>` : ''}
      ${status ? `<p class="task-detail-status" data-status="${outcome}"><strong>${status[0]}</strong> <span>${activity ? esc(dateLabel(activity.createdAt)) : status[1]}</span></p>` : ''}
      ${audience ? `<p class="task-detail-extra">Доступ: ${esc(audience)}</p>` : ''}
      ${!activity && !isTeacher() && task.archived && !['approved', 'pending', 'rejected'].includes(outcome) ? '<p class="task-detail-extra">Задание в архиве. История и результаты сохранены. Новые ответы не принимаются.</p>' : ''}
      ${canSubmit ? `<button type="button" class="task-detail-cta" id="start-submit">Отправить на проверку
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 19 14-14M8 5h11v11"/></svg>
      </button>` : ''}
    </div>`,
    'task-sheet task-detail-sheet',
    'task-detail-title'
  );
  $('#task-detail-title', modal).focus({ preventScroll: true });
  $('#start-submit', modal)?.addEventListener('click', () => submissionForm(task.id));
}
function submissionForm(taskId) {
  const task = myTasks().find((row) => row.id === taskId);
  if (!task) return;
  const prior = mySubmission(taskId);
  pendingPhotos = prior?.photos ? [...prior.photos] : [];
  photoBusy = false;
  showModal(
    `<div class="sheet-header"><button class="sheet-back" id="back-detail" aria-label="Назад"><svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M20,12H4M10,6L4,12L10,18></path></svg></button><h2>Результат выполнения</h2><button class="sheet-close" data-close aria-label="Закрыть">×</button></div><section class="detail-surface"><h2>${esc(task.title)}</h2><p class="subtitle">Расскажи, что получилось. Учитель увидит отзыв и фотографии.</p><form id="submission-form"><label>Твой отзыв<textarea name="review" required maxlength="3000" placeholder="Опиши результат выполнения задания">${esc(prior?.review || '')}</textarea></label><div class="photo-field">${fileUpload('evidence-files', 'Прикрепить фотографии', 'До 3 фото · JPG, PNG, WebP · до 8 МБ каждое', { multiple: true })}<div id="photo-previews" class="photo-previews"></div></div><label class="condition-check"><input name="confirmed" type="checkbox" required><span>Я выполнил(а) условия задания и отправляю свой результат на проверку.</span></label><button class="btn detail-submit" type="submit">Отправить учителю <svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M5,19L19,5M5,5H19V19></path></svg></button><p class="form-error" role="alert"></p></form></section>`,
    'task-sheet'
  );
  $('#back-detail').onclick = () => taskDetail(taskId);
  bindDraft($('#submission-form'), 'submission:' + taskId, ['review']);
  renderPhotos();
  const form = $('#submission-form');
  const fileInput = $('#evidence-files', form);
  const submit = $('button[type="submit"]', form);
  bindFileUpload(fileInput, async (files) => {
    if (photoBusy || !files.length) return;
    if (pendingPhotos.length + files.length > 3) {
      fileUploadStatus(fileInput, 'error', 'Можно добавить не более 3 фотографий.');
      fileInput.value = '';
      return;
    }
    photoBusy = true;
    fileInput.disabled = submit.disabled = true;
    fileUploadStatus(fileInput, 'busy', 'Обрабатываем фотографии…');
    try {
      const converted = await Promise.all(files.map((file) => imageData(file, 1000, 0.76)));
      if (!form.isConnected || !modal.open) return;
      pendingPhotos.push(...converted);
      renderPhotos();
    } catch (error) {
      if (form.isConnected) fileUploadStatus(fileInput, 'error', error.message);
    } finally {
      if (form.isConnected || !$('#submission-form')) photoBusy = false;
      fileInput.disabled = submit.disabled = false;
      fileInput.value = '';
    }
  });
  form.onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    sendSubmission(taskId, data.get('review'), data.has('confirmed'));
  };
}
function renderPhotos() {
  const box = $('#photo-previews');
  if (!box) return;
  fileUploadStatus($('#evidence-files'), pendingPhotos.length ? 'success' : '', pendingPhotos.length ? `Фото прикреплено: ${pendingPhotos.length} из 3` : '');
  box.innerHTML = pendingPhotos
    .map(
      (photo, index) =>
        `<div class="photo-thumb"><img src="${photo}" alt="Фото результата ${index + 1}"><button type="button" data-remove-photo="${index}" aria-label="Удалить фото ${index + 1}">×</button></div>`
    )
    .join('');
  $$('[data-remove-photo]', box).forEach(
    (button) =>
      (button.onclick = () => {
        pendingPhotos.splice(+button.dataset.removePhoto, 1);
        renderPhotos();
      })
  );
}
async function imageData(file, size = 1000, quality = 0.78) {
  const type =
    file.type ||
    { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[
      file.name?.split('.').pop().toLowerCase()
    ];
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type))
    throw new Error('Выбери изображение JPG, PNG или WebP. Фото HEIC сначала сохрани как JPG.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Размер одного фото — не более 8 МБ');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    const context = canvas.getContext('2d');
    if (!context || !canvas.width || !canvas.height)
      throw new Error('Не удалось обработать изображение. Выберите другое фото.');
    context.fillStyle = '#f4effc';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function changeAvatar(source) {
  const user = currentUser();
  const upload = typeof source !== 'string';
  if (!user || avatarBusy || processing || (!upload && source === user.avatar)) return;
  const userId = user.id;
  const editor = $('.profile-avatar-editor');
  if (!editor) return;
  const status = $('.avatar-edit-message', editor);
  const fileInput = $('#avatar-upload', editor);
  const activeControl = document.activeElement;
  const preset = upload ? '' : avatarPreset(source);
  avatarBusy = true;
  editor.disabled = true;
  status.textContent = upload ? '' : 'Сохраняем аватар…';
  if (upload) fileUploadStatus(fileInput, 'busy', 'Обрабатываем и сохраняем фото…');
  try {
    const value = upload ? await imageData(source, 320) : source;
    await mutate(() => {
      if (currentUser()?.id !== userId)
        throw new Error('Аккаунт изменился. Повторите действие в нужном профиле.');
      currentUser().avatar = value;
    });
    render();
    if (upload) fileUploadStatus($('#avatar-upload'), 'success', 'Фото сохранено');
    if (editor.contains(activeControl)) {
      const nextControl = preset ? $(`[data-avatar-preset="${preset}"]`) : $('#avatar-upload');
      nextControl?.focus({ preventScroll: true });
    }
    toast(upload ? 'Фото профиля сохранено' : preset ? 'Аватар сохранён' : 'Инициалы восстановлены');
  } catch (error) {
    if (!editor.isConnected) toast(error.message);
    else if (upload) fileUploadStatus(fileInput, 'error', error.message);
    else status.textContent = error.message;
  } finally {
    avatarBusy = false;
    if (editor.isConnected) {
      editor.disabled = false;
      $('#avatar-upload', editor).value = '';
      if (editor.contains(activeControl)) activeControl.focus({ preventScroll: true });
    }
  }
}
async function sendSubmission(taskId, review, confirmed) {
  if (processing || photoBusy || !confirmed || !String(review).trim()) return;
  processing = true;
  try {
    await mutate(() => {
      const user = currentUser(),
        task = db.tasks.find((row) => row.id === taskId);
      if (!visibleTo(task || {}, user)) throw new Error('Задание недоступно');
      let row = db.submissions.find((item) => item.taskId === taskId && item.userId === user.id);
      if (row && (['pending', 'approved'].includes(row.status) || row.reviewOutcome === 'rejected'))
        throw new Error('Результат уже отправлен');
      if (!row) {
        row = { id: uid(), taskId, userId: user.id };
        db.submissions.push(row);
      }
      Object.assign(row, {
        review: String(review).trim(),
        photos: [...pendingPhotos],
        status: 'pending',
        createdAt: Date.now(),
      });
      notify(
        task.teacherId,
        'review',
        'Работа на проверке',
        `${user.name}: ${task.title}`,
        'tasks',
        `submission:${row.id}:${row.createdAt}`
      );
    });
    clearDraft('submission:' + taskId);
    closeModal();
    go('tasks', 'pending');
    toast('Результат отправлен учителю');
  } catch (error) {
    const box = $('.form-error', modal);
    if (box)
      box.textContent = error.message.includes('quota')
        ? 'Недостаточно места. Уменьши количество фотографий.'
        : error.message;
  } finally {
    processing = false;
  }
}

function reviewDialog(submissionId, draftComment = '') {
  const submission = db.submissions.find((row) => row.id === submissionId);
  const task = db.tasks.find((row) => row.id === submission?.taskId);
  if (!isTeacher() || task?.teacherId !== currentUser().id || !submission) return;
  const user = db.users.find((row) => row.id === submission.userId);
  showModal(
    `<div class="sheet-header"><h2>Проверка задания</h2><button class="sheet-close" data-close aria-label="Закрыть">×</button></div><section class="detail-surface"><div class="detail-top"><span class="tile detail-icon">${subjectSymbol(task.subject)}</span><div><h2>${esc(task.title)}</h2><div class="meta"><span class="pill">${esc(task.subject)}</span><span class="points">✦ +${task.points} баллов</span></div></div></div><div class="review-author">${avatar(user)}<div><h3>${esc(user.name)}</h3><span>${esc(user.className)} класс</span></div></div><section class="review-evidence"><h3>Отзыв ученика</h3><p>${esc(submission.review)}</p><div class="evidence-gallery">${submission.photos.map((photo, index) => `<button class="evidence-image" data-view-photo="${index}"><img src="${photo}" alt="Фото результата ${index + 1}"></button>`).join('')}</div></section><label class="teacher-comment-label">Сообщение ученику <span class="meta">необязательно</span><textarea id="teacher-comment" maxlength="2000" placeholder="Что получилось и что нужно исправить">${esc(draftComment)}</textarea></label><p class="review-footnote">После подтверждения ученику начислятся баллы, обновятся уровень и рейтинг.</p><div class="review-actions"><button class="btn outline" id="revise-submission">На доработку</button><button class="btn outline" id="reject-submission">Отклонить</button><button class="btn" id="approve-submission">Подтвердить +${task.points}</button></div><p class="form-error" role="alert"></p></section>`,
    'task-sheet review-sheet'
  );
  if (submission.status !== 'pending') {
    $('.teacher-comment-label', modal).innerHTML =
      `<h3>Решение учителя</h3><p>${esc({ approved: 'Подтверждено', revision: 'На доработке', rejected: 'Отклонено' }[submission.reviewOutcome] || statusText[submission.status])}</p><p>${esc(submission.teacherComment || 'Комментарий не добавлен')}</p>`;
    $('.review-actions', modal).remove();
    $('.review-footnote', modal).textContent = 'Работа уже проверена.';
  }
  $('#approve-submission')?.addEventListener('click', () =>
    decideSubmission(submissionId, 'approved')
  );
  $('#revise-submission')?.addEventListener('click', () =>
    decideSubmission(submissionId, 'revision')
  );
  $('#reject-submission')?.addEventListener('click', () =>
    decideSubmission(submissionId, 'rejected')
  );
  $$('[data-view-photo]', modal).forEach(
    (button) =>
      (button.onclick = () => {
        const comment = $('#teacher-comment')?.value || draftComment;
        showModal(
          `<div class="sheet-header"><button class="sheet-back" id="back-review"><svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M20,12H4M10,6L4,12L10,18></path></svg></button><h2>Фото результата</h2><button class="sheet-close" data-close>×</button></div><img class="full-evidence" src="${submission.photos[+button.dataset.viewPhoto]}" alt="Фото результата">`,
          'task-sheet'
        );
        $('#back-review').onclick = () => reviewDialog(submissionId, comment);
      })
  );
}
async function decideSubmission(submissionId, outcome) {
  const approved = outcome === 'approved';
  const comment = $('#teacher-comment')?.value.trim() || '';
  if (processing) return;
  processing = true;
  try {
    await mutate(() => {
      const row = db.submissions.find((item) => item.id === submissionId),
        task = db.tasks.find((item) => item.id === row?.taskId);
      if (!isTeacher() || task?.teacherId !== currentUser().id || row?.status !== 'pending')
        throw new Error('Работа уже проверена или недоступна');
      const previous = balance(row.userId);
      row.status = approved ? 'approved' : 'rejected';
      row.checkedAt = Date.now();
      row.teacherComment = comment;
      row.reviewOutcome = outcome;
      if (approved) {
        if (!db.ledger.some((item) => item.eventId === `approved:${row.id}`))
          db.ledger.push({
            id: uid(),
            eventId: `approved:${row.id}`,
            userId: row.userId,
            amount: task.points,
            text: task.title,
            createdAt: Date.now(),
          });
        recordAchievements(row.userId, row.id, row.checkedAt);
        notify(
          row.userId,
          'reward',
          'Задание выполнено!',
          `+${task.points} баллов за «${task.title}»`,
          'tasks',
          `approved:${row.id}`
        );
        const unlocked = SUBJECTS.filter(
          ([, cost]) => previous < cost && balance(row.userId) >= cost
        ).map(([name]) => name);
        if (unlocked.length)
          notify(
            row.userId,
            'exchange',
            'Баллов достаточно для обмена',
            `Можно запросить оценку: ${unlocked.slice(0, 3).join(', ')}${unlocked.length > 3 ? ` и ещё ${unlocked.length - 3} предметов` : ''}.`,
            'exchange',
            `exchange-ready:${row.id}`
          );
      } else
        notify(
          row.userId,
          'revision',
          outcome === 'rejected' ? 'Работа отклонена' : 'Задание возвращено на доработку',
          task.title,
          'tasks',
          `revision:${row.id}:${row.checkedAt}`
        );
    });
    closeModal();
    render();
    toast(
      approved
        ? 'Работа подтверждена. Баллы начислены ученику.'
        : outcome === 'rejected'
          ? 'Работа отклонена'
          : 'Работа возвращена на доработку'
    );
  } catch (error) {
    const box = $('.form-error', modal);
    if (box) box.textContent = error.message;
    else toast(error.message);
  } finally {
    processing = false;
  }
}

function notificationDialog() {
  const rows = myNotifications();
  const unread = rows.filter((row) => !row.read).length;
  showModal(
    `<div class="notice-panel-heading">
      <div><h2 id="notification-title">Уведомления</h2>${unread ? `<span class="notice-total">Непрочитано ${unread}</span>` : ''}</div>
      <button class="notice-close" type="button" data-close aria-label="Закрыть уведомления">${navIcon('close')}</button>
    </div>
    <div class="notification-list">${rows.map((row) => {
      let tone = 'info';
      if (row.type === 'reward' || row.type === 'level') tone = 'success';
      if (row.type === 'revision') tone = row.title.includes('отклонена') ? 'danger' : 'warning';
      if (row.type === 'exchange-result') tone = row.title === 'Обмен одобрен' ? 'success' : 'danger';
      return `<button type="button" class="notification-item ${row.read ? '' : 'unread'}" data-tone="${tone}" data-notification="${esc(row.id)}">
        <span class="tile">${notificationSymbol(row)}</span>
        <span><strong>${esc(row.title)}</strong><small>${esc(row.text)}</small><time>${dateLabel(row.createdAt)}</time></span>
        ${row.read ? '' : '<i aria-label="Непрочитанное"></i>'}
      </button>`;
    }).join('') || `
      <div class="notice-empty">${navIcon('bell')}<h3>Уведомлений пока нет</h3>
        <p>Здесь появятся новые события и сообщения платформы.</p></div>`}</div>`,
    'notifications-sheet',
    'notification-title'
  );
  $('#notification-bell').setAttribute('aria-expanded', 'true');
  $$('[data-notification]', modal).forEach((button) => {
    button.onclick = async () => {
      const row = rows.find((item) => item.id === button.dataset.notification);
      button.disabled = true;
      try {
        if (!row.read) {
          await mutate(() => {
            const note = db.notifications.find((item) => item.id === row.id);
            if (note) note.read = true;
          });
          updateHeader();
        }
        if (modal.open && modal.contains(button)) {
          closeModal();
          openNotificationTarget(row);
        }
      } catch (error) {
        toast(error.message);
      } finally {
        button.disabled = false;
      }
    };
  });
}
function maybeCelebrate() {
  if (currentUser()?.role !== 'student' || modal.open || rewardOpen) return;
  const levelNotice = myNotifications()
    .filter((note) => note.type === 'level' && !note.celebrated)
    .sort((a, b) => (b.levelThreshold || 0) - (a.levelThreshold || 0))[0];
  const row =
    levelNotice || myNotifications().find((note) => note.type === 'reward' && !note.celebrated);
  if (!row) return;
  const isLevel = row.type === 'level';
  const ledger = db.ledger.find((item) => item.eventId === row.eventId);
  const points = experience(currentUser().id);
  const title = isLevel ? 'Новый уровень!' : 'Отличная работа!';
  const emblem = isLevel
    ? levelGlassEmblem(row.levelTitle === 'Лидер' ? 'leader' : 'active', 'reward-level')
    : '✓';
  const particles = Array.from(
    { length: 9 },
    (_, index) => '<i class="confetti" style="--n:' + index + '"></i>'
  ).join('');
  showModal(
    `
    <button class="celebrate-close" data-close aria-label="Закрыть">×</button>
    <div class="celebrate-art" aria-hidden="true"><span class="celebrate-ring"></span><span class="celebrate-check">${emblem}</span>${particles}</div>
    <p class="celebrate-kicker">${isLevel ? 'ТВОЯ НОВАЯ ВЕРШИНА' : 'ТВОЁ ДЕЙСТВИЕ ИМЕЕТ ЗНАЧЕНИЕ'}</p>
    <h2 id="reward-title" class="reward-title"><span class="reward-title-fill">${title}</span><span class="reward-title-outline" aria-hidden="true">${title}</span></h2>
    <p class="celebrate-description">${isLevel ? `Поздравляем, ${esc(givenName(currentUser()))}!<br>Ты открыл(а) уровень <strong>«${esc(row.levelTitle)}»</strong>.` : `Учитель подтвердил задание<br><strong>${esc(ledger?.text || '')}</strong>`}</p>
    <div class="celebrate-points">${isLevel ? esc(row.levelTitle) : '+' + (ledger?.amount || 0)}<span>${isLevel ? 'Достижение сохранено в профиле' : 'баллов'}</span></div>
    <div class="celebrate-level">${points} баллов опыта · ${levelName(points)}</div>
    <button class="btn" id="reward-main">${isLevel ? 'Посмотреть достижения' : 'Открыть баланс'} <svg class=ui-arrow viewBox=0,0,24,24 width=16 height=16 fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true focusable=false><path d=M5,19L19,5M5,5H19V19></path></svg></button>
    <button class="link" id="reward-completed">${isLevel ? 'Продолжить путь' : 'Выполненные задания'}</button>`,
    'celebration-sheet reward-glass ' + (isLevel ? 'level-reward' : 'task-reward'),
    'reward-title'
  );
  rewardOpen = true;
  const acknowledge = async () => {
    try {
      await mutate(() => {
        db.notifications
          .filter(
            (note) =>
              note.userId === currentUser().id &&
              (note.id === row.id ||
                (isLevel &&
                  (note.type === 'level' || note.eventId === 'approved:' + row.submissionId)))
          )
          .forEach((note) => {
            note.celebrated = true;
            note.read = true;
          });
      });
      updateHeader();
      return true;
    } catch (error) {
      toast(error.message);
      return false;
    }
  };
  $$('[data-close]', modal).forEach(
    (button) =>
      (button.onclick = async () => {
        if (await acknowledge()) closeModal();
      })
  );
  $('#reward-main').onclick = async () => {
    if (!(await acknowledge())) return;
    closeModal();
    if (isLevel) achievementDialog(currentUser().id);
    else go('exchange');
  };
  $('#reward-completed').onclick = async () => {
    if (!(await acknowledge())) return;
    closeModal();
    if (isLevel) go('home');
    else go('tasks', 'completed');
  };
  modal.oncancel = (event) => {
    event.preventDefault();
    acknowledge().then((saved) => {
      if (saved) closeModal();
    });
  };
}

function updateHeader() {
  const user = currentUser();
  if (!user) return;
  const role = isMinistry() ? 'Министерство' : isDirector() ? 'Директор' : isTeacher() ? 'Учитель' : 'Ученик';
  const school = $('.school');
  const classChip = $('.header-class');
  const profileButton = $('.header-profile');
  const bell = $('#notification-bell');
  const schoolName = user.school || (isMinistry() ? 'Портал министерства' : 'Школьное пространство');
  school.innerHTML = `<span class="school-mark">${navIcon('school')}</span><span class="school-name">${esc(schoolName)}</span>`;
  school.title = schoolName;
  classChip.hidden = !user.className;
  classChip.textContent = user.className || '';
  classChip.title = user.className ? 'Класс ' + user.className : '';
  profileButton.innerHTML = `${avatar(user)}<span class="header-profile-text"><strong>${esc(user.name)}</strong><small>${role}</small></span><span class="header-profile-arrow">${navIcon('chevron')}</span>`;
  profileButton.setAttribute('aria-label', `Открыть профиль: ${user.name}`);
  if (page() === 'profile') profileButton.setAttribute('aria-current', 'page');
  else profileButton.removeAttribute('aria-current');
  const unread = isDirector()
    ? (admin?.packages || []).filter((p) => !p.openedAt).length
    : myNotifications().filter((row) => !row.read).length;
  $('#notification-count').textContent = unread > 99 ? '99+' : unread || '';
  $('#notification-count').hidden = !unread;
  bell.setAttribute('aria-label', `Уведомления${unread ? ': ' + unread + ' новых' : ''}`);
  if (isDirector() || isMinistry()) {
    bell.removeAttribute('aria-haspopup');
    bell.removeAttribute('aria-expanded');
    bell.removeAttribute('aria-controls');
  } else {
    bell.setAttribute('aria-haspopup', 'dialog');
    bell.setAttribute('aria-expanded', String(modal.open && modal.classList.contains('notifications-sheet')));
    bell.setAttribute('aria-controls', 'modal');
  }
}
function render() {
  if (!currentUser()) {
    showLogin();
    return;
  }
  document.body.classList.remove('signed-out');
  $('#auth-screen').hidden = true;
  const links = isMinistry()
    ? [
        ['home', '⌂', 'Обзор'],
        ['ministryUpload', '▧', 'Загрузить список'],
        ['ministryPackages', '▤', 'Отправления'],
        ['ministryAccounts', '♙', 'Аккаунты'],
      ]
    : isDirector()
      ? [
          ['home', '⌂', 'Обзор'],
          ['directorInbox', '▤', 'Входящие'],
          ['directorTeachers', '♙', 'Учителя'],
          ['directorStudents', '♙', 'Ученики'],
        ]
      : isTeacher()
        ? [
            ['home', '⌂', 'Главная'],
            ['tasks', '▤', 'Задания'],
            ['stats', '▥', 'Статистика'],
            ['reports', '▧', 'Отчёты'],
            ['people', '♙', 'Участники'],
          ]
        : [
            ['home', '⌂', 'Главная'],
            ['tasks', '▤', 'Задания'],
            ['exchange', '⇄', 'Обмен'],
            ['history', '◷', 'История'],
            ['subjects', '▧', 'Мои предметы'],
            ['rating', '▥', 'Рейтинг'],
            ['people', '♙', 'Участники'],
          ];
  const pages = {
    home,
    tasks,
    subjects,
    rating,
    exchange,
    history: historyPage,
    profile,
    people: profile,
    create: isTeacher() ? createTask : home,
    stats: isTeacher() ? stats : home,
    reports: isTeacher() ? reports : home,
  };
  const directorPages = {
    home: directorHome,
    profile: administrativeProfile,
    directorInbox: directorInbox,
    directorTeachers: () => directorAccounts('teacher'),
    directorStudents: () => directorAccounts('student'),
  };
  const ministryPages = {
    home: ministryHome,
    profile: administrativeProfile,
    ministryUpload,
    ministryPackages: () => packageListPage(true),
    ministryAccounts,
  };
  const previousTab = portalTabState(app);
  const previousLevelProgress = displayedLevelProgress();
  app.innerHTML = isMinistry()
    ? (ministryPages[page()] || ministryHome)()
    : isDirector()
      ? (directorPages[page()] || directorHome)()
      : (pages[page()] || home)();
  updateHeader();
  renderPortalNavigation($('#nav'), currentUser().role, links.filter(([id]) => id !== 'people'), page());
  bind();
  bindPortalTabs(app, previousTab);
  bindWorkspaceExtras(previousLevelProgress);
  if (typeof bindAppearance === 'function') bindAppearance();
  if (typeof bindMaxNotifications === 'function') bindMaxNotifications();
  document.title =
    ($('#app h1')?.textContent || (MINISTRY_SITE ? 'Ведомственный портал' : 'Главная')) +
    ' — ' +
    (MINISTRY_SITE ? 'МАКСимальный уровень | Министерство' : 'МАКСимальный уровень');
  queueMicrotask(maybeCelebrate);
}
function bind() {
  if (isDirector() || isMinistry()) bindProvisioning();
  $$('[data-people-role]', app).forEach(
    (button) =>
      (button.onclick = () => {
        peopleRole = button.dataset.peopleRole;
        render();
      })
  );
  $$('[data-activity]', app).forEach(
    (button) => (button.onclick = () => activityDetail(button.dataset.activity))
  );
  $('#edit-teacher-subjects')?.addEventListener('click', editTeacherSubjects);
  $('#find-my-position')?.addEventListener('click', findMyPosition);
  $$('[data-profile]', app).forEach((button) => {
    const open = () => {
      go(button.dataset.profile === currentUser()?.id
        ? 'profile'
        : 'profile?id=' + encodeURIComponent(button.dataset.profile));
    };
    button.onclick = open;
    if (button.tagName !== 'BUTTON')
      button.onkeydown = (event) => {
        if (['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          open();
        }
      };
  });
  $$('[data-achievements]', app).forEach(
    (button) => (button.onclick = () => achievementDialog(button.dataset.achievements))
  );

  $$('[data-go]', app).forEach(
    (button) => (button.onclick = () => go(button.dataset.go, button.dataset.taskTab || undefined))
  );
  $$('[data-tab]', app).forEach(
    (button) =>
      (button.onclick = () => {
        taskTab = button.dataset.tab;
        render();
      })
  );
  $$('[data-detail]', app).forEach(
    (button) => (button.onclick = () => taskDetail(button.dataset.detail))
  );
  $$('[data-review]', app).forEach(
    (button) => (button.onclick = () => reviewDialog(button.dataset.review))
  );
  $$('[data-scope]', app).forEach(
    (button) =>
      (button.onclick = () => {
        ratingScope = button.dataset.scope;
        render();
      })
  );
  $$('[data-subject]', app).forEach(
    (button) => (button.onclick = () => openSubjectTasks(button.dataset.subject))
  );
  $('#task-search')?.addEventListener('input', (event) => {
    search = event.target.value;
    const position = event.target.selectionStart;
    render();
    $('#task-search').focus();
    $('#task-search').setSelectionRange(position, position);
  });
  $('#subject-filter')?.addEventListener('change', (event) => {
    subjectFilter = event.target.value;
    render();
  });
  $('#profile-logout')?.addEventListener('click', logout);
  bindFileUpload($('#avatar-upload'), ([file]) => {
    if (file) changeAvatar(file);
  });
  $('#remove-avatar')?.addEventListener('click', () => changeAvatar(''));
  $$('[data-avatar-preset]', app).forEach((button) => {
    button.onclick = () => changeAvatar('preset:' + button.dataset.avatarPreset);
  });
  $('#show-school-directory')?.addEventListener('click', () => {
    $('#school-directory')?.scrollIntoView({ block: 'start' });
    $('#school-directory [aria-selected=true]')?.focus({ preventScroll: true });
  });
  const create = $('#create-task-form');
  if (create) {
    $('#audience-target').innerHTML = targetField('class');
    const savedCreate = readDraft('create-task');
    if (savedCreate?.targetType) $('#audience-type').value = savedCreate.targetType;
    $('#audience-target').innerHTML = targetField($('#audience-type').value);
    bindDraft(create, 'create-task', [
      'title',
      'description',
      'instructions',
      'subject',
      'points',
      'deadline',
      'targetType',
      'target',
    ]);
    $('#audience-type').onchange = (event) =>
      ($('#audience-target').innerHTML = targetField(event.target.value));
    create.onsubmit = async (event) => {
      event.preventDefault();
      if (processing) return;
      processing = true;
      const values = Object.fromEntries(new FormData(event.target));
      try {
        await mutate(() => {
          if (!isTeacher()) throw new Error('Публикация доступна учителю');
          const user = currentUser(),
            points = +values.points;
          if (
            !values.title.trim() ||
            !values.description.trim() ||
            !Number.isInteger(points) ||
            points < 1 ||
            points > 100 ||
            !values.target ||
            (!grade(values.target) && values.targetType !== 'student')
          )
            throw new Error('Проверьте название, баллы и получателей задания');
          if (
            values.targetType === 'student' &&
            !students().some((student) => student.id === values.target)
          )
            throw new Error('Выберите ученика вашей школы');
          const task = {
            ...values,
            title: values.title.trim(),
            description: values.description.trim(),
            points,
            id: uid(),
            teacherId: user.id,
            school: user.school,
            createdAt: Date.now(),
          };
          db.tasks.push(task);
          db.users
            .filter((student) => visibleTo(task, student))
            .forEach((student) =>
              notify(student.id, 'task', 'Новое задание', task.title, 'tasks', `task:${task.id}`)
            );
        });
        clearDraft('create-task');
        taskTab = 'available';
        go('tasks');
        toast('Задание опубликовано. Получателям отправлено уведомление.');
      } catch (error) {
        $('.form-error', create).textContent = error.message;
      } finally {
        processing = false;
      }
    };
  }
  $$('[data-exchange]', app).forEach(
    (button) => (button.onclick = () => exchangeDialog(button.dataset.exchange))
  );
  $$('[data-exchange-approve]', app).forEach(
    (button) => (button.onclick = () => decideExchange(button.dataset.exchangeApprove, true))
  );
  $$('[data-exchange-reject]', app).forEach(
    (button) => (button.onclick = () => decideExchange(button.dataset.exchangeReject, false))
  );
  $('#export')?.addEventListener('click', exportReport);
}
function exchangeDialog(subject) {
  const cost = SUBJECTS.find((row) => row[0] === subject)?.[1];
  const teachers = db.users.filter(
    (user) =>
      user.role === 'teacher' &&
      sameSchool(user, currentUser()) &&
      (user.subjects || []).includes(subject)
  );
  showModal(
    `<div class="sheet-header"><h2>Запрос на оценку</h2><button class="sheet-close" data-close>×</button></div><p>${esc(subject)} · ${cost} баллов</p><form id="exchange-form"><label>Учитель<select name="teacherId" required><option value="">Выберите учителя</option>${teachers.map((user) => `<option value="${user.id}">${esc(user.name)}</option>`).join('')}</select></label><p class="notice">Баллы спишутся только после одобрения. Оценку учитель выставляет отдельно.</p><button class="btn" ${teachers.length ? '' : 'disabled'}>Отправить запрос</button><p class="form-error" role="alert">${teachers.length ? '' : 'В вашей школе пока нет учителя, указавшего этот предмет.'}</p></form>`
  );
  $('#exchange-form').onsubmit = async (event) => {
    event.preventDefault();
    try {
      const teacherId = new FormData(event.target).get('teacherId');
      await mutate(() => {
        const user = currentUser();
        if (
          balance(user.id) < cost ||
          db.exchanges.some(
            (row) => row.userId === user.id && row.subject === subject && row.status === 'pending'
          )
        )
          throw new Error('Недостаточно баллов или запрос уже отправлен');
        const row = {
          id: uid(),
          userId: user.id,
          teacherId,
          subject,
          cost,
          status: 'pending',
          createdAt: Date.now(),
        };
        db.exchanges.push(row);
        notify(
          teacherId,
          'exchange-request',
          'Запрос на оценку',
          `${user.name}: ${subject}`,
          'home',
          `exchange:${row.id}`
        );
      });
      closeModal();
      render();
      toast('Запрос отправлен учителю');
    } catch (error) {
      $('.form-error', modal).textContent = error.message;
    }
  };
}
async function decideExchange(id, approved) {
  if (processing) return;
  processing = true;
  try {
    await mutate(() => {
      const row = db.exchanges.find((item) => item.id === id);
      if (!isTeacher() || row?.teacherId !== currentUser().id || row.status !== 'pending')
        throw new Error('Запрос недоступен');
      if (approved && balance(row.userId) < row.cost)
        throw new Error('У ученика недостаточно баллов');
      row.status = approved ? 'approved' : 'rejected';
      if (approved)
        db.ledger.push({
          id: uid(),
          eventId: `exchange:${id}`,
          userId: row.userId,
          amount: -row.cost,
          text: `Обмен: ${row.subject}`,
          createdAt: Date.now(),
        });
      notify(
        row.userId,
        'exchange-result',
        approved ? 'Обмен одобрен' : 'Запрос отклонён',
        row.subject,
        'exchange',
        `exchange-result:${id}`
      );
    });
    render();
    toast(approved ? 'Обмен подтверждён. Выставьте оценку в журнале.' : 'Запрос отклонён');
  } catch (error) {
    toast(error.message);
  } finally {
    processing = false;
  }
}
function exportReport() {
  const cell = (value) =>
    '"' +
    String(value)
      .replace(/^[=+@-]/, "'")
      .replace(/"/g, '""') +
    '"';
  const rows = [
    ['Задание', 'Предмет', 'Баллы', 'Получатели'],
    ...myTasks().map((task) => [
      task.title,
      task.subject,
      task.points,
      task.targetType === 'student'
        ? db.users.find((user) => user.id === task.target)?.name
        : task.target,
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'maks-report.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

$('#logout').onclick = logout;
$('#notification-bell').onclick = () =>
  isDirector() ? go('directorInbox') : isMinistry() ? go('ministryPackages') : notificationDialog();
$$('.account-avatar').forEach((button) => (button.onclick = () => go('profile')));
modal.addEventListener('click', (event) => {
  if (event.target !== modal || !modal.classList.contains('notifications-sheet')) return;
  const bounds = modal.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) closeModal();
});
modal.addEventListener('close', () => {
  if ($('#notification-bell').hasAttribute('aria-expanded') &&
      !(modal.open && modal.classList.contains('notifications-sheet'))) {
    $('#notification-bell').setAttribute('aria-expanded', 'false');
  }
  if (modal.classList.contains('credential-sheet')) modal.innerHTML = '';
  modal.oncancel = null;
  rewardOpen = false;
  if (currentUser()) queueMicrotask(maybeCelebrate);
});
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshFromServer();
});
render();
refreshFromServer(true);
setInterval(() => {
  if (!document.hidden) refreshFromServer();
}, 10000);
window.addEventListener('online', () => refreshFromServer(true));
window.addEventListener('offline', () => connectionState(false));
window.addEventListener('focus', () => {
  if (session) refreshFromServer();
});
