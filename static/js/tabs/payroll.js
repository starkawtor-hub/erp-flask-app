/* =========================================================
   ЗАРПЛАТА
========================================================= */
var payrollCity=null, payrollDept=null, payrollMonth=currentMonth();

function employeeAssignedPointIds(e){
  var account = usersCache.find(function(u){ return u.employeeId === e.id; });
  var ids = (account && account.pointIds && account.pointIds.length) ? account.pointIds : (e.pointIds && e.pointIds.length ? e.pointIds : (e.pointId ? [e.pointId] : []));
  return Array.from(new Set(ids.filter(Boolean)));
}

function payrollSourceRows(mk){
  return db.employees.filter(function(e){ return e.status==='active'; }).map(function(e){
    var base=0, bonus=0, bonusNote='—', shiftCount=0, bonusPct=0, planLevelNo=0;
    var specialBase=0;
    var adjKey=e.id+'__'+mk;
    var adj=db.payrollAdjustments[adjKey]||{};
    var manualBonus=Number(adj.manualBonus||0);
    var manualDeduction=Number(adj.manualDeduction||0);
    var pointIds=employeeAssignedPointIds(e);
    var pointDetails=pointIds.map(function(pointId){
      var plan=db.retailPlans.find(function(p){ return p.pointId===pointId && p.month===mk; })||null;
      var fact=db.retailSales.filter(function(x){ return x.pointId===pointId && monthKeyOf(x.date)===mk; }).reduce(function(a,x){ return a+Number(x.amount||0); },0);
      var lv=plan?planLevel(fact,plan):{level:0,bonusPct:0};
      return {pointId:pointId, pointName:pointName(pointId), fact:fact, plan:plan, level:lv.level, bonusPct:lv.bonusPct};
    });
    var shifts=db.shifts.filter(function(x){ return x.employeeId===e.id && monthKeyOf(x.date)===mk && x.status==='confirmed'; });
    var pointShifts=shifts.filter(function(x){ return FLAT_RATE_TYPES.indexOf(x.type)===-1; });
    var specialShifts=shifts.filter(function(x){ return FLAT_RATE_TYPES.indexOf(x.type)!==-1; });
    shiftCount=pointShifts.reduce(function(a,x){ return a+shiftWeight(x.type); },0);
    specialBase=specialShifts.reduce(function(a,x){ return a+Number((db.shiftRates||{})[x.type]||0); },0);
    var notes=[];
    if(e.rateType==='shift'){
      base=Math.round(shiftCount*Number(e.rate||0))+Math.round(specialBase);
      if(pointDetails.length){
        var best=pointDetails.sort(function(a,b){ return b.bonusPct-a.bonusPct; })[0];
        bonusPct=best.bonusPct||0;
        planLevelNo=best.level||0;
        bonus=Math.round(base*bonusPct/100);
      }
    } else {
      base=Number(e.rate||0);
    }
    if(manualBonus) bonus+=manualBonus;
    var total=base+bonus-manualDeduction;
    return {e:e, employeeId:e.id, base:base, bonus:bonus, bonusPct:bonusPct, manualBonus:manualBonus, manualDeduction:manualDeduction, bonusNote:notes.join('; ')||'—', total:Math.max(total,0), shiftCount:shiftCount, pointDetails:pointDetails, pointIds:pointIds};
  });
}

function payrollComputeRows(mk){
  var snap=db.payrollSnapshots&&db.payrollSnapshots[mk];
  if(!snap||!snap.rows) return payrollSourceRows(mk);
  return snap.rows.map(function(saved){
    var e=db.employees.find(function(x){ return x.id===saved.employeeId; })||saved.e;
    return Object.assign({}, saved, {e:e});
  });
}

function levelStr(l){
  if(l===3) return '\u041F\u043B\u0430\u043D \u21163';
  if(l===2) return '\u041F\u043B\u0430\u043D \u21162';
  if(l===1) return '\u041F\u043B\u0430\u043D \u21161';
  return '\u2014';
}

