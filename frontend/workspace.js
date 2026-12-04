'use strict';
let taskClassChoice = '',
  taskLearnerChoice = '',
  statsDays = 30;
let registryQuery = '',
  registrySchool = '',
  registryRole = '',
  registryStatus = '',
  registryPage = 0;
let packetQuery = '',
  packetStage = '',
  packetPage = 0;

function studentMotivation() {
  return `<section class="motivation" aria-labelledby="motivation-title">
    <div class="motivation-content">
      <h2 id="motivation-title" aria-label="Маленькие шаги. Сильный прогресс.">
        <span class="motivation-title-intro" aria-hidden="true">Маленькие шаги.</span>
        <span class="motivation-title-result" aria-hidden="true">Сильный прогресс.</span>
      </h2>
      <p>Участвуй в заданиях, развивайся каждый день и открывай новые возможности.</p>
      <button type="button" class="motivation-button" data-go="tasks">
        К заданиям
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
          <path d="M4.5 15.5 15 5m-8 0h8v8"/>
        </svg>
      </button>
    </div>
    <svg class="motivation-waves" viewBox="0 0 1100 340" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="motivation-wave-high" x1="0" y1="0" x2="1" y2=".85">
          <stop stop-color="#bca2fc" stop-opacity=".22"/>
          <stop offset=".44" stop-color="#49377a" stop-opacity=".07"/>
          <stop offset=".82" stop-color="#b58cf9" stop-opacity=".13"/>
          <stop offset="1" stop-color="#7c48c6" stop-opacity=".02"/>
        </linearGradient>
        <linearGradient id="motivation-wave-low" x1=".1" y1="0" x2=".85" y2="1">
          <stop stop-color="#8b54dc" stop-opacity="0"/>
          <stop offset=".57" stop-color="#9455dc" stop-opacity=".16"/>
          <stop offset="1" stop-color="#ae77fc" stop-opacity=".29"/>
        </linearGradient>
        <linearGradient id="motivation-wave-rim">
          <stop offset=".08" stop-color="#b281ee" stop-opacity="0"/>
          <stop offset=".54" stop-color="#b18aec" stop-opacity=".23"/>
          <stop offset=".86" stop-color="#ceadff" stop-opacity=".42"/>
          <stop offset="1" stop-color="#ccb4fc" stop-opacity=".03"/>
        </linearGradient>
      </defs>
      <path d="M-18 0H835C704 33 652 139 593 239c-36 60-74 89-143 117H249c163-53 220-112 275-208 25-43 58-84 106-116-147 18-244 82-387 55C117 65 72 17-18 36Z" fill="url(#motivation-wave-high)"/>
      <path d="M665 0c-85 34-118 102-169 175-47 68-123 126-235 175" fill="none" stroke="url(#motivation-wave-rim)" stroke-opacity=".64"/>
      <path d="M281 350c168-83 248-100 402-111 153-11 307-59 429-148v264Z" fill="url(#motivation-wave-low)"/>
      <path d="M281 350c168-83 248-100 402-111 153-11 307-59 429-148" fill="none" stroke="url(#motivation-wave-rim)"/>
    </svg>
    <div class="motivation-scene" aria-hidden="true">
      <svg class="motivation-stairs" viewBox="0 0 540 340" preserveAspectRatio="xMaxYMax meet" focusable="false">
        <defs>
          <linearGradient id="motivation-step-top" x1=".1" y1="1" x2=".9" y2="0">
            <stop stop-color="#61428f" stop-opacity=".14"/>
            <stop offset=".46" stop-color="#a974e5" stop-opacity=".63"/>
            <stop offset="1" stop-color="#6b4c9b" stop-opacity=".43"/>
          </linearGradient>
          <linearGradient id="motivation-step-face" x1="0" y1="0" x2=".25" y2="1">
            <stop stop-color="#8c62c4" stop-opacity=".72"/>
            <stop offset=".49" stop-color="#503675" stop-opacity=".86"/>
            <stop offset="1" stop-color="#231735" stop-opacity=".24"/>
          </linearGradient>
          <linearGradient id="motivation-step-side" x1="0" y1=".1" x2="1" y2=".9">
            <stop stop-color="#5f428e" stop-opacity=".66"/>
            <stop offset="1" stop-color="#241834" stop-opacity=".39"/>
          </linearGradient>
          <linearGradient id="motivation-step-edge">
            <stop stop-color="#9d68df" stop-opacity="0"/>
            <stop offset=".43" stop-color="#caa5ff" stop-opacity=".69"/>
            <stop offset=".76" stop-color="#c197f6" stop-opacity=".27"/>
            <stop offset="1" stop-color="#b98afa" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="motivation-step-fade" x1="0" x2="0" y1="1" y2="0">
            <stop stop-color="#000"/>
            <stop offset=".17" stop-color="#484848"/>
            <stop offset=".42" stop-color="#ececec"/>
            <stop offset=".6" stop-color="#fff"/>
          </linearGradient>
          <linearGradient id="motivation-pole">
            <stop stop-color="#8e5e89"/><stop offset=".58" stop-color="#edd0ce"/><stop offset="1" stop-color="#ba838e"/>
          </linearGradient>
          <linearGradient id="motivation-flag" x1="0" x2="1" y1="0" y2=".8">
            <stop stop-color="#e5aaa5" stop-opacity=".73"/>
            <stop offset=".53" stop-color="#b582a2" stop-opacity=".43"/>
            <stop offset="1" stop-color="#8f62ab" stop-opacity=".2"/>
          </linearGradient>
          <radialGradient id="motivation-star-halo">
            <stop stop-color="#ffd4a5" stop-opacity=".72"/>
            <stop offset=".34" stop-color="#f2a680" stop-opacity=".29"/>
            <stop offset="1" stop-color="#dc89ae" stop-opacity="0"/>
          </radialGradient>
          <mask id="motivation-stair-floor"><rect width="540" height="340" fill="url(#motivation-step-fade)"/></mask>
        </defs>
        <g mask="url(#motivation-stair-floor)">
          <path d="M35 273C76 268 145 257 196 258l128 12c13 2 21 9 21 18v56H11v-37c0-19 5-29 24-34Z" fill="url(#motivation-step-face)"/>
          <path d="m33 274 106-30q16-4 38-3l157 12q29 3 11 17l-70 23-218-12q-35-2-24-7Z" fill="url(#motivation-step-top)"/>
          <path d="m275 293 70-23v75h-70Z" fill="url(#motivation-step-side)"/>
          <path d="M49 279c66 0 142 10 226 14l70-23" fill="none" stroke="url(#motivation-step-edge)"/>
          <path d="M140 232c21-8 106-17 141-15l107 8q24 2 24 21v98H115v-81q0-23 25-31Z" fill="url(#motivation-step-face)"/>
          <path d="m139 233 89-26q20-5 46-4l127 9q17 1 9 11l-72 21-173-6q-21 0-26-5Z" fill="url(#motivation-step-top)"/>
          <path d="m338 244 72-21v121h-72Z" fill="url(#motivation-step-side)"/>
          <path d="m151 235 187 9 72-21" fill="none" stroke="url(#motivation-step-edge)"/>
          <path d="M227 188c21-8 100-18 130-17l82 7q23 3 23 22v144H205V219q0-23 22-31Z" fill="url(#motivation-step-face)"/>
          <path d="m227 189 78-22q17-5 38-4l104 5q19 2 14 11l-62 18-152-4q-11 0-20-4Z" fill="url(#motivation-step-top)"/>
          <path d="m399 197 62-18v165h-62Z" fill="url(#motivation-step-side)"/>
          <path d="m245 192 154 5 62-18" fill="none" stroke="url(#motivation-step-edge)"/>
          <path d="M311 144c20-8 84-17 112-15l59 5q19 2 19 19v191H293V174q0-24 18-30Z" fill="url(#motivation-step-face)"/>
          <path d="m311 145 59-21q17-6 37-5l81 5q18 2 13 10l-54 17-119-2q-11-1-17-4Z" fill="url(#motivation-step-top)"/>
          <path d="m447 151 54-17v210h-54Z" fill="url(#motivation-step-side)"/>
          <path d="m324 147 123 4 54-17" fill="none" stroke="url(#motivation-step-edge)"/>
          <path d="M383 103q8-10 29-12l75 1q18 1 19 14v238H371V130q0-18 12-27Z" fill="url(#motivation-step-face)"/>
          <path d="m382 104 48-15q14-3 28-2l35 3q17 3 12 10l-42 11-67-1q-14-1-14-6Z" fill="url(#motivation-step-top)"/>
          <path d="m463 111 42-11v244h-42Z" fill="url(#motivation-step-side)"/>
          <path d="m388 108 75 3 42-11" fill="none" stroke="url(#motivation-step-edge)" stroke-width="1.2"/>
        </g>
        <ellipse cx="442" cy="95" rx="24" ry="5" fill="#eab7c6" opacity=".23"/>
        <path d="M432 95q1-4 7-4h10q5 0 7 4Z" fill="url(#motivation-pole)"/>
        <rect x="442.5" y="23" width="3" height="70" rx="1.5" fill="url(#motivation-pole)"/>
        <circle cx="444" cy="23" r="2.6" fill="#f0c4c3"/>
        <path d="M446 27c19-10 28 0 39 2 6 2 12 3 18 3l-10 12 8 10c-12 2-20-1-29-4-10-4-17-2-26 1Z" fill="url(#motivation-flag)" stroke="#f2b9c1" stroke-opacity=".25" stroke-width=".65"/>
        <circle class="motivation-star-halo" cx="471" cy="40" r="32" fill="url(#motivation-star-halo)"/>
        <path d="m471 31 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.2 6-.8Z" fill="#fff0cf"/>
      </svg>
    </div>
  </section>`;
}

