/* =========================================================
   ЗАДАЧИ
========================================================= */
let taskFilterStatus='all',taskFilterCity='',taskFilterPoint='',taskFilterDueToday=false,taskFilterType='',taskView='list',taskCalendarMonth=currentMonth();

function checkReminders(){
  if(!db.reminders)db.reminders=[];
  const today=todayISO();
  db.reminders.forEach(r=>{
    if(r.done||r.fired)return;
    if(r.date<=today){
      r.fired=true;
      notify(['director','citydir','retailhead'], '\u23F0 \u041D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435: '+r.text+' (\u0434\u043B\u044F: '+(r.employeeId?empName(r.employeeId):'\u0432\u0441\u0435')+')');
    }
  });
}

RENDERERS.tasks = function(){
  checkReminders();
  var statuses = ['\u041D\u043E\u0432\u0430\u044F','\u041F\u0440\u0438\u043D\u044F\u0442\u0430','\u0412 \u0440\u0430\u0431\u043E\u0442\u0435','\u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430','\u041F\u0440\u043E\u0441\u0440\u043E\u0447\u0435\u043D\u0430','\u041E\u0442\u043C\u0435\u043D\u0435\u043D\u0430','\u0422\u0440\u0435\u0431\u0443\u0435\u0442 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438','\u0412\u043E\u0437\u0432\u0440\u0430\u0449\u0435\u043D\u0430 \u043D\u0430 \u0434\u043E\u0440\u0430\u0431\u043E\u0442\u043A\u0443'];
  var base = db.tasks.slice().sort(function(a,b){ return a.due < b.due ? -1 : 1; });

  if(taskFilterCity) base = base.filter(function(t){ return t.cityId===taskFilterCity || (t.cityIds||[]).indexOf(taskFilterCity)!==-1; });
  if(taskFilterPoint) base = base.filter(function(t){ return taskPoints(t).indexOf(taskFilterPoint)!==-1; });
  if(taskFilterDueToday) base = base.filter(function(t){ return t.due===todayISO(); });
  if(taskFilterType) base = base.filter(function(t){ return (t.taskType||'\u0417\u0430\u0434\u0430\u0447\u0430')===taskFilterType; });

  base.forEach(function(t){
    if(t.due && t.due < todayISO() && ['\u041D\u043E\u0432\u0430\u044F','\u041F\u0440\u0438\u043D\u044F\u0442\u0430','\u0412 \u0440\u0430\u0431\u043E\u0442\u0435'].indexOf(t.status)===-1){
      t.status = '\u041F\u0440\u043E\u0441\u0440\u043E\u0447\u0435\u043D\u0430';
    }
  });

  var counts = {all: base.length};
  statuses.forEach(function(st){ counts[st] = base.filter(function(t){ return t.status===st; }).length; });

  var list = taskFilterStatus==='all' ? base : base.filter(function(t){ return t.status===taskFilterStatus; });
  var pointOpts = taskFilterCity ? pointOptions(taskFilterCity) : pointOptions();

  var viewTabs = '<div class="pillrow" style="margin-bottom:10px;">';
  viewTabs += '<div class="pill '+(taskView==='list'?'active':'')+'" data-filter="task-view" data-val="list">\u0421\u043F\u0438\u0441\u043E\u043A</div>';
  viewTabs += '<div class="pill '+(taskView==='calendar'?'active':'')+'" data-filter="task-view" data-val="calendar">\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C</div>';
  viewTabs += '</div>';

  if(taskView==='calendar') return renderTaskCalendar(base);

  if(!db.reminders) db.reminders=[];
  var myReminders = db.reminders.filter(function(r){
    return !r.done && (currentUser?.isAdmin || r.employeeId===currentUser?.employeeId || !r.employeeId);
  });

  var remindersHtml = '';
  if(myReminders.length){
    remindersHtml = '<div class="panel" style="border-left:3px solid var(--accent);">';
    remindersHtml += '<div class="panel-head"><h2 style="font-size:1rem;">\u23F0 \u041D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u044F</h2>';
    remindersHtml += '<div class="tools"><button class="btn small primary" data-action="add-reminder" data-entity="tasks">+ \u041D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435</button></div></div>';
    remindersHtml += '<div class="table-wrap"><table><tr><th>\u0414\u0430\u0442\u0430</th><th>\u0422\u0435\u043A\u0441\u0442</th><th>\u0414\u043B\u044F \u043A\u043E\u0433\u043E</th><th></th></tr>';
    myReminders.slice(0,10).forEach(function(r){
      remindersHtml += '<tr style="'+(r.fired?'opacity:.6;':'')+'">';
      remindersHtml += '<td style="white-space:nowrap;">'+r.date+'</td>';
      remindersHtml += '<td>'+r.text+'</td>';
      remindersHtml += '<td>'+(r.employeeId?empName(r.employeeId):'\u0412\u0441\u0435')+'</td>';
      remindersHtml += '<td><button class="btn small danger" data-action="done-reminder" data-entity="tasks" data-id="'+r.id+'">\u2713 \u0413\u043E\u0442\u043E\u0432\u043E</button></td></tr>';
    });
    remindersHtml += '</table></div></div>';
  }

  var html = '<div class="panel"><div class="panel-head"><h2>\u0417\u0430\u0434\u0430\u0447\u0438 \u0438 \u043D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u044F</h2>';
  html += '<div class="tools">' + viewTabs;
  if(canManageTasks()){
    html += '<select data-filter="task-city"><option value="">\u0412\u0441\u0435 \u0433\u043E\u0440\u043E\u0434\u0430</option>';
    db.cities.forEach(function(c){ html += '<option value="'+c.id+'" '+(c.id===taskFilterCity?'selected':'')+'>'+c.name+'</option>'; });
    html += '</select>';
  }
  html += '<select data-filter="task-type"><option value="">\u0412\u0441\u0435 \u0442\u0438\u043F\u044B</option>';
  html += '<option value="\u0417\u0430\u0434\u0430\u0447\u0430" '+(taskFilterType==='\u0417\u0430\u0434\u0430\u0447\u0430'?'selected':'')+'>\u0417\u0430\u0434\u0430\u0447\u0430</option>';
  html += '</select>';
  if(canCreateTasks()){
    html += '<button class="btn primary" data-action="add" data-entity="task">+ \u041D\u043E\u0432\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430</button>';
  }
  html += '</div></div>' + remindersHtml;

  html += '<div class="pillrow"><div class="pill '+(taskFilterStatus==='all'?'active':'')+'" data-filter="task-status" data-val="all">\u0412\u0441\u0435 ('+counts.all+')</div>';
  statuses.forEach(function(st){
    html += '<div class="pill '+(taskFilterStatus===st?'active':'')+'" data-filter="task-status" data-val="'+st+'">'+st+' ('+counts[st]+')</div>';
  });
  html += '</div>';

  html += '<div class="table-wrap"><table><tr><th>\u0417\u0430\u0434\u0430\u0447\u0430</th><th>\u0421\u0440\u043E\u043A</th><th>\u0421\u0442\u0430\u0442\u0443\u0441</th><th>\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u044F</th></tr>';

  if(list.length === 0){
    html += '<tr><td colspan="4" class="empty">\u0417\u0430\u0434\u0430\u0447 \u043D\u0435\u0442</td></tr>';
  } else {
    list.forEach(function(t){
      var editable = canManageTasks();
      html += '<tr>';
      html += '<td class="wrap"><b>'+t.title+'</b>'+(t.comment?'<div class="sub">'+t.comment+'</div>':'')+'</td>';
      html += '<td>'+(t.due||'—')+'</td>';
      html += '<td>'+(t.status||'\u041D\u043E\u0432\u0430\u044F')+'</td>';
      html += '<td>';
      if(editable){
        html += '<button class="btn small" data-action="edit" data-entity="task" data-id="'+t.id+'">\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C</button> ';
        html += '<button class="btn small danger" data-action="delete" data-entity="task" data-id="'+t.id+'">\u0423\u0434\u0430\u043B\u0438\u0442\u044C</button>';
      }
      html += '</td></tr>';
    });
  }
  html += '</table></div></div>';
  return html;
};