RENDERERS.payroll=function(){
  if(!db.payrollSnapshots) db.payrollSnapshots={};
  var mk=payrollMonth;
  var rows=payrollComputeRows(mk);
  var frozen=!!db.payrollSnapshots[mk];
  var grandTotal=rows.reduce(function(a,r){ return a+r.total; },0);
  var controls='<div class="tools"><input type="month" value="'+mk+'" data-filter="payroll-month"/>';
  controls+='<span class="badge '+(frozen?'good':'warn')+'">'+(frozen?'\u0417\u0430\u0444\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u043D':'\u0427\u0435\u0440\u043D\u043E\u0432\u0438\u043A')+'</span>';
  if(canChangeRates()){
    controls+='<button class="btn '+(frozen?'':'primary')+'" data-action="freeze" data-entity="payroll" data-id="'+mk+'">'+(frozen?'\u041F\u0435\u0440\u0435\u0441\u0447\u0438\u0442\u0430\u0442\u044C':'\u0417\u0430\u0444\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u0442\u044C')+'</button>';
  }
  controls+='</div>';

  if(!payrollCity){
    var cityCards=db.cities.map(function(c){
      var cr=rows.filter(function(r){ return empHasCity(r.e,c.id); });
      return {c:c, sum:cr.reduce(function(a,r){ return a+r.total; },0), count:cr.length};
    });
    var html='<div class="grid cards"><div class="card"><div class="label">\u0424\u043E\u043D\u0434 \u043E\u043F\u043B\u0430\u0442\u044B \u2014 '+mk+'</div><div class="value">'+money(grandTotal)+'</div><div class="sub">'+(frozen?'\u0418\u0441\u0442\u043E\u0440\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0440\u0430\u0441\u0447\u0451\u0442':'\u0420\u0430\u0441\u0447\u0451\u0442 \u043F\u043E \u0442\u0435\u043A\u0443\u0449\u0438\u043C \u0434\u0430\u043D\u043D\u044B\u043C')+'</div></div></div>';
    html+='<div class="panel"><div class="panel-head"><h2>\u0417\u0430\u0440\u043F\u043B\u0430\u0442\u0430 \u043F\u043E \u0433\u043E\u0440\u043E\u0434\u0430\u043C</h2>'+controls+'</div>';
    html+='<div class="grid cards">';
    cityCards.forEach(function(r){
      html+='<div class="card city-pick" data-action="pick" data-entity="paycity" data-id="'+r.c.id+'" style="cursor:pointer">';
      html+='<div class="label">'+r.c.name+'</div><div class="value">'+money(r.sum)+'</div><div class="sub">'+r.count+' \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432</div></div>';
    });
    html+='</div></div>';
    return html;
  }

  var cityRows=rows.filter(function(r){ return empHasCity(r.e,payrollCity); });
  if(!payrollDept){
    var deptMap={};
    cityRows.forEach(function(r){
      var ids=r.pointIds&&r.pointIds.length?r.pointIds:['__none__'];
      ids.forEach(function(key){
        if(!deptMap[key]) deptMap[key]={key:key, name:key==='__none__'?'\u0411\u0435\u0437 \u0442\u043E\u0447\u043A\u0438':pointName(key), sum:0, count:new Set()};
        deptMap[key].sum+=r.total;
        deptMap[key].count.add(r.e.id);
      });
    });
    var html='<div class="panel"><div class="panel-head"><h2>';
    html+='<button class="btn ghost small" data-action="back" data-entity="paycity">← \u0412\u0441\u0435 \u0433\u043E\u0440\u043E\u0434\u0430</button> ';
    html+='\u0417\u0430\u0440\u043F\u043B\u0430\u0442\u0430 \u2014 '+cityName(payrollCity)+'</h2>'+controls+'</div>';
    html+='<div class="grid cards">';
    Object.values(deptMap).forEach(function(d){
      html+='<div class="card city-pick" data-action="pick" data-entity="paydept" data-id="'+d.key+'" style="cursor:pointer">';
      html+='<div class="label">'+d.name+'</div><div class="value">'+money(d.sum)+'</div><div class="sub">'+d.count.size+' \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432</div></div>';
    });
    html+='</div></div>';
    return html;
  }

  var deptRows=cityRows.filter(function(r){
    if(payrollDept==='__none__') return !r.pointIds||!r.pointIds.length;
    return r.pointIds&&r.pointIds.indexOf(payrollDept)!==-1;
  });
  var deptName=payrollDept==='__none__'?'\u0411\u0435\u0437 \u0442\u043E\u0447\u043A\u0438':pointName(payrollDept);
  var html='<div class="panel"><div class="panel-head"><h2>';
  html+='<button class="btn ghost small" data-action="back" data-entity="paydept">← \u041E\u0442\u0434\u0435\u043B\u044B \u0433\u043E\u0440\u043E\u0434\u0430</button> ';
  html+=cityName(payrollCity)+' \u2014 '+deptName+'</h2>'+controls+'</div>';
  html+='<div class="table-wrap"><table><tr><th>\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A</th><th>\u0414\u043E\u043B\u0436\u043D\u043E\u0441\u0442\u044C</th><th>\u0421\u043C\u0435\u043D</th><th>\u0411\u0430\u0437\u0430</th><th>%</th><th>\u041F\u0440\u0435\u043C\u0438\u044F</th><th>\u0418\u0442\u043E\u0433\u043E</th><th></th></tr>';
  if(deptRows.length===0){
    html+='<tr><td colspan="8" class="empty">\u041D\u0435\u0442 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432</td></tr>';
  } else {
    deptRows.forEach(function(r){
      html+='<tr><td><strong>'+r.e.name+'</strong></td><td>'+r.e.role+'</td>';
      html+='<td>'+(r.e.rateType==='shift'?r.shiftCount:'—')+'</td>';
      html+='<td>'+money(r.base)+'</td><td>'+(r.bonusPct||0)+'%</td>';
      html+='<td>'+money(r.bonus)+'</td><td><strong>'+money(r.total)+'</strong></td>';
      html+='<td><button class="btn small" data-action="detail" data-entity="payroll" data-id="'+r.e.id+'">\u0420\u0430\u0441\u0448\u0438\u0444\u0440\u043E\u0432\u043A\u0430</button> ';
      html+='<button class="btn small" data-action="bonus" data-entity="payroll" data-id="'+r.e.id+'">\u041F\u0440\u0435\u043C\u0438\u044F</button></td></tr>';
    });
  }
  html+='</table></div></div>';
  return html;
};