let observedMotivation;
const motivationVisibility = new IntersectionObserver(([entry]) => {
  entry.target.toggleAttribute('data-motivation-offscreen', !entry.isIntersecting);
  if (entry.isIntersecting) entry.target.setAttribute('data-motivation-visible', '');
});

function bindStudentMotivation() {
  if (observedMotivation) motivationVisibility.unobserve(observedMotivation);
  const block = $('.motivation', app);
  observedMotivation = block;
  if (!block) return;
  motivationVisibility.observe(block);
  bindArtworkParallax(block, block.querySelector('.motivation-scene'), 'motivation', 3.5);
}

function bindArtworkParallax(block, scene, prefix, distance) {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const move = (offset, size) => Math.max(-distance, Math.min(distance, (offset / size - .5) * 2 * distance)) + 'px';
  let frame = 0;
  let x, y;
  block.addEventListener('pointermove', (event) => {
    if (!finePointer.matches || event.pointerType === 'touch') return;
    x = event.clientX;
    y = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const bounds = block.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      scene.style.setProperty(`--${prefix}-x`, move(x - bounds.left, bounds.width));
      scene.style.setProperty(`--${prefix}-y`, move(y - bounds.top, bounds.height));
    });
  }, { passive: true });
  block.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    scene.style.removeProperty(`--${prefix}-x`);
    scene.style.removeProperty(`--${prefix}-y`);
  });
}