function renderTaskCalendar(tasks){
  var mk = taskCalendarMonth;
  var parts = mk.split('-').map(Number);
  var y = parts[0], m = parts[1];
  var dim = daysInMonth(mk);
  var today = todayISO();
  var WK = ['\u041F\u043D','\u0412\u0442','\u0421\u0440','\u0427\u0442','\u041F\u0442','\u0421\u0431','\u0412\u0441'];
  var firstDay = new Date(y, m-1, 1).getDay();
  var startOffset = (firstDay+6)%7;

  var tasksByDay = {};
  tasks.forEach(function(t){
    if(t.due && t.due.startsWith(mk)){
      var day = parseInt(t.due.slice(8,10));
      if(!tasksByDay[day]) tasksByDay[day]=[];
      tasksByDay[day].push(t);
    }
  });

  var cells = '';
  for(var i=0;i<startOffset;i++) cells += '<td style="background:#f9fafb;"></td>';
  for(var d=1;d<=dim;d++){
    var iso = mk+'-'+String(d).padStart(2,'0');
    var dayTasks = tasksByDay[d]||[];
    var isToday = iso===today;
    cells += '<td style="vertical-align:top;padding:4px;border:1px solid var(--border);'+(isToday?'background:#eef4ff;':'')+'">';
    cells += '<div style="font-size:.78rem;font-weight:'+(isToday?'700':'400')+';color:'+(isToday?'var(--accent)':'var(--muted)')+';margin-bottom:2px;">'+d+'</div>';
    dayTasks.slice(0,3).forEach(function(t){
      cells += '<div style="font-size:.68rem;padding:1px 4px;border-radius:3px;margin-bottom:1px;background:#eef1f6;">'+t.title+'</div>';
    });
    if(dayTasks.length>3) cells += '<div style="font-size:.65rem;color:var(--muted);">+'+(dayTasks.length-3)+'</div>';
    cells += '</td>';
    if((startOffset+d)%7===0) cells += '</tr><tr>';
  }

  var monthNames = ['\u042F\u043D\u0432\u0430\u0440\u044C','\u0424\u0435\u0432\u0440\u0430\u043B\u044C','\u041C\u0430\u0440\u0442','\u0410\u043F\u0440\u0435\u043B\u044C','\u041C\u0430\u0439','\u0418\u044E\u043D\u044C','\u0418\u044E\u043B\u044C','\u0410\u0432\u0433\u0443\u0441\u0442','\u0421\u0435\u043D\u0442\u044F\u0431\u0440\u044C','\u041E\u043A\u0442\u044F\u0431\u0440\u044C','\u041D\u043E\u044F\u0431\u0440\u044C','\u0414\u0435\u043A\u0430\u0431\u0440\u044C'];
  var monthLabel = monthNames[m-1] + ' ' + y;

  var html = '<div class="panel"><div class="panel-head"><h2>';
  html += '<button class="btn ghost small" data-action="cal-back" data-entity="tasks" style="margin-right:8px;">\u2190 \u0417\u0430\u0434\u0430\u0447\u0438</button>';
  html += '\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0437\u0430\u0434\u0430\u0447 \u2014 ' + monthLabel + '</h2>';
  html += '<div class="tools">';
  html += '<button class="btn small" data-action="cal-prev" data-entity="tasks">\u2190 \u041F\u0440\u0435\u0434. \u043C\u0435\u0441\u044F\u0446</button>';
  html += '<button class="btn small" data-action="cal-today" data-entity="tasks">\u0421\u0435\u0433\u043E\u0434\u043D\u044F</button>';
  html += '<button class="btn small" data-action="cal-next" data-entity="tasks">\u0421\u043B\u0435\u0434. \u043C\u0435\u0441\u044F\u0446 \u2192</button>';
  html += '</div></div>';
  html += '<div class="table-wrap"><table style="table-layout:fixed;"><tr>';
  WK.forEach(function(d){ html += '<th style="text-align:center;font-size:.78rem;">'+d+'</th>'; });
  html += '</tr><tr>' + cells + '</tr></table></div></div>';
  return html;
}

