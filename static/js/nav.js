/* =========================================================
   НАВИГАЦИЯ / РОЛИ / РЕНДЕР
========================================================= */
const ALL_TAB_IDS = ['dashboard','structure','employees','schedule','rates','tasks','retail','wholesale','clients','deals','receivables','payroll','reports','analytics','cashreports','accounts','audit'];
const TAB_LABELS = {dashboard:'Дашборд',structure:'Города и точки',employees:'Сотрудники',schedule:'График',rates:'Ставки графика',tasks:'Задачи',retail:'Розница',wholesale:'Опт',clients:'Клиенты',deals:'Сделки',receivables:'Дебиторка',payroll:'Зарплата',reports:'Отчеты',analytics:'Аналитика',cashreports:'Кассовые отчёты',accounts:'Доступы',audit:'Журнал действий'};

const ROLES = {
  director:   {label:'Директор сети'},
  citydir:    {label:'Директор города'},
  manager:    {label:'Менеджер'},
  retailhead: {label:'Старший розницы'},
  senior_seller: {label:'Старший продавец'},
  wholesale:  {label:'Оптовый менеджер'},
  seller:     {label:'Продавец'},
};
const ROLE_PERM_TEMPLATE = {
  director:   ['schedule.manage','tasks.create','tasks.manage','tasks.status','sales.manage','clients.manage','finance.manage','reports.view','users.manage','audit.view'],
  citydir:    ['schedule.manage','tasks.create','tasks.manage','tasks.status','sales.manage','clients.manage','finance.manage','reports.view'],
  manager:    ['tasks.create','tasks.manage','tasks.status','sales.manage','clients.manage','reports.view'],
  retailhead: ['schedule.manage','tasks.create','tasks.manage','tasks.status','sales.manage','reports.view'],
  senior_seller: ['tasks.create','tasks.status','sales.own'],
  wholesale:  ['tasks.create','tasks.status','clients.manage','sales.manage'],
  seller:     ['tasks.status','sales.own'],
};
const ROLE_TAB_TEMPLATE = {};
const NAV = [
  {id:'dashboard', label:'Дашборд', ic:'▣', roles:['director','citydir','manager','retailhead','senior_seller','wholesale','seller']},
  {id:'structure', label:'Города и точки', ic:'⌂', roles:['director','citydir']},
  {id:'employees', label:'Сотрудники', ic:'☺', roles:['director','citydir','retailhead']},
  {id:'schedule',  label:'График', ic:'▤', roles:['director','citydir','manager','retailhead','senior_seller','wholesale','seller']},
  {id:'rates', label:'Ставки графика', ic:'₸', roles:['director','citydir']},
  {id:'tasks',     label:'Задачи', ic:'✓', roles:['director','citydir','manager','retailhead','senior_seller','wholesale','seller']},
  {id:'retail',    label:'Розница', ic:'₽', roles:['director','citydir','manager','retailhead','senior_seller','seller']},
  {id:'wholesale', label:'Опт', ic:'⇄', roles:['director','citydir','manager','wholesale']},
  {id:'clients', label:'Клиенты', ic:'☺', roles:['director','citydir','manager','wholesale','retailhead']},
  {id:'deals', label:'Сделки', ic:'◇', roles:['director','citydir','manager','wholesale','retailhead']},
  {id:'receivables', label:'Дебиторка', ic:'!', roles:['director','citydir','manager','wholesale']},
  {id:'payroll',   label:'Зарплата', ic:'$', roles:['director','citydir']},
  {id:'reports',   label:'Отчеты', ic:'▦', roles:['director','citydir','manager']},
  {id:'analytics', label:'Аналитика', ic:'◈', roles:['director','citydir','manager','retailhead']},
  {id:'cashreports', label:'Кассовые отчёты', ic:'▧', roles:['director','citydir','retailhead','senior_seller']},
  {id:'accounts', label:'Доступы и логины', ic:'⚿', roles:['director']},
  {id:'audit', label:'Журнал действий', ic:'≡', roles:['director']},
];
Object.keys(ROLES).forEach(role=>{ ROLE_TAB_TEMPLATE[role] = NAV.filter(n=>n.roles.includes(role) && n.id!=='accounts' && n.id!=='audit').map(n=>n.id); });

