/* =========================================================
   ЖУРНАЛ ДЕЙСТВИЙ
========================================================= */
let auditRows=[],auditFilterCity='',auditFilterPoint='',auditFilterUser='',auditFilterFrom='',auditFilterTo='',auditFilterAction='';
RENDERERS.audit=function(){
  if(!currentUser?.isAdmin)return'<div class="empty">Недостаточно прав</div>';
  if(!auditRows.length)setTimeout(async()=>{try{auditRows=(await api('/api/audit')).rows||[];render()}catch(e){}},0);
  if(!usersCache.length)setTimeout(()=>refreshUsers().catch(()=>{}),0);
  const matchingUsers=usersCache.filter(u=>{const uCities=new Set(u.cityIds||(u.cityId?[u.cityId]:[]));const uPoints=new Set(u.pointIds||(u.pointId?[u.pointId]:[]));if(auditFilterPoint&&!uPoints.has(auditFilterPoint))return false;if(auditFilterCity&&!uCities.has(auditFilterCity)&&![...uPoints].some(pid=>db.points?.find(p=>p.id===pid)?.cityId===auditFilterCity))return false;return true;});
  const matchingUserIds=new Set(matchingUsers.map(u=>u.id));let rows=auditRows;
  if(auditFilterCity||auditFilterPoint)rows=rows.filter(r=>matchingUserIds.has(r.userId));
  if(auditFilterUser)rows=rows.filter(r=>r.userId===auditFilterUser);
  if(auditFilterFrom)rows=rows.filter(r=>r.timestamp>=auditFilterFrom);
  if(auditFilterTo)rows=rows.filter(r=>r.timestamp<=auditFilterTo+'T23:59:59');
  if(auditFilterAction)rows=rows.filter(r=>r.action===auditFilterAction);
  const actionTypes=[...new Set(auditRows.map(r=>r.action))].sort();
  const pointOpts=auditFilterCity?(db.points||[]).filter(p=>p.cityId===auditFilterCity):(db.points||[]);
  const userOpts=auditFilterCity||auditFilterPoint?matchingUsers:usersCache;
  return `<div class="panel"><div class="panel-head"><h2>Журнал действий</h2><div class="tools"><input type="date" value="${auditFilterFrom}" data-filter="audit-from" style="width:130px;"/><input type="date" value="${auditFilterTo}" data-filter="audit-to" style="width:130px;"/><select data-filter="audit-city"><option value="">Все города</option>${(db.cities||[]).map(c=>`<option value="${c.id}" ${c.id===auditFilterCity?'selected':''}>${c.name}</option>`).join('')}</select><select data-filter="audit-point"><option value="">Все отделы</option>${pointOpts.map(p=>`<option value="${p.id}" ${p.id===auditFilterPoint?'selected':''}>${p.name}</option>`).join('')}</select><select data-filter="audit-action"><option value="">Все действия</option>${actionTypes.map(a=>`<option value="${a}" ${a===auditFilterAction?'selected':''}>${a}</option>`).join('')}</select><select data-filter="audit-user"><option value="">Все пользователи</option>${userOpts.map(u=>`<option value="${u.id}" ${u.id===auditFilterUser?'selected':''}>${u.displayName||u.login}</option>`).join('')}</select></div></div><div style="font-size:.78rem;color:var(--muted);margin:4px 0 8px;">Показано: ${rows.length} из ${auditRows.length}</div><div class="table-wrap"><table><tr><th>Дата</th><th>Пользователь</th><th>Действие</th><th>Раздел</th><th>Подробности</th></tr>${rows.slice(0,300).map(r=>`<tr><td style="white-space:nowrap;">${r.timestamp.replace('T',' ').slice(0,19)}</td><td>${r.user||'—'}</td><td>${r.action}</td><td>${r.entity}</td><td class="wrap">${r.details||'—'}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Записей нет</td></tr>'}</table></div></div>`;
};
FILTER_HANDLERS['audit-city']=(el)=>{auditFilterCity=el.value;auditFilterPoint='';auditFilterUser='';render();};
FILTER_HANDLERS['audit-point']=(el)=>{auditFilterPoint=el.value;auditFilterUser='';render();};
FILTER_HANDLERS['audit-user']=(el)=>{auditFilterUser=el.value;render();};
FILTER_HANDLERS['audit-from']=(el)=>{auditFilterFrom=el.value;render();};
FILTER_HANDLERS['audit-to']=(el)=>{auditFilterTo=el.value;render();};
FILTER_HANDLERS['audit-action']=(el)=>{auditFilterAction=el.value;render();};
ACTIONS.audit={'clear-audit-filter'(){auditFilterCity='';auditFilterPoint='';auditFilterUser='';auditFilterFrom='';auditFilterTo='';auditFilterAction='';render();}};
