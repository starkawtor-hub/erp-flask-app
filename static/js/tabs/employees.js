/* =========================================================
   СОТРУДНИКИ
========================================================= */
let empSelectedCity = null;
let empSelectedDept = '';
let empViewArchive = false;
let empDetailId = null;
let empDetailTab = 'overview';
let empBackTo = null;
let empViewMode = 'structure';

function employeesInScope(cityId, deptId, archived){
  return db.employees.filter(e=>{
    if(archived ? e.status!=='archived' : e.status!=='active') return false;
    if(cityId && !empHasCity(e, cityId)) return false;
    if(deptId && !empHasPoint(e, deptId)) return false;
    return true;
  });
}

RENDERERS.employees = function(){
  if(empDetailId) return renderEmployeeDetail();
  const activeEmps = db.employees.filter(e=>e.status==='active');
  const archivedEmps = db.employees.filter(e=>e.status==='archived');
  const viewTabs = `<div class="pillrow" style="margin-bottom:10px;">
    <div class="pill ${empViewMode==='structure'?'active':''}" data-filter="emp-view-mode" data-val="structure">По структуре</div>
    <div class="pill ${empViewMode==='list'?'active':''}" data-filter="emp-view-mode" data-val="list">Список</div>
  </div>`;
  const statsCards = `<div class="grid cards" style="margin-bottom:14px;">
    <div class="card"><div class="label">Всего сотрудников</div><div class="value">${activeEmps.length}</div><div class="sub">в архиве: ${archivedEmps.length}</div></div>
    ${db.cities.slice(0,3).map(c=>{const cnt=activeEmps.filter(e=>empHasCity(e,c.id)).length;return `<div class="card"><div class="label">${c.name}</div><div class="value">${cnt}</div></div>`;}).join('')}
  </div>`;
  if(!empSelectedCity && empViewMode==='structure'){
    return `<div class="panel"><div class="panel-head"><h2>Управление сотрудниками</h2><div class="tools">${viewTabs}<button class="btn primary" data-action="add" data-entity="employee">+ Добавить сотрудника</button></div></div>${statsCards}<div class="grid cards">${db.cities.map(c=>{const cityEmps=activeEmps.filter(e=>empHasCity(e,c.id));const depts=db.points.filter(p=>!p.archived&&p.cityId===c.id);return `<div class="card city-pick" data-action="pick" data-entity="empcity" data-id="${c.id}" style="cursor:pointer;"><div class="label">${c.name}</div><div class="value">${cityEmps.length}</div><div class="sub">${depts.length} отделов · ${cityEmps.filter(e=>e.rateType==='salary').length} окладных · ${cityEmps.filter(e=>e.rateType==='shift').length} сменных</div></div>`;}).join('')}</div></div>`;
  }
  if(empViewMode==='list'){
    let list = activeEmps;
    if(empSelectedCity) list = list.filter(e=>empHasCity(e, empSelectedCity));
    if(empSelectedDept) list = list.filter(e=>empHasPoint(e, empSelectedDept));
    if(empViewArchive) list = archivedEmps;
    return `<div class="panel"><div class="panel-head"><h2>${empViewArchive?'Архив сотрудников':'Все сотрудники'}</h2><div class="tools">${viewTabs}<select data-filter="emp-city-filter" style="min-width:140px;"><option value="">Все города</option>${db.cities.map(c=>`<option value="${c.id}" ${c.id===empSelectedCity?'selected':''}>${c.name}</option>`).join('')}</select><button class="btn primary" data-action="add" data-entity="employee">+ Добавить</button></div></div><div class="pillrow"><div class="pill ${!empViewArchive?'active':''}" data-filter="emp-archive-pill">Активные (${activeEmps.length})</div><div class="pill ${empViewArchive?'active':''}" data-filter="emp-archive-pill" style="border-color:var(--warn);color:${empViewArchive?'#fff':'var(--warn)'};background:${empViewArchive?'var(--warn)':'#fff'};">Архив (${archivedEmps.length})</div></div><div class="table-wrap"><table><tr><th>ФИО</th><th>Город(а)</th><th>Точки</th><th>Должность</th><th>Телефон</th><th>Почта</th><th>Оплата</th><th>Дата приёма</th><th></th></tr>${list.map(e=>`<tr><td><a href="#" data-action="view" data-entity="empdetail" data-id="${e.id}" style="color:var(--accent);font-weight:600;text-decoration:none;">${e.name}</a></td><td>${empCityNames(e)}</td><td>${empPointNames(e)}</td><td>${e.role}</td><td>${e.phone||'—'}</td><td>${e.email||'—'}</td><td>${e.rateType==='shift'?money(e.rate)+' / смена':e.rateType==='hourly'?money(e.rate)+' / час':money(e.rate)+' оклад'}</td><td>${e.hireDate||'—'}</td><td><button class="btn small" data-action="edit" data-entity="employee" data-id="${e.id}">Изменить</button><button class="btn small danger" data-action="delete" data-entity="employee" data-id="${e.id}">${e.status==='active'?'В архив':'Восстановить'}</button></td></tr>`).join('')||`<tr><td colspan="9" class="empty">${empViewArchive?'В архиве никого нет':'Сотрудников нет'}</td></tr>`}</table></div></div>`;
  }
  const depts = db.points.filter(p=>!p.archived && p.cityId===empSelectedCity);
  const list = empViewArchive ? employeesInScope(empSelectedCity,'',true) : employeesInScope(empSelectedCity,empSelectedDept,false);
  const roles = {}; list.forEach(e=>{roles[e.role]=(roles[e.role]||0)+1;});
  return `<div class="panel"><div class="panel-head"><h2><button class="btn ghost small" data-action="back" data-entity="empcity" style="margin-right:8px;">← Все города</button>Сотрудники — ${cityName(empSelectedCity)}</h2><div class="tools">${viewTabs}<button class="btn primary" data-action="add" data-entity="employee">+ Добавить сотрудника</button></div></div><div class="grid cards" style="margin-bottom:12px;"><div class="card"><div class="label">Всего</div><div class="value">${list.length}</div></div>${Object.entries(roles).slice(0,4).map(([r,c])=>`<div class="card"><div class="label">${r}</div><div class="value">${c}</div></div>`).join('')}</div><div class="pillrow"><div class="pill ${!empViewArchive&&!empSelectedDept?'active':''}" data-filter="emp-dept" data-val="">Все сотрудники города</div>${depts.map(p=>{const deptCnt=db.employees.filter(e=>empHasPoint(e,p.id)&&e.status==='active').length;return `<div class="pill ${!empViewArchive&&empSelectedDept===p.id?'active':''}" data-filter="emp-dept" data-val="${p.id}">${p.name} (${deptCnt})</div>`;}).join('')}<div class="pill ${empViewArchive?'active':''}" data-filter="emp-archive-pill" style="border-color:var(--warn);color:${empViewArchive?'#fff':'var(--warn)'};background:${empViewArchive?'var(--warn)':'#fff'};">Архив</div></div><div class="table-wrap"><table><tr><th>ФИО</th><th>Город(а)</th><th>Точки</th><th>Должность</th><th>Телефон</th><th>Почта</th><th>Оплата</th><th></th></tr>${list.map(e=>`<tr><td><a href="#" data-action="view" data-entity="empdetail" data-id="${e.id}" style="color:var(--accent);font-weight:600;text-decoration:none;">${e.name}</a></td><td>${empCityNames(e)}</td><td>${empPointNames(e)}</td><td>${e.role}</td><td>${e.phone||'—'}</td><td>${e.email||'—'}</td><td>${e.rateType==='shift'?money(e.rate)+' / смена':e.rateType==='hourly'?money(e.rate)+' / час':money(e.rate)+' оклад'}</td><td><button class="btn small" data-action="edit" data-entity="employee" data-id="${e.id}">Изменить</button><button class="btn small danger" data-action="delete" data-entity="employee" data-id="${e.id}">${e.status==='active'?'В архив':'Восстановить'}</button></td></tr>`).join('')||`<tr><td colspan="8" class="empty">${empViewArchive?'В архиве никого нет':'Сотрудников нет'}</td></tr>`}</table></div></div>`;
};
FILTER_HANDLERS['emp-dept']=(el)=>{empSelectedDept=el.dataset.val;empViewArchive=false;render();};
FILTER_HANDLERS['emp-view-mode']=(el)=>{empViewMode=el.dataset.val;render();};
FILTER_HANDLERS['emp-city-filter']=(el)=>{empSelectedCity=el.value||null;render();};
document.addEventListener('click',e=>{const pill=e.target.closest('.pill[data-filter="emp-dept"]');if(pill)FILTER_HANDLERS['emp-dept'](pill);const arch=e.target.closest('.pill[data-filter="emp-archive-pill"]');if(arch){empViewArchive=!empViewArchive;empSelectedDept='';render();}});
ACTIONS.empcity={pick(id){empSelectedCity=id;empSelectedDept='';empViewArchive=false;render();},back(){empSelectedCity=null;render();}};
ACTIONS.empdetail={view(id){empDetailId=id;empDetailTab='overview';empBackTo=null;render();},'restore-emp'(id){const e=db.employees.find(x=>x.id===id);if(e){mutate(()=>{e.status='active';e.archivedDate=null;});empDetailTab='overview';render();}},'nav-to'(id,target){empBackTo=id;const e=db.employees.find(x=>x.id===id);if(!e)return;if(target==='schedule'){scheduleEmployee=id;const pts=empPoints(e);scheduleCity=empCities(e)[0]||'';scheduleDept=pts[0]||'';scheduleMonth=currentMonth();currentTab='schedule';}else if(target==='payroll'){payrollMonth=currentMonth();payrollCity=empCities(e)[0]||'';currentTab='payroll';}else if(target==='retail'){retailSelectedPoint=empPoints(e)[0]||'';retailFrom=currentMonth()+'-01';retailTo=todayISO();currentTab='retail';}else if(target==='kpi'){empDetailTab='kpi';render();return;}else if(target==='tasks'){currentTab='tasks';}else if(target==='audit'){currentTab='audit';}render();}};