FILTER_HANDLERS['payroll-month']=function(el){ payrollMonth=el.value; payrollCity=null; payrollDept=null; render(); };
ACTIONS.paycity={pick:function(id){ payrollCity=id; payrollDept=null; render(); }, back:function(){ payrollCity=null; payrollDept=null; render(); }};
ACTIONS.paydept={pick:function(id){ payrollDept=id; render(); }, back:function(){ payrollDept=null; render(); }};

ACTIONS.payroll={
  back: function(){ payrollDept=null; render(); },
  detail: function(employeeId){
    var r=payrollComputeRows(payrollMonth).find(function(x){ return x.e.id===employeeId; });
    if(!r) return;
    var overlay=document.getElementById('modal-overlay');
    document.getElementById('modal-title').textContent=r.e.name+' \u2014 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u0430 \u0437\u0430 '+payrollMonth;
    var body=document.getElementById('modal-body');
    var html='<div class="grid cards" style="margin-bottom:14px;">';
    html+='<div class="card"><div class="label">\u0421\u043C\u0435\u043D</div><div class="value">'+r.shiftCount+'</div></div>';
    html+='<div class="card"><div class="label">\u0411\u0430\u0437\u0430</div><div class="value">'+money(r.base)+'</div></div>';
    html+='<div class="card"><div class="label">\u041F\u0440\u043E\u0446\u0435\u043D\u0442</div><div class="value">'+(r.bonusPct||0)+'%</div><div class="sub">'+r.bonusNote+'</div></div>';
    html+='<div class="card"><div class="label">\u041F\u0440\u0435\u043C\u0438\u044F</div><div class="value">'+money(r.bonus)+'</div></div>';
    html+='<div class="card"><div class="label">\u0418\u0442\u043E\u0433\u043E</div><div class="value" style="font-size:1.1em;">'+money(r.total)+'</div></div></div>';
    html+='<h4>\u041F\u0440\u043E\u0434\u0430\u0436\u0438 \u0438 \u043F\u043B\u0430\u043D\u044B \u0442\u043E\u0447\u0435\u043A</h4>';
    html+='<div class="table-wrap"><table><tr><th>\u0422\u043E\u0447\u043A\u0430</th><th>\u041F\u0440\u043E\u0434\u0430\u0436\u0438</th><th>\u041F\u043B\u0430\u043D 1/2/3</th><th>\u0423\u0440\u043E\u0432\u0435\u043D\u044C</th><th>%</th></tr>';
    if(r.pointDetails&&r.pointDetails.length){
      r.pointDetails.forEach(function(pd){
        html+='<tr><td>'+pd.pointName+'</td><td>'+money(pd.fact)+'</td>';
        html+='<td>'+(pd.plan?money(pd.plan.plan1)+' / '+money(pd.plan.plan2)+' / '+money(pd.plan.plan3):'\u2014')+'</td>';
        html+='<td>'+(pd.level?levelStr(pd.level):'\u2014')+'</td><td>'+(pd.bonusPct||0)+'%</td></tr>';
      });
    } else {
      html+='<tr><td colspan="5" class="empty">\u0422\u043E\u0447\u043A\u0438 \u043D\u0435 \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u044B</td></tr>';
    }
    html+='</table></div>';
    body.innerHTML=html;
    var actions=document.getElementById('modal-actions');
    actions.innerHTML='';
    var closeBtn=document.createElement('button');
    closeBtn.className='btn primary';
    closeBtn.textContent='\u0417\u0430\u043A\u0440\u044B\u0442\u044C';
    closeBtn.onclick=closeModal;
    actions.appendChild(closeBtn);
    overlay.classList.add('show');
  },
  bonus: function(employeeId){
    var key=employeeId+'__'+payrollMonth;
    var current=db.payrollAdjustments[key]||{manualBonus:0,manualDeduction:0,additionReason:'',deductionReason:'',additionType:'bonus'};
    openForm('\u041D\u0430\u0447\u0438\u0441\u043B\u0435\u043D\u0438\u044F \u0438 \u0443\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u044F \u0437\u0430 '+payrollMonth,[
      {name:'additionType',label:'\u0422\u0438\u043F \u043D\u0430\u0447\u0438\u0441\u043B\u0435\u043D\u0438\u044F',type:'select',options:[{value:'bonus',label:'\u041F\u0440\u0435\u043C\u0438\u044F'},{value:'additional',label:'\u0414\u043E\u043F\u043B\u0430\u0442\u0430'},{value:'compensation',label:'\u041A\u043E\u043C\u043F\u0435\u043D\u0441\u0430\u0446\u0438\u044F'}]},
      {name:'manualBonus',label:'\u0421\u0443\u043C\u043C\u0430 \u043D\u0430\u0447\u0438\u0441\u043B\u0435\u043D\u0438\u044F, \u20BD',type:'number'},
      {name:'additionReason',label:'\u041F\u0440\u0438\u0447\u0438\u043D\u0430 \u043D\u0430\u0447\u0438\u0441\u043B\u0435\u043D\u0438\u044F'},
      {name:'manualDeduction',label:'\u0421\u0443\u043C\u043C\u0430 \u0443\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u044F, \u20BD',type:'number'},
      {name:'deductionReason',label:'\u041E\u0441\u043D\u043E\u0432\u0430\u043D\u0438\u0435 \u0443\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u044F'}
    ],current,function(v){ mutate(function(){ db.payrollAdjustments[key]=v; }); });
  },
  freeze: function(mk){
    var exists=!!db.payrollSnapshots[mk];
    openConfirm((exists?'\u041F\u0435\u0440\u0435\u0441\u0447\u0438\u0442\u0430\u0442\u044C':'\u0417\u0430\u0444\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u0442\u044C')+' \u0440\u0430\u0441\u0447\u0451\u0442 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u044B \u0437\u0430 '+mk+'?',function(){
      mutate(function(){
        var rows=payrollSourceRows(mk).map(function(r){ return JSON.parse(JSON.stringify(r)); });
        db.payrollSnapshots[mk]={month:mk,frozenAt:new Date().toISOString(),status:exists?db.payrollSnapshots[mk].status:'confirmed',rows:rows};
      });
    });
  }
};