function levelGlassEmblem(tier, idPrefix = 'level') {
  const plate = {
    novice: 'M28 23 70 8q10-3 21 2l12 6q8 4 8 14v40q0 12-10 18L62 109q-10 4-19 1L22 103q-11-4-11-15V45q0-15 17-22Z',
    active: 'm24 21 46-14q9-3 17 1l16 8q8 4 8 12v40q0 8-6 13l-39 26q-8 5-17 3l-27-8q-11-3-12-14L8 44q0-16 16-23Z',
    leader: 'm29 17 38-12q7-2 14 1l20 10q9 4 10 13l4 34q1 11-8 18l-31 24q-9 7-20 5l-28-6q-10-2-14-13L5 53q-3-13 6-23Z',
  }[tier];
  return `<svg class="level-emblem-art" viewBox="0 0 137 135" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${idPrefix}-plate" x1=".35" y1="0" x2=".72" y2="1">
        <stop stop-color="#a58cda" stop-opacity=".26"/><stop offset=".32" stop-color="#211a3a" stop-opacity=".66"/>
        <stop offset=".72" stop-color="#654492" stop-opacity=".54"/><stop offset="1" stop-color="#a660e3" stop-opacity=".88"/>
      </linearGradient>
      <linearGradient id="${idPrefix}-plate-edge" x1=".15" y1=".88" x2=".76" y2=".16">
        <stop stop-color="#edbcff"/><stop offset=".32" stop-color="#ab7beb" stop-opacity=".87"/>
        <stop offset=".65" stop-color="#d5bbff" stop-opacity=".94"/><stop offset="1" stop-color="#a28acb" stop-opacity=".32"/>
      </linearGradient>
      <linearGradient id="${idPrefix}-facet" x1="0" y1="0" x2=".9" y2="1">
        <stop stop-color="#f4e4ff" stop-opacity=".43"/><stop offset="1" stop-color="#ad82ed" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="${idPrefix}-emblem-halo">
        <stop stop-color="#c482ff" stop-opacity=".8"/><stop offset=".46" stop-color="#a269ed" stop-opacity=".28"/><stop offset="1" stop-color="#9970ef" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${idPrefix}-star" x1=".15" y1="0" x2=".85" y2="1">
        <stop stop-color="#fff6ff"/><stop offset=".42" stop-color="#e4c1ff"/><stop offset="1" stop-color="#a368eb"/>
      </linearGradient>
    </defs>
    <ellipse class="level-emblem-halo" cx="42" cy="105" rx="39" ry="28" fill="url(#${idPrefix}-emblem-halo)" opacity=".63"/>
    <path d="${plate}" transform="translate(20 17) scale(.96)" fill="#513579" fill-opacity=".49" stroke="#a685d2" stroke-opacity=".26"/>
    <path d="${plate}" transform="translate(4 15) scale(.95)" fill="url(#${idPrefix}-plate)" opacity=".67" stroke="#ad8ada" stroke-opacity=".42"/>
    <g transform="translate(8 2)">
      <path d="${plate}" fill="url(#${idPrefix}-plate)" stroke="url(#${idPrefix}-plate-edge)" stroke-width="1.6"/>
      <path d="M20 37C35 29 55 20 76 13c10-2 20 2 29 7-29-3-54 10-70 23L17 60Z" fill="url(#${idPrefix}-facet)" opacity=".6"/>
      ${tier === 'leader' ? '<path d="m21 43 14-16 41-13 24 13 5 38-40 33-40-10Z" fill="none" stroke="#d8bbfa" stroke-opacity=".4"/>' : ''}
      <circle cx="61" cy="59" r="32" fill="url(#${idPrefix}-emblem-halo)" opacity=".53"/>
      <path d="M61 36c3 15 7 19 22 23-15 3-19 7-22 22-4-15-8-19-22-22 14-4 18-8 22-23Z" fill="url(#${idPrefix}-star)"/>
      <path d="M61 36v23L39 59c14-4 18-8 22-23Zm0 23h22c-15 3-19 7-22 22Z" fill="#fff4ff" opacity=".48"/>
      ${tier !== 'novice' ? '<path d="M84 39q1-5 6-6-5-1-6-6-1 5-6 6 5 1 6 6Z" fill="#e5cbff" opacity=".8"/>' : ''}
      ${tier === 'leader' ? '<path d="M32 74q1-4 5-5-4-1-5-5-1 4-5 5 4 1 5 5Z" fill="#c19cf7" opacity=".8"/>' : ''}
    </g>
  </svg>`;
}