FILTER_HANDLERS['task-status'] = function(el){ taskFilterStatus=el.dataset.val; render(); };
FILTER_HANDLERS['task-city'] = function(el){ taskFilterCity=el.value; render(); };
FILTER_HANDLERS['task-type'] = function(el){ taskFilterType=el.value; render(); };
FILTER_HANDLERS['task-due-today'] = function(el){ taskFilterDueToday=el.checked; render(); };
FILTER_HANDLERS['task-view'] = function(el){ taskView=el.dataset.val; render(); };
FILTER_HANDLERS['task-cal-month'] = function(el){ taskCalendarMonth=el.value; render(); };

document.addEventListener('click',function(e){
  var pill=e.target.closest('.pill[data-filter="task-status"]');
  if(pill) FILTER_HANDLERS['task-status'](pill);
});

ACTIONS.task = {
  'cal-back': function(){ taskView='list'; render(); },
  'cal-today': function(){ taskCalendarMonth=currentMonth(); render(); },
  add: function(){ if(canCreateTasks()) taskForm(null); },
  edit: function(id){ if(canManageTasks()) taskForm(db.tasks.find(function(x){return x.id===id;})); },
  delete: function(id){
    if(!canManageTasks()) return;
    openConfirm('\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443?', function(){
      mutate(function(){ db.tasks=db.tasks.filter(function(t){return t.id!==id;}); });
    });
  },
  'add-reminder': function(){
    openForm('\u041D\u043E\u0432\u043E\u0435 \u043D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435',[
      {name:'date',label:'\u0414\u0430\u0442\u0430',type:'date',required:true},
      {name:'text',label:'\u0422\u0435\u043A\u0441\u0442',required:true},
      {name:'employeeId',label:'\u0414\u043B\u044F \u043A\u043E\u0433\u043E',type:'select',options:employeeOptionsWithEmpty}
    ],{date:todayISO()},function(v){
      mutate(function(){
        if(!db.reminders) db.reminders=[];
        db.reminders.push({id:uid('rm'),date:v.date,text:v.text,employeeId:v.employeeId||null,done:false,fired:false,createdAt:new Date().toISOString()});
      });
    });
  },
  'done-reminder': function(id){
    mutate(function(){ var r=db.reminders.find(function(x){return x.id===id;}); if(r) r.done=true; });
  },
  'cal-prev': function(){
    var parts=taskCalendarMonth.split('-').map(Number);
    var pm=new Date(parts[0],parts[1]-2,1);
    taskCalendarMonth=pm.getFullYear()+'-'+String(pm.getMonth()+1).padStart(2,'0');
    render();
  },
  'cal-next': function(){
    var parts=taskCalendarMonth.split('-').map(Number);
    var nm=new Date(parts[0],parts[1],1);
    taskCalendarMonth=nm.getFullYear()+'-'+String(nm.getMonth()+1).padStart(2,'0');
    render();
  }
};