let currentTab = 'dashboard';
let currentRole = 'director';

function buildNav(){
  const nav = document.getElementById('navlist');
  nav.innerHTML = '';
  NAV.filter(n=>n.roles.includes(currentRole) && allowedTab(n.id)).forEach(n=>{
    const b = document.createElement('button');
    b.className = 'navbtn' + (n.id===currentTab?' active':'');
    b.innerHTML = `<span class="ic">${n.ic}</span>${n.label}`;
    b.addEventListener('click', ()=>{ currentTab=n.id; render(); });
    nav.appendChild(b);
  });
  const roleSel = document.getElementById('role-select');
  if(!roleSel.dataset.built){
    Object.entries(ROLES).forEach(([k,v])=>{
      const o = document.createElement('option'); o.value=k; o.textContent=v.label; roleSel.appendChild(o);
    });
    roleSel.value = currentRole;
    roleSel.addEventListener('change', ()=>{
      currentRole = roleSel.value;
      if(!NAV.find(n=>n.id===currentTab)?.roles.includes(currentRole) || !allowedTab(currentTab)){
        currentTab = NAV.filter(n=>n.roles.includes(currentRole) && allowedTab(n.id))[0]?.id || 'dashboard';
      }
      render();
    });
    roleSel.dataset.built='1';
  }
  roleSel.value = currentRole;
  const resetBtn = document.getElementById('role-reset-btn');
  const ownRole = currentUser?.role || 'director';
  if(resetBtn){
    resetBtn.style.display = (currentUser?.isAdmin && currentRole!==ownRole) ? '' : 'none';
    resetBtn.onclick = ()=>{
      currentRole = ownRole;
      roleSel.value = ownRole;
      if(!NAV.find(n=>n.id===currentTab)?.roles.includes(currentRole) || !allowedTab(currentTab)){
        currentTab = NAV.filter(n=>n.roles.includes(currentRole) && allowedTab(n.id))[0]?.id || 'dashboard';
      }
      render();
    };
  }
}

const TITLES = {
  dashboard:'Дашборд', structure:'Города и точки', employees:'Сотрудники', schedule:'График', rates:'Ставки графика',
  tasks:'Задачи', retail:'Розница', wholesale:'Опт', clients:'Клиенты', deals:'Сделки',
  receivables:'Дебиторская задолженность', payroll:'Зарплата', reports:'Отчеты', analytics:'Аналитика', cashreports:'Кассовые отчёты', accounts:'Доступы и логины', audit:'Журнал действий'
};
const RENDERERS = {};

function render(){
  if(!allowedTab(currentTab)) currentTab = NAV.find(n=>allowedTab(n.id))?.id || 'dashboard';
  buildNav();
  document.getElementById('page-title').textContent = TITLES[currentTab];
  document.getElementById('current-user').textContent = currentUser ? currentUser.displayName+' · '+(currentUser.isAdmin?'Администратор':(ROLES[currentUser.role]?.label||currentUser.role)) : '';
  updateNotifBadge();
  document.getElementById('role-wrap').style.display = currentUser?.isAdmin ? '' : 'none';
  const view = document.getElementById('view');
  const note = storageAvailable ? '' : `<div class="storage-note show">Серверное хранилище недоступно — изменения сохраняются только до обновления страницы.</div>`;
  view.innerHTML = note + (RENDERERS[currentTab] ? RENDERERS[currentTab]() : '<div class="empty">Раздел в разработке</div>');
  attachActionHandlers();
}

function attachActionHandlers(){
  document.querySelectorAll('[data-action]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const {action, entity, id, target} = btn.dataset;
      // Support both singular and plural entity names
      const handler = ACTIONS[entity] || ACTIONS[entity + 's'] || ACTIONS[entity.slice(0, -1)];
      if(handler && handler[action]) handler[action](id, target);
    });
  });
  document.querySelectorAll('[data-filter]').forEach(el=>{
    el.addEventListener(el.tagName==='SELECT'||el.tagName==='INPUT' ? 'change' : 'click', ()=>{
      FILTER_HANDLERS[el.dataset.filter] && FILTER_HANDLERS[el.dataset.filter](el);
    });
  });
}
const FILTER_HANDLERS = {};
const ACTIONS = {};