function studentLevelProgress(points) {
  const level = levelName(points);
  const tier = level === 'Лидер' ? 'leader' : level === 'Активный' ? 'active' : 'novice';
  const target = tier === 'novice' ? 60 : 120;
  const progress = Math.min(100, (points / target) * 100);
  const percent = Math.round(progress);
  const label = tier === 'leader' ? 'Максимальный уровень достигнут' : tier === 'novice' ? 'До уровня «Активный»' : 'До уровня «Лидер»';
  const experienceText = new Intl.NumberFormat('ru-RU').format(points);
  const experienceUnit = { one: 'балл', few: 'балла', many: 'баллов' }[new Intl.PluralRules('ru-RU').select(points)] || 'баллов';
  return `<section class="level-progress-card" data-level="${tier}" aria-labelledby="student-level-title">
    <svg class="level-landscape" viewBox="0 0 380 215" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="level-sky-fade">
          <stop stop-color="#000"/><stop offset=".36" stop-color="#b7b7b7"/><stop offset=".68" stop-color="#fff"/>
        </linearGradient>
        <linearGradient id="level-ridge" x1="0" y1="0" x2=".75" y2="1">
          <stop stop-color="#9868d5" stop-opacity=".58"/><stop offset=".56" stop-color="#4f347a" stop-opacity=".48"/><stop offset="1" stop-color="#2c1e46" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="level-summit-edge">
          <stop stop-color="#8354c8" stop-opacity="0"/><stop offset=".67" stop-color="#a275e3" stop-opacity=".47"/>
          <stop offset=".76" stop-color="#ddbcff" stop-opacity=".9"/><stop offset="1" stop-color="#9270cd" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="level-trail" x1="0" y1="1" x2="1" y2="0">
          <stop stop-color="#7e56c8" stop-opacity="0"/><stop offset=".57" stop-color="#ae82ec" stop-opacity=".76"/><stop offset="1" stop-color="#b780f2" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="level-flag">
          <stop stop-color="#f2d8ff"/><stop offset="1" stop-color="#a36ee4" stop-opacity=".38"/>
        </linearGradient>
        <radialGradient id="level-summit-light">
          <stop stop-color="#deb0ff" stop-opacity=".73"/><stop offset=".38" stop-color="#a374e9" stop-opacity=".29"/><stop offset="1" stop-color="#8754d7" stop-opacity="0"/>
        </radialGradient>
        <mask id="level-landscape-mask"><rect width="380" height="215" fill="url(#level-sky-fade)"/></mask>
      </defs>
      <g mask="url(#level-landscape-mask)">
        <path d="M-8 180C45 149 83 141 125 107c28-23 46-22 71-34 18-9 39-22 52-16 21 9 55 11 139 30v130H-8Z" fill="url(#level-ridge)" opacity=".36"/>
        <path d="M-4 194c48-14 89-29 125-59 25-22 43-19 60-17 31 3 57-56 100-70 14-4 36 15 60 25 22 9 36 12 49 16v126H-4Z" fill="url(#level-ridge)"/>
        <path d="M-4 194c48-14 89-29 125-59 25-22 43-19 60-17 31 3 57-56 100-70 14-4 36 15 60 25 22 9 36 12 49 16" fill="none" stroke="url(#level-summit-edge)" stroke-width="1.3"/>
        <path d="M111 213c54-23 91-42 139-61 51-21 87-41 66-57-20-15-62-14-55-28 3-6 12-12 20-19" fill="none" stroke="url(#level-trail)" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M166 216c51-34 88-28 149-74 20-15 59-27 73-30v104Z" fill="url(#level-ridge)" opacity=".3"/>
        <ellipse class="level-summit-glow" cx="281" cy="49" rx="45" ry="33" fill="url(#level-summit-light)"/>
      </g>
      <rect x="280" y="14" width="1.8" height="34" rx=".9" fill="#eacfff"/>
      <path d="M282 15c11-4 14 4 26 4l-6 5 5 6c-12 3-16-4-25 0Z" fill="url(#level-flag)"/>
    </svg>
    <h2 id="student-level-title">Твой следующий уровень</h2>
    <div class="level-progress-identity">
      <div class="level-emblem">${levelGlassEmblem(tier)}</div>
      <div><strong class="level-progress-name">${level}</strong><p class="level-progress-xp">${experienceText} ${experienceUnit} опыта</p></div>
    </div>
    <div class="level-progress-details">
      <div class="level-progress-label"><span>${label}</span><strong>${percent}%</strong></div>
      <div class="level-progress-track" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
        <span class="level-progress-fill" style="--level-width:${progress}%"></span>
      </div>
      <p class="level-progress-note">
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true" focusable="false"><rect x="2" y="2" width="16" height="16" rx="5"/><path d="M10 9v5m0-8v.4"/></svg>
        <span>Опыт начисляется после подтверждения учителем. Обмен баллов не уменьшает твой уровень.</span>
      </p>
    </div>
  </section>`;
}

let observedLevelProgress;
const levelProgressVisibility = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const card = entry.target;
    card.toggleAttribute('data-level-offscreen', !entry.isIntersecting);
    if (entry.isIntersecting) card.setAttribute('data-level-visible', '');
  }
});

function displayedLevelProgress() {
  const fill = $('.level-progress-card[data-level-visible] .level-progress-fill', app);
  const trackWidth = fill?.parentElement.clientWidth;
  return trackWidth ? 100 * fill.getBoundingClientRect().width / trackWidth : 0;
}

function bindStudentLevelProgress(previous) {
  if (observedLevelProgress) levelProgressVisibility.unobserve(observedLevelProgress);
  observedLevelProgress = $('.level-progress-card', app);
  if (!observedLevelProgress) return;
  const fill = observedLevelProgress.querySelector('.level-progress-fill');
  const target = parseFloat(fill.style.getPropertyValue('--level-width'));
  if (Math.abs(previous - target) > .1) {
    fill.style.setProperty('--level-from', `${previous}%`);
    observedLevelProgress.setAttribute('data-level-animate', '');
  }
  levelProgressVisibility.observe(observedLevelProgress);
  bindArtworkParallax(observedLevelProgress, observedLevelProgress.querySelector('.level-emblem'), 'level-emblem', 2.6);
}

