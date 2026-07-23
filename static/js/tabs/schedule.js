/* =========================================================
   ГРАФИК
========================================================= */
let scheduleMonth=currentMonth();let scheduleCity='';let scheduleDept='';let scheduleEmployee='';let scheduleView='grid';let scheduleEditMode=false;let scheduleSnapshot=null;
const SHIFT_STYLE={'Рабочая смена':{code:null,cls:'sc-work'},'Полдня':{code:null,cls:'sc-half'},'Выходной':{code:'В',cls:'sc-off'},'Отпуск':{code:'О',cls:'sc-vac'},'Больничный':{code:'Б',cls:'sc-sick'},'Подмена':{code:'П',cls:'sc-cover'},'Обучение':{code:'У',cls:'sc-train'},'Командировка':{code:'К',cls:'sc-trip'}};
function scheduleFilteredEmployees(){const allowed=schedAllowedEmployees();return allowed.filter(e=>empHasCity(e,scheduleCity)&&empHasPoint(e,scheduleDept)&&(!scheduleEmployee||e.id===scheduleEmployee));}
const WEEKDAYS=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
RENDERERS.schedule=function(){
  const tabsHtml=`<div class="pillrow" style="margin-bottom:12px;"><div class="pill ${scheduleView==='grid'?'active':''}" data-filter="sched-view" data-val="grid">График</div><div class="pill ${scheduleView==='history'?'active':''}" data-filter="sched-view" data-val="history">История изменений</div></div>`;
  if(scheduleView==='history')return renderScheduleHistory(tabsHtml);
  const[y,m]=scheduleMonth.split('-').map(Number);const dim=daysInMonth(scheduleMonth);const employees=scheduleFilteredEmployees();const days=Array.from({length:dim},(_,i)=>i+1);const today=todayISO();
  const head1=days.map(d=>{const dt=new Date(y,m-1,d);return `<th class="sc-day ${scheduleMonth+'-'+String(d).padStart(2,'0')===today?'sc-today':''}">${WEEKDAYS[dt.getDay()]}</th>`;}).join('');
  const head2=days.map(d=>`<th class="sc-day ${scheduleMonth+'-'+String(d).padStart(2,'0')===today?'sc-today':''}">${d}</th>`).join('')+`<th class="sc-day" style="min-width:50px;">Смен</th><th class="sc-day" style="min-width:50px;">Вых.</th>`;
  const rows=employees.map(e=>{let workDays=0,offDays=0;const cells=days.map(d=>{const iso=scheduleMonth+'-'+String(d).padStart(2,'0');const s=db.shifts.find(x=>x.employeeId===e.id&&x.date===iso);let label='',cls='sc-empty',title='';if(s){const style=SHIFT_STYLE[s.type]||{cls:'sc-work'};cls=style.cls;label=style.code||pointShort(s.pointId);title=`${s.type}${s.pointId?' · '+pointName(s.pointId):''}${s.start?' · '+s.start+'–'+s.end:''}`;workDays+=shiftWeight(s.type);if(isOffType(s.type))offDays+=1;}return `<td class="sc-cell ${cls}" ${canEditSchedule()?`data-action="cell" data-entity="schedcell" data-id="${e.id}|${iso}"`:''} title="${title}" style="${canEditSchedule()?'':'cursor:default'}">${label}</td>`;}).join('');return `<tr><td class="sc-name">${e.name}<div class="sc-sub">${empPoints(e).length?empPointNames(e):e.role}</div></td>${cells}<td class="sc-summary">${workDays}</td><td class="sc-summary">${offDays}</td></tr>`;}).join('');
  const employeeIds=new Set(employees.map(e=>e.id));const unconfirmedCount=db.shifts.filter(s=>employeeIds.has(s.employeeId)&&monthKeyOf(s.date)===scheduleMonth&&shiftWeight(s.type)>0&&s.status!=='confirmed').length;
  const allowedCities=schedAllowedCities();const deptOptions=db.points.filter(p=>!p.archived&&(!scheduleCity||p.cityId===scheduleCity)&&allowedCities.some(c=>c.id===p.cityId));const employeeOptions=scheduleFilteredEmployees();
  return `<div class="panel"><div class="panel-head"><h2>${empBackTo?`<button class="btn ghost small" data-action="back-to-emp" data-entity="schedule" style="margin-right:8px;">← Назад к сотруднику</button>`:''}График смен</h2><div class="tools">${tabsHtml}<select data-filter="sched-city"><option value="">Все города</option>${allowedCities.map(c=>`<option value="${c.id}" ${c.id===scheduleCity?'selected':''}>${c.name}</option>`).join('')}</select><select data-filter="sched-dept"><option value="">Все отделы</option>${deptOptions.map(p=>`<option value="${p.id}" ${p.id===scheduleDept?'selected':''}>${p.name}</option>`).join('')}</select><select data-filter="sched-employee"><option value="">Все сотрудники</option>${employeeOptions.map(e=>`<option value="${e.id}" ${e.id===scheduleEmployee?'selected':''}>${e.name}</option>`).join('')}</select><input type="month" value="${scheduleMonth}" data-filter="sched-month" />${canEditSchedule()&&!scheduleEditMode?`<button class="btn primary" data-action="confirmall" data-entity="schedule" data-id="${scheduleMonth}">✓ Подтвердить все смены (${unconfirmedCount})</button>`:''}${canEditSchedule()&&!scheduleEditMode?`<button class="btn" data-action="toggle-edit" data-entity="schedule">Изменить график</button>`:''}${scheduleEditMode?`<button class="btn primary" data-action="save-edit" data-entity="schedule">✓ Сохранить изменения</button><button class="btn danger" data-action="cancel-edit" data-entity="schedule">Отмена</button>`:''}</div></div><div class="sc-legend"><span class="sc-tag sc-work">Точка</span><span class="sc-tag sc-half">Полдня</span><span class="sc-tag sc-off">В — выходной</span><span class="sc-tag sc-vac">О — отпуск</span><span class="sc-tag sc-sick">Б — больничный</span><span class="sc-tag sc-cover">П — подмена</span><span class="sc-tag sc-train">У — обучение</span><span class="sc-tag sc-trip">К — командировка</span><span style="color:var(--muted);font-size:.8rem;">${canEditSchedule()?(scheduleEditMode?'Режим редактирования — клик по ячейке для изменения смены.':'Клик по ячейке — изменить смену.'):'График доступен только для просмотра.'}</span></div><div class="table-wrap sc-wrap"><table class="sc-table"><tr><th class="sc-name-head"></th>${head1}</tr><tr><th class="sc-name-head">Сотрудник</th>${head2}</tr>${rows||`<tr><td colspan="${dim+3}" class="empty">Нет сотрудников по этому фильтру</td></tr>`}</table></div></div>`;
};
FILTER_HANDLERS['sched-city']=(el)=>{scheduleCity=el.value;scheduleDept='';scheduleEmployee='';render();};
FILTER_HANDLERS['sched-dept']=(el)=>{scheduleDept=el.value;scheduleEmployee='';render();};
FILTER_HANDLERS['sched-employee']=(el)=>{scheduleEmployee=el.value;render();};
FILTER_HANDLERS['sched-month']=(el)=>{scheduleMonth=el.value;render();};
FILTER_HANDLERS['sched-view']=(el)=>{scheduleView=el.dataset.val;render();};
function renderScheduleHistory(tabsHtml){
  if(!db.shiftHistory)db.shiftHistory=[];
  const allowedEmpIds=new Set(schedAllowedEmployees().map(e=>e.id));
  let rows=db.shiftHistory.slice().sort((a,b)=>b.timestamp.localeCompare(a.timestamp));
  if(currentUser?.role==='wholesale'||currentUser?.role==='seller')rows=rows.filter(r=>allowedEmpIds.has(r.employeeId));
  if(scheduleMonth)rows=rows.filter(r=>r.date&&r.date.startsWith(scheduleMonth));
  if(scheduleEmployee)rows=rows.filter(r=>r.employeeId===scheduleEmployee);
  return `<div class="panel"><div class="panel-head"><h2>${empBackTo?`<button class="btn ghost small" data-action="back-to-emp" data-entity="schedule" style="margin-right:8px;">← Назад к сотруднику</button>`:''}График смен</h2><div class="tools">${tabsHtml}</div></div><div class="table-wrap"><table><tr><th>Дата изменения</th><th>Кто</th><th>Сотрудник</th><th>День</th><th>Было</th><th>Стало</th><th>Комментарий</th></tr>${rows.slice(0,200).map(r=>{const oldVal=r.oldValue?JSON.parse(r.oldValue):null;const newVal=r.newValue?JSON.parse(r.newValue):null;const was=oldVal?`${oldVal.type}${oldVal.pointId?' · '+pointName(oldVal.pointId):''}${oldVal.start?' '+oldVal.start+'–'+oldVal.end:''}`:'—';const became=newVal?`${newVal.type}${newVal.pointId?' · '+pointName(newVal.pointId):''}${newVal.start?' '+newVal.start+'–'+newVal.end:''}`:'удалено';return `<tr><td>${r.timestamp.replace('T',' ')}</td><td>${r.userName||'—'} <span class="sub">${r.userRole||''}</span></td><td>${r.employeeName||'—'}</td><td>${r.date}</td><td>${was}</td><td>${became}</td><td class="wrap">${r.comment||''}</td></tr>`;}).join('')||'<tr><td colspan="7" class="empty">История изменений пуста</td></tr>'}</table></div></div>`;
}
function typeLabel(s){if(!s)return'нет';let label=s.type;if(s.pointId)label+=' · '+pointName(s.pointId);if(s.start)label+=' '+s.start+(s.end?'–'+s.end:'');return label;}
ACTIONS.schedcell={cell(compositeId){if(!canEditSchedule())return;const[employeeId,date]=compositeId.split('|');openShiftCell(employeeId,date);}};
ACTIONS.schedule={'back-to-emp'(){if(empBackTo){empDetailId=empBackTo;empDetailTab='overview';empBackTo=null;currentTab='employees';render();}},'toggle-edit'(){scheduleEditMode=true;scheduleSnapshot=JSON.parse(JSON.stringify(db.shifts));render();},'save-edit'(){scheduleEditMode=false;scheduleSnapshot=null;mutate(()=>{});},'cancel-edit'(){if(scheduleSnapshot){db.shifts=scheduleSnapshot;}scheduleEditMode=false;scheduleSnapshot=null;render();},confirmall(mk){const employees=scheduleFilteredEmployees();const employeeIds=new Set(employees.map(e=>e.id));const toConfirm=db.shifts.filter(s=>employeeIds.has(s.employeeId)&&monthKeyOf(s.date)===mk&&shiftWeight(s.type)>0&&s.status!=='confirmed');if(!toConfirm.length)return;const scopeParts=[scheduleCity?cityName(scheduleCity):'',scheduleDept?pointName(scheduleDept):'',scheduleEmployee?empName(scheduleEmployee):''].filter(Boolean);openConfirm(`Подтвердить ${toConfirm.length} смен(ы) как отработанные за ${mk}${scopeParts.length?' · '+scopeParts.join(' · '):''}? Это повлияет на расчёт зарплаты.`,()=>{mutate(()=>{toConfirm.forEach(s=>s.status='confirmed');if(currentUser?.role==='retailhead'){notify(['director','citydir'],`${currentUser.displayName||'Старший розницы'} подтвердил ${toConfirm.length} смен(ы) за ${mk}`);}});});}};

