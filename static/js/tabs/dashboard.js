/* =========================================================
   ДАШБОРД
========================================================= */
let dashCity = '';
let dashDept = '';
let dashEmployee = '';

RENDERERS.dashboard = function(){
  const mk = currentMonth();
  const todayStr = todayISO();
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate()+1);
  const tomorrowIso = tomorrow.toISOString().slice(0,10);

  const filterShift = (s)=>{
    if(dashCity){ const emp = db.employees.find(e=>e.id===s.employeeId); if(!emp || !empHasCity(emp, dashCity)) return false; }
    if(dashDept && s.pointId !== dashDept) return false;
    if(dashEmployee && s.employeeId !== dashEmployee) return false;
    return true;
  };
  const filterTask = (t)=>{
    if(dashCity && t.cityId !== dashCity && !(t.cityIds||[]).includes(dashCity)) return false;
    if(dashDept && !(t.pointIds||[]).includes(dashDept) && t.pointId !== dashDept) return false;
    if(dashEmployee){ const assignees = taskAssignees(t); if(!assignees.includes(dashEmployee) && t.responsibleId !== dashEmployee) return false; }
    return true;
  };
  const filterSale = (s)=>{
    if(dashDept && s.pointId !== dashDept) return false;
    if(dashEmployee && s.employeeId !== dashEmployee) return false;
    if(dashCity){ const pt = db.points.find(p=>p.id===s.pointId); if(!pt || pt.cityId !== dashCity) return false; }
    return true;
  };

  const todayShifts = db.shifts.filter(s=>s.date===todayStr && filterShift(s));
  const tomorrowShifts = db.shifts.filter(s=>s.date===tomorrowIso && filterShift(s));
  const overdueTasks = db.tasks.filter(t=>isOverdue(t.due,t.status,['Выполнена','Отменена','Просрочена']) && filterTask(t));
  const dueToday = db.tasks.filter(t=>t.due===todayStr && !['Выполнена','Отменена','Просрочена'].includes(t.status) && filterTask(t));
  const retailPoints = db.points.filter(p=>p.type==='retail' && !p.archived && (!dashCity || p.cityId===dashCity) && (!dashDept || p.id===dashDept));
  let retailFactTotal=0, retailPlanTotal=0;
  const retailRows = retailPoints.map(p=>{
    const plan = db.retailPlans.find(x=>x.pointId===p.id && x.month===mk) || {plan1:0,plan2:0,plan3:0,bonus1:0,bonus2:0,bonus3:0};
    const fact = db.retailSales.filter(s=>s.pointId===p.id && monthKeyOf(s.date)===mk && filterSale(s)).reduce((a,s)=>a+s.amount,0);
    retailFactTotal += fact; retailPlanTotal += plan.plan2||0;
    const lv = planLevel(fact, plan);
    return {p, fact, lv};
  });
  const wholesaleCities = dashCity ? db.cities.filter(c=>c.id===dashCity) : db.cities;
  const wholesaleRows = wholesaleCities.map(c=>{
    const plan = db.wholesalePlans.find(x=>x.cityId===c.id && x.month===mk) || {plan1:0,plan2:0,plan3:0};
    const fact = db.wholesalePayments.filter(w=>w.cityId===c.id && monthKeyOf(w.date)===mk).reduce((a,w)=>a+w.amount,0);
    const lv = planLevel(fact, plan);
    return {c, fact, lv};
  });
  const wholesaleFactTotal = wholesaleRows.reduce((a,r)=>a+r.fact,0);
  const receivablesFiltered = db.receivables.filter(r=>{
    if(dashCity){ const cl = db.clients.find(c=>c.id===r.clientId); if(!cl || cl.cityId !== dashCity) return false; }
    if(dashEmployee && r.managerId !== dashEmployee) return false;
    return true;
  });
  const overdueReceivables = receivablesFiltered.filter(r=>isOverdue(r.dueDate,r.status,['Закрыта','Списана']));
  const totalReceivables = receivablesFiltered.reduce((a,r)=>a+r.amount,0);

  const allowedCities = schedAllowedCities();
  const dashDeptOptions = db.points.filter(p=>!p.archived && (!dashCity || p.cityId===dashCity) && allowedCities.some(c=>c.id===p.cityId));
  const dashEmpOptions = db.employees.filter(e=>e.status==='active' && empHasCity(e, dashCity) && empHasPoint(e, dashDept));

  const filterBar = `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:16px;padding:12px 16px;background:var(--card);border:1px solid var(--border);border-radius:var(--radius);">
    <span style="font-size:.82rem;font-weight:600;color:var(--muted);">Фильтр:</span>
    <select data-filter="dash-city" style="min-width:140px;"><option value="">Все города</option>${allowedCities.map(c=>`<option value="${c.id}" ${c.id===dashCity?'selected':''}>${c.name}</option>`).join('')}</select>
    <select data-filter="dash-dept" style="min-width:140px;"><option value="">Все отделы</option>${dashDeptOptions.map(p=>`<option value="${p.id}" ${p.id===dashDept?'selected':''}>${p.name}</option>`).join('')}</select>
    <select data-filter="dash-employee" style="min-width:160px;"><option value="">Все сотрудники</option>${dashEmpOptions.map(e=>`<option value="${e.id}" ${e.id===dashEmployee?'selected':''}>${e.name}</option>`).join('')}</select>
    ${(dashCity||dashDept||dashEmployee)?`<button class="btn small" data-action="clear-filter" data-entity="dashboard">Сбросить</button>`:''}
    <span style="margin-left:auto;font-size:.78rem;color:var(--muted);">${mk}</span>
  </div>`;

  return `
  ${filterBar}
  <div class="grid cards">
    <div class="card card-click" data-action="pick" data-entity="dashcard" data-id="shifts" style="cursor:pointer;"><div class="label">Работают сегодня</div><div class="value">${todayShifts.length}</div><div class="sub">Завтра: ${tomorrowShifts.length}</div></div>
    <div class="card card-click" data-action="pick" data-entity="dashcard" data-id="tasks" style="cursor:pointer;"><div class="label">Задачи на сегодня</div><div class="value">${dueToday.length}</div><div class="sub">${overdueTasks.length? '<span class="badge bad">Просрочено: '+overdueTasks.length+'</span>' : 'Просроченных нет'}</div></div>
    <div class="card card-click" data-action="pick" data-entity="dashcard" data-id="retail" style="cursor:pointer;"><div class="label">Розница за месяц</div><div class="value">${money(retailFactTotal)}</div><div class="sub">План №2: ${money(retailPlanTotal)}</div></div>
    <div class="card card-click" data-action="pick" data-entity="dashcard" data-id="wholesale" style="cursor:pointer;"><div class="label">Опт за месяц</div><div class="value">${money(wholesaleFactTotal)}</div></div>
    <div class="card card-click" data-action="pick" data-entity="dashcard" data-id="receivables" style="cursor:pointer;"><div class="label">Дебиторка</div><div class="value" style="color:${totalReceivables?'var(--bad)':''}">${money(totalReceivables)}</div><div class="sub">${overdueReceivables.length? '<span class="badge bad">Просрочено: '+overdueReceivables.length+'</span>' : 'Нет просрочки'}</div></div>
  </div>
  <div class="panel"><div class="panel-head"><h2>Розница — выполнение планов</h2></div><div class="table-wrap"><table>
    <tr><th>Точка</th><th>Факт</th><th>%План1</th><th>%План2</th><th>%План3</th><th>Уровень</th><th>До след.</th></tr>
    ${retailRows.map(r=>`<tr><td>${r.p.name} <span style="color:var(--muted)">(${cityName(r.p.cityId)})</span></td><td>${money(r.fact)}</td><td>${r.lv.pct1}%</td><td>${r.lv.pct2}%</td><td>${r.lv.pct3}%</td><td>${levelBadge(r.lv.level)}</td><td>${r.lv.toNext!=null? money(r.lv.toNext) : '—'}</td></tr>`).join('') || `<tr><td colspan="7" class="empty">Нет данных</td></tr>`}
  </table></div></div>
  <div class="panel"><div class="panel-head"><h2>Опт — выполнение планов</h2></div><div class="table-wrap"><table>
    <tr><th>Город</th><th>Оплачено</th><th>%План1</th><th>%План2</th><th>%План3</th><th>Уровень</th></tr>
    ${wholesaleRows.map(r=>`<tr><td>${r.c.name}</td><td>${money(r.fact)}</td><td>${r.lv.pct1}%</td><td>${r.lv.pct2}%</td><td>${r.lv.pct3}%</td><td>${levelBadge(r.lv.level)}</td></tr>`).join('')}
  </table></div></div>
  <div class="panel"><div class="panel-head"><h2>Сегодня работают</h2></div><div class="table-wrap"><table>
    <tr><th>Сотрудник</th><th>Точка</th><th>Время</th><th>Статус</th></tr>
    ${todayShifts.map(s=>`<tr><td>${empName(s.employeeId)}</td><td>${pointName(s.pointId)}</td><td>${s.start}–${s.end}</td><td>${shiftBadge(s.status)}</td></tr>`).join('') || `<tr><td colspan="4" class="empty">Смен не запланировано</td></tr>`}
  </table></div></div>
  <div class="panel"><div class="panel-head"><h2>Просроченные и срочные задачи</h2></div><div class="table-wrap"><table>
    <tr><th>Задача</th><th>Исполнитель</th><th>Срок</th><th>Статус</th></tr>
    ${[...overdueTasks, ...dueToday.filter(t=>!overdueTasks.includes(t))].slice(0,20).map(t=>`<tr><td class="wrap">${t.title}</td><td>${empName(t.assigneeId||taskAssignees(t)[0])}</td><td>${t.due}</td><td>${taskBadge(t)}</td></tr>`).join('') || `<tr><td colspan="4" class="empty">Нет срочных задач</td></tr>`}
  </table></div></div>`;
};
FILTER_HANDLERS['dash-city']=(el)=>{dashCity=el.value;dashDept='';dashEmployee='';render();};
FILTER_HANDLERS['dash-dept']=(el)=>{dashDept=el.value;dashEmployee='';render();};
FILTER_HANDLERS['dash-employee']=(el)=>{dashEmployee=el.value;render();};
ACTIONS.dashboard = { 'clear-filter'(){ dashCity=''; dashDept=''; dashEmployee=''; render(); } };
ACTIONS.dashcard = {
  pick(id){
    if(id==='shifts'){ openTodayShiftsModal(); return; }
    if(id==='tasks'){ taskFilterDueToday = true; taskFilterStatus='all'; taskFilterCity=''; taskFilterPoint=''; currentTab='tasks'; render(); return; }
    if(id==='retail'){ currentTab='retail'; render(); return; }
    if(id==='wholesale'){ currentTab='wholesale'; render(); return; }
    if(id==='receivables'){ currentTab='receivables'; render(); return; }
  }
};
function openTodayShiftsModal(){
  const today = todayISO();
  const points = db.points.filter(p=>!p.archived);
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = 'Кто работает сегодня — '+today;
  const body = document.getElementById('modal-body');
  body.innerHTML = `<div class="table-wrap"><table>
    <tr><th>Точка</th><th>Сотрудник</th><th>Время</th><th>Статус</th></tr>
    ${points.map(p=>{
      const shifts = db.shifts.filter(s=>s.pointId===p.id && s.date===today);
      if(!shifts.length) return `<tr><td>${p.name}</td><td colspan="3" class="empty" style="text-align:left;padding-left:0;">Никто не назначен</td></tr>`;
      return shifts.map(s=>`<tr><td>${p.name}</td><td>${empName(s.employeeId)}</td><td>${s.start}–${s.end}</td><td>${shiftBadge(s.status)}</td></tr>`).join('');
    }).join('')}
  </table></div>`;
  const actions = document.getElementById('modal-actions');
  actions.innerHTML = '';
  const closeBtn = document.createElement('button'); closeBtn.className='btn primary'; closeBtn.textContent='Закрыть'; closeBtn.onclick=closeModal;
  const openSchedule = document.createElement('button'); openSchedule.className='btn'; openSchedule.textContent='Открыть график';
  openSchedule.onclick = ()=>{ closeModal(); currentTab='schedule'; render(); };
  actions.appendChild(openSchedule); actions.appendChild(closeBtn);
  overlay.classList.add('show');
}
function shiftBadge(status){
  if(status==='confirmed') return '<span class="badge good">Подтверждена</span>';
  if(status==='planned') return '<span class="badge neutral">Запланирована</span>';
  if(status==='noshow') return '<span class="badge bad">Неявка</span>';
  return `<span class="badge neutral">${status}</span>`;
}
function taskBadge(t){
  if(isOverdue(t.due,t.status,['Выполнена','Отменена'])) return '<span class="badge bad">Просрочена</span>';
  const s = t.status||'';
  if(s==='Выполнена') return '<span class="badge good">Выполнена</span>';
  if(s==='В работе') return '<span class="badge good">В работе</span>';
  if(s==='Принята') return '<span class="badge">Принята</span>';
  if(s==='Требует проверки') return '<span class="badge warn">Требует проверки</span>';
  if(s==='Возвращена на доработку') return '<span class="badge bad">На доработке</span>';
  if(s==='Отменена') return '<span class="badge neutral">Отменена</span>';
  if(s==='Отложена') return '<span class="badge neutral">Отложена</span>';
  if(t.taskType==='Передача смены') return '<span class="badge" style="border-color:var(--accent);color:var(--accent);">Передача смены</span>';
  return `<span class="badge neutral">${s||'Новая'}</span>`;
}
