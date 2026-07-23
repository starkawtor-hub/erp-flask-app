/* =========================================================
   УТИЛИТЫ
========================================================= */
const uid = (p='id') => p + '-' + Math.random().toString(36).slice(2,9);
const fmt = n => (Math.round(n||0)).toLocaleString('ru-RU');
const money = n => fmt(n) + ' ₽';
const todayISO = () => new Date().toISOString().slice(0,10);
const monthKeyOf = d => d.slice(0,7);
const currentMonth = () => todayISO().slice(0,7);
function daysInMonth(mk){ const [y,m]=mk.split('-').map(Number); return new Date(y,m,0).getDate(); }
function isOverdue(dateStr, status, doneStatuses){ return dateStr < todayISO() && !doneStatuses.includes(status); }

function cityName(id){ const c = db.cities.find(x=>x.id===id); return c? c.name : '—'; }
function pointName(id){ const p = db.points.find(x=>x.id===id); return p? p.name : '—'; }
function pointsByCity(cityId){ return db.points.filter(p=>p.cityId===cityId); }
function empName(id){ const e = db.employees.find(x=>x.id===id); return e? e.name : '—'; }

function empCities(e){
  if(!e) return [];
  if(Array.isArray(e.cityIds) && e.cityIds.length) return e.cityIds;
  return e.cityId ? [e.cityId] : [];
}
function empPoints(e){
  if(!e) return [];
  if(Array.isArray(e.pointIds) && e.pointIds.length) return e.pointIds;
  return e.pointId ? [e.pointId] : [];
}
function empHasCity(e, cityId){ return !cityId || empCities(e).includes(cityId); }
function empHasPoint(e, pointId){ return !pointId || empPoints(e).includes(pointId); }
function empPointNames(e){ return empPoints(e).map(pointName).join(', ') || '—'; }
function empCityNames(e){ return empCities(e).map(cityName).join(', ') || '—'; }

function migrateEmployee(e){
  if(!Array.isArray(e.cityIds)) e.cityIds = e.cityId ? [e.cityId] : [];
  if(!Array.isArray(e.pointIds)) e.pointIds = e.pointId ? [e.pointId] : [];
  if(e.surname===undefined) e.surname = '';
  if(e.firstName===undefined) e.firstName = e.name || '';
  if(e.patronymic===undefined) e.patronymic = '';
  if(e.hireDate===undefined) e.hireDate = null;
  if(e.empLogin===undefined) e.empLogin = null;
  return e;
}
function clientName(id){ const c = db.clients.find(x=>x.id===id); return c? c.name : '—'; }

function planLevel(fact, plan){
  const p1=plan.plan1||0, p2=plan.plan2||0, p3=plan.plan3||0;
  let level=0, bonusPct=0;
  if(p3 && fact>=p3){ level=3; bonusPct=plan.bonus3||0; }
  else if(p2 && fact>=p2){ level=2; bonusPct=plan.bonus2||0; }
  else if(p1 && fact>=p1){ level=1; bonusPct=plan.bonus1||0; }
  const pct = x => x ? Math.round(fact/x*1000)/10 : 0;
  let nextTarget=null, toNext=null;
  if(level<3 && p3){ nextTarget=level===2?p3:(level===1?p2:p1); toNext = Math.max(nextTarget-fact,0); }
  return { level, bonusPct, pct1:pct(p1), pct2:pct(p2), pct3:pct(p3), toNext, nextTarget };
}
function levelBadge(level){
  if(level===3) return '<span class="badge good">План №3</span>';
  if(level===2) return '<span class="badge good">План №2</span>';
  if(level===1) return '<span class="badge warn">План №1</span>';
  return '<span class="badge bad">Не достигнут</span>';
}
function paceStatus(projection, plan){
  if(!plan) return {status:'neutral', label:'—'};
  if(projection >= plan.plan2) return {status:'good', label: projection>=plan.plan3? 'Опережает план №3' : 'В темпе плана №2'};
  if(projection >= plan.plan1) return {status:'warn', label:'На грани — нужно поднажать'};
  return {status:'bad', label:'Отстаёт от темпа'};
}
function paceBadge(pace){
  const cls = pace.status==='good'?'good':pace.status==='warn'?'warn':pace.status==='bad'?'bad':'neutral';
  return `<span class="badge ${cls}">${pace.label}</span>`;
}
function namesByIds(ids, fn){ return (ids||[]).map(fn).filter(x=>x&&x!=='—').join(', ')||'—'; }
function shiftWeight(type){
  if(type==='Рабочая смена' || type==='Подмена' || type==='Обучение' || type==='Командировка') return 1;
  if(type==='Полдня') return 0.5;
  return 0;
}
function isOffType(type){ return type==='Выходной' || type==='Отпуск' || type==='Больничный'; }
function pointShort(pointId){
  const p = db.points.find(x=>x.id===pointId);
  if(!p) return '?';
  return p.code || p.name.slice(0,1).toUpperCase();
}