function nextActions() {
  if (!currentUser() || isDirector() || isMinistry()) return '';
  let title = '',
    description = '',
    action = '';
  if (isTeacher()) {
    const work = db.submissions
      .filter((s) => s.status === 'pending' && myTasks().some((t) => t.id === s.taskId))
      .sort((a, b) => a.createdAt - b.createdAt)[0];
    const request = exchangeRequestsPending()[0];
    if (work) {
      title = 'Работа ждёт вашей проверки';
      description = db.tasks.find((t) => t.id === work.taskId)?.title;
      action = `<button class="btn" data-review="${work.id}">Проверить работу</button>`;
    } else if (request) {
      title = 'Новый запрос на оценку';
      description = request.subject;
      action = '<button class="btn" data-go="exchange">Открыть запросы</button>';
    } else {
      title = 'Всё проверено';
      description = 'Можно подготовить следующее задание для класса.';
      action = '<button class="btn soft" data-go="create">Создать задание</button>';
    }
  } else {
    const revision = myTasks().find((t) => !t.archived && taskStatus(t) === 'rejected');
    const nearest = myTasks()
      .filter((t) => !t.archived && taskStatus(t) === 'available')
      .sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
    if (revision) {
      title = 'Работа на доработке';
      description = mySubmission(revision.id)?.teacherComment || revision.title;
      action = `<button class="btn" data-detail="${revision.id}">Посмотреть замечания</button>`;
    } else if (nearest) {
      title = nearest.deadline < today() ? 'Проверь срок задания' : 'Ближайшее задание';
      description = nearest.title + ' · ' + dateLabel(nearest.deadline);
      action = `<button class="btn" data-detail="${nearest.id}">Открыть задание</button>`;
    } else {
      title = 'Ты всё отправил';
      description = 'Результаты и комментарии учителей доступны в истории.';
      action = '<button class="btn soft" data-go="history">Открыть историю</button>';
    }
  }
  return `<section class="card next-action" aria-label="Следующее действие"><div><small>Что сделать дальше</small><h2>${esc(title)}</h2><p>${esc(description)}</p></div>${action}</section>`;
}
function exchangeRequestsPending() {
  return db.exchanges.filter((r) => r.teacherId === currentUser()?.id && r.status === 'pending');
}
function taskTools(task) {
  if (!isTeacher()) return '';
  const hasAnswers = db.submissions.some((s) => s.taskId === task.id);
  return `<div class="task-tools">${!task.archived && !hasAnswers ? `<button class="link" data-task-edit="${task.id}">Исправить условия</button>` : ''}<button class="link" data-task-archive="${task.id}">${task.archived ? 'Вернуть из архива' : 'В архив'}</button></div>`;
}
function teacherFilters(leading = '') {
  if (!isTeacher()) return '';
  const classes = [...new Set(students().map((u) => u.className))].sort((a, b) =>
    a.localeCompare(b, 'ru', { numeric: true })
  );
  return `<div class="filters">${leading}<select id="task-class" aria-label="Класс"><option value="">Все классы</option>${classes.map((c) => `<option ${c === taskClassChoice ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><input id="task-learner" aria-label="Ученик" placeholder="Найти ученика по ФИО" value="${esc(taskLearnerChoice)}"></div>`;
}
function matchingLearner(row) {
  const user = db.users.find((u) => u.id === row.userId);
  return (
    user &&
    (!taskClassChoice || classKey(user.className) === classKey(taskClassChoice)) &&
    user.name.toLocaleLowerCase('ru').includes(taskLearnerChoice.toLocaleLowerCase('ru'))
  );
}
function openNotificationTarget(row) {
  const [kind, id] = (row.eventId || '').split(':');
  const submission = db.submissions.find((s) => s.id === (row.submissionId || id));
  const task = db.tasks.find((t) => t.id === (kind === 'task' ? id : submission?.taskId));
  if (row.type === 'level') {
    achievementDialog(currentUser().id);
    return;
  }
  if (task) {
    if (isTeacher() && submission) reviewDialog(submission.id);
    else taskDetail(task.id);
    return;
  }
  go(
    row.target,
    row.type === 'reward' ? 'completed' : row.type === 'review' ? 'pending' : undefined
  );
}
function workspaceStats() {
  const all = myTasks(),
    cutoff = Date.now() - statsDays * 86400000;
  const rows = db.submissions.filter(
    (s) => all.some((t) => t.id === s.taskId) && s.createdAt >= cutoff && matchingLearner(s)
  );
  const approved = rows.filter((s) => s.status === 'approved'),
    pending = rows.filter((s) => s.status === 'pending'),
    returned = rows.filter((s) => s.status === 'rejected' && s.reviewOutcome !== 'rejected');
  const checked = rows.filter((s) => s.checkedAt),
    hours = checked.length
      ? Math.round(
          checked.reduce((n, s) => n + Math.max(0, s.checkedAt - s.createdAt), 0) /
            checked.length /
            3600000
        )
      : null;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return {
      label: d.toLocaleDateString('ru', { weekday: 'short' }),
      count: rows.filter((s) => s.createdAt >= start && s.createdAt < start + 86400000).length,
    };
  });
  const maximum = Math.max(1, ...days.map((d) => d.count));
  const period = `<select id="stats-period" aria-label="Период">
    ${[7, 30, 90, 365].map((n) => `<option value="${n}" ${statsDays === n ? 'selected' : ''}>За ${n} дней</option>`).join('')}
  </select>`;
  const metrics = [
    [navIcon('tasks'), 'Принято работ', approved.length],
    [navIcon('history'), 'Ожидают проверки', pending.length],
    [revisionSymbol(), 'На доработке', returned.length],
  ];
  return (
    heading(
      'Статистика',
      'Показатели рассчитаны по работам ваших учеников.',
      '<button type="button" class="btn outline" id="export-results">Скачать результаты CSV</button>'
    ) +
    `<div class="teacher-statistics">
      ${teacherFilters(period)}
      <dl class="stats-metrics">${metrics.map(([icon, label, count]) => `<div class="stats-glass">
        <span class="stats-icon" aria-hidden="true">${icon}</span>
        <dt>${label}</dt><dd>${count}</dd>
      </div>`).join('')}</dl>
      <section class="stats-glass stats-overview" aria-labelledby="stats-week-title">
        <div>
          <h2 id="stats-week-title">Поступление работ за неделю</h2>
          <ul class="stats-chart" aria-labelledby="stats-week-title">${days.map((day) => `<li>
            <strong>${day.count}</strong>
            <span class="stats-chart-track" aria-hidden="true"><span style="--stats-bar-size:${(day.count / maximum) * 100}%"></span></span>
            <small>${day.label}</small>
          </li>`).join('')}</ul>
        </div>
        <dl class="stats-indicators">
          <div><dt>Доля принятых работ</dt><dd>${rows.length ? Math.round((approved.length / rows.length) * 100) + '%' : 'Пока нет данных'}</dd></div>
          <div><dt>Среднее ожидание решения</dt><dd>${hours === null ? 'Пока нет данных' : hours < 1 ? 'Меньше часа' : hours + ' ч'}</dd></div>
        </dl>
      </section>
      <section aria-labelledby="stats-work-title">
        <h2 id="stats-work-title">Работы учеников</h2>
        <div class="task-list stats-work-list">${rows.map((submission) => {
          const task = all.find((t) => t.id === submission.taskId);
          const user = db.users.find((u) => u.id === submission.userId);
          const status = submission.status === 'rejected' ? submission.reviewOutcome || 'revision' : submission.status;
          return `<article class="task subject-photo" ${subjectPhotoStyle(task.subject)}>
            <div class="task-body"><h3>${esc(task.title)}</h3>
              <div class="meta"><span>${esc(user?.name)}${user?.className ? ' · ' + esc(user.className) : ''}</span>
                <span class="activity-status" data-status="${esc(status)}">${status === 'rejected' ? 'Отклонено' : statusText[submission.status]}</span>
              </div>
            </div>
            <button type="button" class="btn outline" data-review="${submission.id}">Открыть работу</button>
          </article>`;
        }).join('') || empty('Работ за этот период нет', 'Измените период или фильтры.')}</div>
      </section>
    </div>`
  );
}
function exportResults() {
  const tasks = myTasks(),
    cutoff = Date.now() - statsDays * 86400000;
  const rows = [
    [
      'Ученик',
      'Класс',
      'Задание',
      'Предмет',
      'Результат',
      'Баллы',
      'Отправлено',
      'Проверено',
      'Комментарий',
    ],
  ];
  for (const s of db.submissions.filter(
    (s) => tasks.some((t) => t.id === s.taskId) && s.createdAt >= cutoff && matchingLearner(s)
  )) {
    const t = tasks.find((t) => t.id === s.taskId),
      u = db.users.find((u) => u.id === s.userId);
    rows.push([
      u?.name,
      u?.className,
      t.title,
      t.subject,
      s.status === 'rejected' && s.reviewOutcome === 'rejected'
        ? 'Отклонено'
        : statusText[s.status],
      s.status === 'approved' ? t.points : 0,
      new Date(s.createdAt).toISOString(),
      s.checkedAt ? new Date(s.checkedAt).toISOString() : '',
      s.teacherComment || '',
    ]);
  }
  const cell = (value) =>
    '"' +
    String(value ?? '')
      .replace(/^[\s]*[=+@-]/, (m) => "'" + m)
      .replace(/"/g, '""') +
    '"';
  downloadText(rows.map((row) => row.map(cell).join(';')).join('\r\n'), 'results.csv', 'text/csv');
}
function editTaskDialog(identity) {
  const task = myTasks().find((t) => t.id === identity);
  if (!task || !isTeacher()) return;
  showModal(
    `<div class="sheet-header"><h2>Исправить условия</h2><button class="sheet-close" data-close aria-label="Закрыть">×</button></div><form id="edit-task-form" class="issued-code-body"><p class="notice">Редактирование доступно до первой сдачи. Баллы и адресаты сохраняются.</p><label>Название<input name="title" maxlength="120" required value="${esc(task.title)}"></label><label>Описание<textarea name="description" maxlength="3000" required>${esc(task.description)}</textarea></label><label>Как выполнить<textarea name="instructions" maxlength="2000">${esc(task.instructions)}</textarea></label><button class="btn">Сохранить условия</button><p class="form-error" role="alert"></p></form>`,
    'task-sheet'
  );
  const form = $('#edit-task-form');
  bindDraft(form, 'edit-task:' + identity, ['title', 'description', 'instructions']);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = $('.btn', form);
    button.disabled = true;
    try {
      acceptState(
        await api('tasks/update', { taskId: identity, ...Object.fromEntries(new FormData(form)) })
      );
      clearDraft('edit-task:' + identity);
      closeModal();
      render();
      toast('Условия обновлены');
    } catch (error) {
      $('.form-error', form).textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}
let observedExchangeRequests;
const exchangeRequestVisibility = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) target.setAttribute('data-requests-visible', '');
  }
});

function bindWorkspaceExtras(previousLevelProgress) {
  bindStudentMotivation();
  bindStudentLevelProgress(previousLevelProgress);
  const exchangeRequests = $('.exchange-requests', app);
  if (observedExchangeRequests) exchangeRequestVisibility.unobserve(observedExchangeRequests);
  if (exchangeRequests) {
    if (observedExchangeRequests?.hasAttribute('data-requests-visible'))
      exchangeRequests.setAttribute('data-requests-settled', '');
    exchangeRequestVisibility.observe(exchangeRequests);
  }
  observedExchangeRequests = exchangeRequests;
  bindDatePickers(app);
  if (!$('#connection-status'))
    app.insertAdjacentHTML(
      'beforebegin',
      '<div id="connection-status" class="connection-banner" role="status" hidden></div>'
    );
  connectionState(connectionAvailable);
  if (page() === 'home') {
    $('.heading', app)?.insertAdjacentHTML('afterend', nextActions());
    $$('[data-detail]', app).forEach((b) => (b.onclick = () => taskDetail(b.dataset.detail)));
    $$('[data-review]', app).forEach((b) => (b.onclick = () => reviewDialog(b.dataset.review)));
    $$('[data-go]', app).forEach((b) => (b.onclick = () => go(b.dataset.go, b.dataset.taskTab)));
  }
  if (page() === 'tasks') {
    $('.heading', app)?.insertAdjacentHTML(
      'beforeend',
      '<button class="btn outline" id="export-calendar">Сроки в календарь</button>'
    );
    $('#export-calendar').onclick = () => {
      const data = calendarFile(
        myTasks().filter((t) => isTeacher() || taskStatus(t) !== 'approved'),
        'Школьные задания'
      );
      const url = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'school-tasks.ics';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }
  $$('[data-task-edit]', app).forEach(
    (b) => (b.onclick = () => editTaskDialog(b.dataset.taskEdit))
  );
  $$('[data-task-archive]', app).forEach(
    (b) =>
      (b.onclick = async () => {
        const task = myTasks().find((t) => t.id === b.dataset.taskArchive);
        b.disabled = true;
        try {
          acceptState(await api('tasks/update', { taskId: task.id, archived: !task.archived }));
          render();
          toast(task.archived ? 'Задание возвращено' : 'Задание в архиве. История сохранена.');
        } catch (e) {
          toast(e.message);
          b.disabled = false;
        }
      })
  );
  $('#task-class')?.addEventListener('change', (e) => {
    taskClassChoice = e.target.value;
    render();
  });
  $('#task-learner')?.addEventListener('input', (e) => {
    taskLearnerChoice = e.target.value;
    const pos = e.target.selectionStart;
    render();
    $('#task-learner').focus();
    $('#task-learner').setSelectionRange(pos, pos);
  });
  $('#stats-period')?.addEventListener('change', (e) => {
    statsDays = Number(e.target.value);
    render();
  });
  $('#export-results')?.addEventListener('click', exportResults);
  bindRegistryFilters();
}
function bindRegistryFilters() {
  for (const [id, set] of [
    ['registry-school', (v) => (registrySchool = v)],
    ['registry-role', (v) => (registryRole = v)],
    ['registry-status', (v) => (registryStatus = v)],
    ['packet-stage', (v) => (packetStage = v)],
  ])
    $('#' + id)?.addEventListener('change', (e) => {
      set(e.target.value);
      registryPage = 0;
      packetPage = 0;
      render();
    });
  for (const [id, set] of [
    ['registry-query', (v) => (registryQuery = v)],
    ['packet-query', (v) => (packetQuery = v)],
  ])
    $('#' + id)?.addEventListener('input', (e) => {
      set(e.target.value);
      registryPage = 0;
      packetPage = 0;
      const pos = e.target.selectionStart;
      render();
      $('#' + id).focus();
      $('#' + id).setSelectionRange(pos, pos);
    });
  $$('[data-registry-page]').forEach(
    (b) =>
      (b.onclick = () => {
        registryPage = Number(b.dataset.registryPage);
        render();
      })
  );
  $$('[data-packet-page]').forEach(
    (b) =>
      (b.onclick = () => {
        packetPage = Number(b.dataset.packetPage);
        render();
      })
  );
}

let activeDatePicker = null;
let datePickerEventsBound = false;
function bindDatePickers(root = document) {
  const iso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  };
  if (!datePickerEventsBound) {
    datePickerEventsBound = true;
    document.addEventListener('pointerdown', (e) => {
      if (activeDatePicker && !activeDatePicker.host.contains(e.target)) activeDatePicker.close();
    });
    document.addEventListener('focusin', (e) => {
      if (activeDatePicker && !activeDatePicker.host.contains(e.target)) activeDatePicker.close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeDatePicker) {
        e.preventDefault();
        activeDatePicker.close(true);
      }
    });
  }
  root.querySelectorAll('input[type="date"]:not([data-calendar-ready])').forEach((input) => {
    input.dataset.calendarReady = 'true';
    const host = document.createElement('div');
    host.className = 'date-picker';
    input.before(host);
    host.append(input);
    input.classList.add('date-picker-native');
    input.tabIndex = -1;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'date-picker-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    const popup = document.createElement('div');
    popup.className = 'date-picker-panel';
    popup.hidden = true;
    popup.id =
      'date-calendar-' +
      (input.id || input.name || 'date') +
      '-' +
      Math.random().toString(36).slice(2, 8);
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', 'Выбрать срок выполнения');
    trigger.setAttribute('aria-controls', popup.id);
    host.append(trigger, popup);
    const calendarIcon =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4M17 3v4M3 11h18M8 15h2M14 15h2"/></svg>';
    let view, focused;
    const allowed = (s) => (!input.min || s >= input.min) && (!input.max || s <= input.max);
    const limit = (s) =>
      input.min && s < input.min ? input.min : input.max && s > input.max ? input.max : s;
    const todayDate = () => iso(new Date());
    const update = () => {
      trigger.innerHTML = `<span>${input.value ? parse(input.value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Выберите дату'}</span>${calendarIcon}`;
      trigger.classList.toggle('has-value', Boolean(input.value));
      trigger.setAttribute(
        'aria-label',
        'Срок выполнения: ' +
          (input.value ? parse(input.value).toLocaleDateString('ru-RU') : 'дата не выбрана')
      );
    };
    const close = (restoreFocus = false) => {
      popup.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (activeDatePicker?.host === host) activeDatePicker = null;
      if (restoreFocus) trigger.focus();
    };
    const choose = (s) => {
      if (s && !allowed(s)) return;
      input.value = s;
      trigger.removeAttribute('aria-invalid');
      update();
      close(true);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const renderCalendar = (focusDay = false) => {
      const first = new Date(view.getFullYear(), view.getMonth(), 1, 12),
        offset = (first.getDay() + 6) % 7;
      const prevEnd = iso(new Date(view.getFullYear(), view.getMonth(), 0, 12));
      const nextStart = iso(new Date(view.getFullYear(), view.getMonth() + 1, 1, 12));
      const heading = view
        .toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
        .replace(/\s*г\.$/, '');
      popup.innerHTML = `<div class="date-picker-heading"><span aria-live="polite">${heading}</span><div><button type="button" data-month="-1" aria-label="Предыдущий месяц" ${input.min && prevEnd < input.min ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><button type="button" data-month="1" aria-label="Следующий месяц" ${input.max && nextStart > input.max ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button></div></div><div class="date-picker-week" aria-hidden="true">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => `<span>${d}</span>`).join('')}</div><div class="date-picker-days" role="group" aria-label="Дни месяца">${Array.from(
        { length: 42 },
        (_, i) => {
          const d = new Date(first.getFullYear(), first.getMonth(), i - offset + 1, 12),
            s = iso(d),
            selected = s === input.value;
          return `<button type="button" data-date="${s}" class="${d.getMonth() !== view.getMonth() ? 'outside ' : ''}${s === todayDate() ? 'today ' : ''}${selected ? 'selected' : ''}" aria-label="${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}" aria-pressed="${selected}" ${s === todayDate() ? 'aria-current="date"' : ''} tabindex="${s === focused ? '0' : '-1'}" ${allowed(s) ? '' : 'disabled'}>${d.getDate()}</button>`;
        }
      ).join(
        ''
      )}</div><div class="date-picker-footer"><button type="button" data-clear>Очистить</button><button type="button" data-today ${allowed(todayDate()) ? '' : 'disabled'}>Сегодня</button></div>`;
      popup
        .querySelectorAll('[data-date]')
        .forEach((b) => (b.onclick = () => choose(b.dataset.date)));
      popup.querySelectorAll('[data-month]').forEach(
        (b) =>
          (b.onclick = () => {
            view = new Date(view.getFullYear(), view.getMonth() + Number(b.dataset.month), 1, 12);
            focused = limit(iso(view));
            renderCalendar(true);
          })
      );
      popup.querySelector('[data-clear]').onclick = () => choose('');
      popup.querySelector('[data-today]').onclick = () => choose(todayDate());
      if (focusDay) popup.querySelector(`[data-date="${focused}"]:not(:disabled)`)?.focus();
    };
    const open = () => {
      activeDatePicker?.close();
      focused = limit(input.value || todayDate());
      view = parse(focused);
      popup.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      activeDatePicker = { host, close };
      renderCalendar(true);
    };
    trigger.onclick = () => (popup.hidden ? open() : close());
    trigger.onkeydown = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        open();
      }
    };
    popup.onkeydown = (e) => {
      const button = e.target.closest('[data-date]');
      if (!button) return;
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (delta === undefined && !['Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) return;
      e.preventDefault();
      const d = parse(button.dataset.date);
      if (delta !== undefined) d.setDate(d.getDate() + delta);
      else if (e.key === 'Home') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      else if (e.key === 'End') d.setDate(d.getDate() + 6 - ((d.getDay() + 6) % 7));
      else {
        const day = d.getDate();
        d.setDate(1);
        d.setMonth(d.getMonth() + (e.key === 'PageUp' ? -1 : 1));
        d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
      }
      focused = limit(iso(d));
      view = parse(focused);
      renderCalendar(true);
    };
    input.addEventListener('input', update);
    input.addEventListener('change', update);
    input.addEventListener('invalid', (e) => {
      e.preventDefault();
      trigger.setAttribute('aria-invalid', 'true');
      open();
    });
    input.addEventListener('click', (e) => e.preventDefault());
    input.form?.addEventListener('reset', () =>
      setTimeout(() => {
        close();
        update();
      }, 0)
    );
    update();
  });
}