function renderEmployeeDetail(){
  const e=db.employees.find(x=>x.id===empDetailId);if(!e){empDetailId=null;return RENDERERS.employees();}
  const isArchived=e.status==='archived';
  const internalTabs=[{id:'overview',label:'Обзор'},...(isArchived?[{id:'history',label:'История'}]:[])];
  const tabsHtml=internalTabs.map(t=>`<div class="pill ${empDetailTab===t.id?'active':''}" data-filter="emp-detail-tab" data-val="${t.id}">${t.label}</div>`).join('');
  const navBtns=`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;"><button class="btn small" data-action="nav-to" data-entity="empdetail" data-target="schedule" data-id="${e.id}">График</button><button class="btn small" data-action="nav-to" data-entity="empdetail" data-target="payroll" data-id="${e.id}">Зарплата</button><button class="btn small" data-action="nav-to" data-entity="empdetail" data-target="retail" data-id="${e.id}">Продажи</button><button class="btn small" data-action="nav-to" data-entity="empdetail" data-target="kpi" data-id="${e.id}">KPI</button><button class="btn small" data-action="nav-to" data-entity="empdetail" data-target="tasks" data-id="${e.id}">Задачи</button><button class="btn small" data-action="nav-to" data-entity="empdetail" data-target="audit" data-id="${e.id}">История действий</button></div>`;
  let body='';
  if(empDetailTab==='overview'){body=`<div class="form-grid"><div><strong>ФИО:</strong> ${e.name}</div><div><strong>Должность:</strong> ${e.role}</div><div><strong>Город(а):</strong> ${empCityNames(e)}</div><div><strong>Точки:</strong> ${empPointNames(e)}</div><div><strong>Телефон:</strong> ${e.phone||'—'}</div><div><strong>Почта:</strong> ${e.email||'—'}</div><div><strong>Оплата:</strong> ${e.rateType==='shift'?money(e.rate)+' / смена':e.rateType==='hourly'?money(e.rate)+' / час':money(e.rate)+' оклад'}</div><div><strong>Дата приёма:</strong> ${e.hireDate||'—'}</div><div><strong>Логин:</strong> ${e.empLogin||'—'}</div><div><strong>Статус:</strong> ${e.status==='active'?'Активен':'В архиве'}</div></div>`;}
  else if(empDetailTab==='history'){body=renderEmployeeHistoryTab(e);}
  const restoreBtn=isArchived?`<button class="btn small" data-action="restore-emp" data-entity="empdetail" data-id="${e.id}" style="margin-left:8px;">Восстановить из архива</button>`:'';
  return `<div class="panel"><div class="panel-head"><h2><button class="btn ghost small" data-action="back" data-entity="empdetail" style="margin-right:8px;">← Назад</button>${e.name}${isArchived?' <span class="badge warn" style="margin-left:8px;">Архив</span>':''}</h2>${restoreBtn}</div><div class="pillrow">${tabsHtml}</div>${body}${empDetailTab==='overview'?navBtns:''}</div>`;
}
FILTER_HANDLERS['emp-detail-tab']=null;
document.addEventListener('click',e=>{const t=e.target.closest('.pill[data-filter="emp-detail-tab"]');if(t){empDetailTab=t.dataset.val;render();}});
ACTIONS.empdetail.back=function(){empDetailId=null;empBackTo=null;render();};