function openShiftCell(employeeId, date) {
  if (!schedAllowedEmployees().some(e => e.id === employeeId)) return;
  const existing = db.shifts.find(s => s.employeeId === employeeId && s.date === date);
  const e = db.employees.find(x => x.id === employeeId);
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = empName(employeeId) + ' — ' + date;
  const body = document.getElementById('modal-body');
  const myPoints = empPoints(e).map(pid => db.points.find(p => p.id === pid)).filter(Boolean);

  function saveShift(values) {
    mutate(() => {
      if (existing) Object.assign(existing, values);
      else db.shifts.push({ id: uid('sh'), employeeId, date, ...values });
      if (!db.shiftHistory) db.shiftHistory = [];
      db.shiftHistory.push({
        id: uid('shh'), timestamp: new Date().toISOString(),
        userId: currentUser?.id, userName: currentUser?.displayName, userRole: currentUser?.role,
        employeeId, employeeName: empName(employeeId), date,
        oldValue: existing ? JSON.stringify({ type: existing.type, pointId: existing.pointId, start: existing.start, end: existing.end }) : null,
        newValue: JSON.stringify(values), comment: values.comment || ''
      });
    });
    closeModal();
  }

  function pointBtns(type, half) {
    if (!myPoints.length) return '';
    return myPoints.map(p => {
      const rate = (db.shiftRates || {})[type] || 0;
      const rateLabel = rate ? ` (${money(rate)})` : ` (${money(e.rate)} личная)`;
      return `<button type="button" class="btn btn-shift-type" data-quick-type="${type}" data-quick-point="${p.id}" data-quick-half="${half ? '1' : '0'}" title="${type} на ${p.name}${rateLabel}">${p.code || p.name.slice(0, 1)} · ${p.name}</button>`;
    }).join('');
  }

  body.innerHTML = `
    <div style="font-size:.8rem;color:var(--muted);margin-bottom:6px;">Текущая смена: <strong>${existing ? typeLabel(existing) : 'нет'}</strong>${existing?.pointId ? ' — ' + pointName(existing.pointId) : ''}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
      <div>
        <div style="font-size:.78rem;font-weight:600;color:var(--muted);margin-bottom:4px;">Рабочие смены</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${pointBtns('Рабочая смена', false)}
          ${pointBtns('Полдня', true)}
        </div>
        ${!myPoints.length ? '<div style="font-size:.78rem;color:var(--bad);margin-top:4px;">Нет закреплённых точек</div>' : ''}
      </div>
      <div>
        <div style="font-size:.78rem;font-weight:600;color:var(--muted);margin-bottom:4px;">Нерабочие дни</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-shift-type" data-quick-type="Выходной" title="Выходной">В — Выходной</button>
          <button type="button" class="btn btn-shift-type" data-quick-type="Отпуск" title="Отпуск">О — Отпуск</button>
          <button type="button" class="btn btn-shift-type" data-quick-type="Больничный" title="Больничный">Б — Больничный</button>
        </div>
      </div>
      <div>
        <div style="font-size:.78rem;font-weight:600;color:var(--muted);margin-bottom:4px;">Подмена / обучение / командировка</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-shift-type" data-quick-type="Подмена" title="Подмена">П — Подмена</button>
          <button type="button" class="btn btn-shift-type" data-quick-type="Обучение" title="Обучение">У — Обучение</button>
          <button type="button" class="btn btn-shift-type" data-quick-type="Командировка" title="Командировка">К — Командировка</button>
        </div>
      </div>
    </div>
    ${existing ? `
    <details open>
      <summary style="cursor:pointer;font-size:.83rem;color:var(--muted);margin-bottom:8px;">Параметры смены</summary>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <label class="field"><span>Тип смены</span><select id="sc-type">
          ${['Рабочая смена', 'Полдня', 'Выходной', 'Отпуск', 'Больничный', 'Подмена', 'Обучение', 'Командировка'].map(t => `<option value="${t}" ${existing.type === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select></label>
        <label class="field"><span>Точка</span><select id="sc-point">
          <option value="">— не привязан —</option>
          ${db.points.filter(p => !p.archived).map(p => `<option value="${p.id}" ${existing.pointId === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}
        </select></label>
        <label class="field"><span>Начало</span><input type="time" id="sc-start" value="${existing.start || ''}"></label>
        <label class="field"><span>Окончание</span><input type="time" id="sc-end" value="${existing.end || ''}"></label>
        <label class="field"><span>Ставка, ₽</span><input type="number" id="sc-rate" value="${existing.rateOverride || ''}" placeholder="${(db.shiftRates || {})[existing.type] || e.rate || ''}"></label>
        <label class="field"><span>Статус</span><select id="sc-status">
          <option value="planned" ${existing.status === 'planned' ? 'selected' : ''}>Запланирована</option>
          <option value="confirmed" ${existing.status === 'confirmed' ? 'selected' : ''}>Подтверждена</option>
          <option value="noshow" ${existing.status === 'noshow' ? 'selected' : ''}>Неявка</option>
        </select></label>
      </div>
      <label class="field"><span>Комментарий</span><input type="text" id="sc-comment" value="${existing.comment || ''}" placeholder="необязательно"></label>
    </details>
    ` : ''}
    ${existing ? `<div style="margin-top:8px;"><button type="button" class="btn danger" id="quick-clear">Удалить смену</button></div>` : ''}
  `;

  // Quick buttons
  body.querySelectorAll('[data-quick-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.quickType;
      const pointId = btn.dataset.quickPoint || '';
      const half = btn.dataset.quickHalf === '1';
      const finalType = half ? 'Полдня' : type;
      const start = existing?.start || '09:00';
      const end = existing?.end || '21:00';
      saveShift({ type: finalType, pointId, start, end, status: existing?.status || 'planned', comment: existing?.comment || '', rateOverride: existing?.rateOverride || null });
    });
  });

  const clearBtn = document.getElementById('quick-clear');
  if (clearBtn) clearBtn.addEventListener('click', () => {
    if (!db.shiftHistory) db.shiftHistory = [];
    db.shiftHistory.push({
      id: uid('shh'), timestamp: new Date().toISOString(),
      userId: currentUser?.id, userName: currentUser?.displayName, userRole: currentUser?.role,
      employeeId, employeeName: empName(employeeId), date,
      oldValue: JSON.stringify({ type: existing.type, pointId: existing.pointId, start: existing.start, end: existing.end }),
      newValue: null, comment: 'Удаление смены'
    });
    mutate(() => db.shifts = db.shifts.filter(s => !(s.employeeId === employeeId && s.date === date)));
    closeModal();
  });

  // Save edited fields
  const editBtn = document.getElementById('sc-type');
  if (editBtn) {
    const saveEdit = () => {
      const vals = {
        type: document.getElementById('sc-type').value,
        pointId: document.getElementById('sc-point').value,
        start: document.getElementById('sc-start').value,
        end: document.getElementById('sc-end').value,
        status: document.getElementById('sc-status').value,
        comment: document.getElementById('sc-comment').value,
        rateOverride: parseFloat(document.getElementById('sc-rate').value) || null,
      };
      saveShift(vals);
    };
    document.getElementById('sc-type').addEventListener('change', saveEdit);
    document.getElementById('sc-point').addEventListener('change', saveEdit);
    document.getElementById('sc-status').addEventListener('change', saveEdit);
    document.getElementById('sc-comment').addEventListener('change', saveEdit);
  }

  const actions = document.getElementById('modal-actions');
  actions.innerHTML = '';
  const cancel = document.createElement('button'); cancel.className = 'btn'; cancel.textContent = 'Закрыть'; cancel.onclick = closeModal;
  actions.appendChild(cancel);
  overlay.classList.add('show');
}