function taskForm(task){
  var overlay=document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent=task?'\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443':'\u041D\u043E\u0432\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430';
  var body=document.getElementById('modal-body');
  body.innerHTML = '<label class="field"><span>\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435</span><input id="tf-title" value="'+(task?task.title:'')+'"></label>'
    + '<label class="field"><span>\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435</span><textarea id="tf-comment" rows="2">'+(task?task.comment||'':'')+'</textarea></label>'
    + '<label class="field"><span>\u0421\u0440\u043E\u043A</span><input type="date" id="tf-due" value="'+(task?task.due||todayISO():todayISO())+'"></label>'
    + '<label class="field"><span>\u041F\u0440\u0438\u043E\u0440\u0438\u0442\u0435\u0442</span><select id="tf-priority">'
    + ['\u0412\u044B\u0441\u043E\u043A\u0438\u0439','\u0421\u0440\u0435\u0434\u043D\u0438\u0439','\u041D\u0438\u0437\u043A\u0438\u0439'].map(function(x){return '<option '+(task&&task.priority===x?'selected':'')+'>'+x+'</option>';}).join('')
    + '</select></label>';

  var actions=document.getElementById('modal-actions');
  actions.innerHTML='';
  var cancel=document.createElement('button');cancel.className='btn';cancel.textContent='\u041E\u0442\u043C\u0435\u043D\u0430';cancel.onclick=closeModal;
  var save=document.createElement('button');save.className='btn primary';save.textContent='\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C';
  save.onclick=function(){
    var title=document.getElementById('tf-title').value.trim();
    var due=document.getElementById('tf-due').value;
    if(!title||!due){alert('\u0417\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0438 \u0441\u0440\u043E\u043A');return;}
    var v={title:title,comment:document.getElementById('tf-comment').value.trim(),due:due,priority:document.getElementById('tf-priority').value,status:task?task.status:'\u041D\u043E\u0432\u0430\u044F'};
    mutate(function(){
      if(task) Object.assign(task,v);
      else db.tasks.push({id:uid('t'),createdAt:new Date().toISOString(),createdBy:currentUser.id,cityId:null,pointId:null,assigneeId:null,assigneeIds:[],responsibleId:null,...v});
    });
    closeModal();
  };
  actions.append(cancel,save);
  overlay.classList.add('show');
}