function renderEmployeeHistoryTab(e){
  const months=new Set();
  db.shifts.filter(s=>s.employeeId===e.id).forEach(s=>months.add(monthKeyOf(s.date)));
  db.retailSales.filter(s=>s.employeeId===e.id).forEach(s=>months.add(monthKeyOf(s.date)));
  if(!months.size)return`<div class="empty">Нет данных по сотруднику</div>`;
  const sorted=[...months].sort().reverse();
  let rows='';
  for(const mk of sorted){
    const workShifts=db.shifts.filter(s=>s.employeeId===e.id&&monthKeyOf(s.date)===mk&&shiftWeight(s.type)>0).length;
    const sales=db.retailSales.filter(s=>s.employeeId===e.id&&monthKeyOf(s.date)===mk).map(migrateRetailSale);
    const totalSales=sales.reduce((a,s)=>a+Number(s.amount||0),0);
    const cash=sales.reduce((a,s)=>a+Number(s.cash||0),0);
    const noncash=sales.reduce((a,s)=>a+Number(s.noncash||0),0);
    const rows2=payrollComputeRows(mk);const pr=rows2.find(r=>r.e.id===e.id);const salary=pr?pr.total:0;
    rows+=`<tr><td>${mk}</td><td>${workShifts}</td><td>${money(totalSales)}</td><td>${money(cash)}</td><td>${money(noncash)}</td><td>${money(salary)}</td></tr>`;
  }
  return `<div class="tools" style="margin-bottom:10px;"><span style="font-size:.85rem;color:var(--muted);">Архивирован: ${e.archivedDate||'—'}</span></div><div class="table-wrap"><table><tr><th>Месяц</th><th>Смен</th><th>Продажи</th><th>Наличные</th><th>Безнал</th><th>Зарплата</th></tr>${rows}</table></div>`;
}

