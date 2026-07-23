/* =========================================================
   ГОРОДА И ТОЧКИ
========================================================= */
RENDERERS.structure = function(){
  return `
  <div class="panel">
    <div class="panel-head"><h2>Города</h2><div class="tools"><button class="btn primary" data-action="add" data-entity="city">+ Добавить город</button></div></div>
    <div class="table-wrap"><table>
      <tr><th>Город</th><th>Точек</th><th></th></tr>
      ${db.cities.map(c=>`<tr>
        <td>${c.name}</td><td>${pointsByCity(c.id).length}</td>
        <td><button class="btn small" data-action="edit" data-entity="city" data-id="${c.id}">Изменить</button>
        <button class="btn small danger" data-action="delete" data-entity="city" data-id="${c.id}">Удалить</button></td>
      </tr>`).join('') || `<tr><td colspan="3" class="empty">Городов нет</td></tr>`}
    </table></div>
  </div>
  <div class="panel">
    <div class="panel-head"><h2>Точки и подразделения</h2><div class="tools"><button class="btn primary" data-action="add" data-entity="point">+ Добавить точку</button></div></div>
    <div class="table-wrap"><table>
      <tr><th>Код</th><th>Название</th><th>Город</th><th>Тип</th><th>Статус</th><th></th></tr>
      ${db.points.map(p=>`<tr>
        <td><span class="badge neutral" style="font-family:monospace;font-weight:700;">${p.code||'—'}</span></td>
        <td>${p.name}</td><td>${cityName(p.cityId)}</td><td>${p.type==='retail'?'Розница':'Опт/отдел'}</td>
        <td>${p.archived?'<span class="badge neutral">Архив</span>':'<span class="badge good">Активна</span>'}</td>
        <td><button class="btn small" data-action="edit" data-entity="point" data-id="${p.id}">Изменить</button>
        <button class="btn small danger" data-action="delete" data-entity="point" data-id="${p.id}">${p.archived?'Восстановить':'В архив'}</button></td>
      </tr>`).join('') || `<tr><td colspan="6" class="empty">Точек нет</td></tr>`}
    </table></div>
  </div>`;
};

const RESERVED_SHIFT_CODES = new Set(['В','О','Б','П','У','К']);
function assignPointCode(name, excludePointId){
  const used = new Set(db.points.filter(p=>p.id!==excludePointId && p.code).map(p=>p.code));
  const clean = name.toUpperCase().replace(/[^А-ЯA-Z]/g,'');
  const candidates = [clean.slice(0,1), clean.slice(0,2), clean.slice(0,3)];
  for(const c of candidates){
    if(c && !RESERVED_SHIFT_CODES.has(c) && !used.has(c)) return c;
  }
  const alphabet = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ'.split('');
  for(const letter of alphabet){
    if(!RESERVED_SHIFT_CODES.has(letter) && !used.has(letter)) return letter;
  }
  return clean.slice(0,2) || '??';
}
function migratePoint(p){
  if(!p.code) p.code = assignPointCode(p.name, p.id);
  return p;
}

ACTIONS.city = {
  add(){ openForm('Новый город', [{name:'name',label:'Название города',required:true}], {}, (v)=>{
    mutate(()=> db.cities.push({id:uid('c'), name:v.name}));
  });},
  edit(id){ const c=db.cities.find(x=>x.id===id); openForm('Изменить город', [{name:'name',label:'Название города',required:true}], c, (v)=>{
    mutate(()=> Object.assign(c, v));
  });},
  delete(id){ openConfirm('Удалить город? Точки и сотрудники этого города останутся, но потеряют привязку к городу в отчетах.', ()=>{
    mutate(()=> db.cities = db.cities.filter(c=>c.id!==id));
  });}
};
ACTIONS.point = {
  add(){ openForm('Новая точка', [
    {name:'name',label:'Название точки',required:true},
    {name:'code',label:'Буквенный код (необязательно, если пусто — подберём сами)'},
    {name:'cityId',label:'Город',type:'select',options:cityOptions,required:true},
    {name:'type',label:'Тип',type:'select',options:[{value:'retail',label:'Розничная точка'},{value:'wholesale',label:'Оптовый отдел'}]},
  ], {cityId:db.cities[0]?.id}, (v)=>{
    mutate(()=>{
      const code = v.code ? v.code.toUpperCase() : assignPointCode(v.name);
      db.points.push({id:uid('p'), name:v.name, code, cityId:v.cityId, type:v.type, archived:false});
    });
  });},
  edit(id){ const p=db.points.find(x=>x.id===id); openForm('Изменить точку', [
    {name:'name',label:'Название точки',required:true},
    {name:'code',label:'Буквенный код'},
    {name:'cityId',label:'Город',type:'select',options:cityOptions,required:true},
    {name:'type',label:'Тип',type:'select',options:[{value:'retail',label:'Розничная точка'},{value:'wholesale',label:'Оптовый отдел'}]},
  ], p, (v)=>{ mutate(()=>{ v.code = v.code ? v.code.toUpperCase() : assignPointCode(v.name, p.id); Object.assign(p, v); }); });},
  delete(id){ const p=db.points.find(x=>x.id===id);
    mutate(()=> p.archived = !p.archived);
  }
};