const employeeFields=()=>[{name:'surname',label:'Фамилия'},{name:'firstName',label:'Имя',required:true},{name:'patronymic',label:'Отчество'},{name:'hireDate',label:'Дата приёма на работу',type:'date'},{name:'cityIds',label:'Город (до 2)',type:'checkgroup',max:2,required:true,options:cityOptions},{name:'pointIds',label:'Точки (до 5)',type:'checkgroup',max:5,options:()=>pointOptions()},{name:'role',label:'Должность',required:true},{name:'rateType',label:'Тип оплаты',type:'select',options:[{value:'shift',label:'Ставка за смену'},{value:'hourly',label:'Почасовая'},{value:'salary',label:'Оклад'}]},{name:'rate',label:'Сумма ставки/оклада, ₽',type:'number'},{name:'phone',label:'Телефон'},{name:'email',label:'Почта'},{name:'empLogin',label:'Логин (для привязки к учётной записи)'},{name:'status',label:'Статус',type:'select',options:[{value:'active',label:'Активен'},{value:'archived',label:'В архиве'}]}];
function composeEmployeeName(v){return[v.surname,v.firstName,v.patronymic].filter(Boolean).join(' ');}
ACTIONS.employee={
  add(){openForm('Новый сотрудник',employeeFields(),{cityIds:[db.cities[0]?.id].filter(Boolean),rateType:'shift',rate:2500,status:'active'},v=>{mutate(()=>db.employees.push({id:uid('e'),surname:v.surname,firstName:v.firstName,patronymic:v.patronymic,name:composeEmployeeName(v),hireDate:v.hireDate||null,cityIds:v.cityIds,pointIds:v.pointIds,cityId:v.cityIds[0]||null,pointId:v.pointIds[0]||null,role:v.role,rateType:v.rateType,rate:v.rate,phone:v.phone,email:v.email,empLogin:v.empLogin||null,status:v.status||'active'}));});},
  edit(id){const e=db.employees.find(x=>x.id===id);openForm('Изменить сотрудника',employeeFields(),e,v=>{mutate(()=>Object.assign(e,{surname:v.surname,firstName:v.firstName,patronymic:v.patronymic,name:composeEmployeeName(v),hireDate:v.hireDate||null,cityIds:v.cityIds,pointIds:v.pointIds,cityId:v.cityIds[0]||null,pointId:v.pointIds[0]||null,role:v.role,rateType:v.rateType,rate:v.rate,phone:v.phone,email:v.email,empLogin:v.empLogin||null,status:v.status||e.status}));});},
  delete(id){const e=db.employees.find(x=>x.id===id);mutate(()=>{if(e.status==='active'){e.status='archived';e.archivedDate=todayISO();}else{e.status='active';e.archivedDate=null;}});}
};
