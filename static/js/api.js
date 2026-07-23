/* =========================================================
   API / АВТОРИЗАЦИЯ / ХРАНИЛИЩЕ
========================================================= */
let db = null;
let storageAvailable = true;
let currentUser = null;
let usersCache = [];

async function api(url, options={}){ const r=await fetch(url,{cache:'no-store',...options}); const p=await r.json().catch(()=>({})); if(!r.ok) throw new Error(p.error||('HTTP '+r.status)); return p; }
async function checkAuth(){ const p=await api('/api/me'); if(!p.authenticated) return false; currentUser=p.user; return true; }
function allowedTab(id){ return currentUser && (currentUser.isAdmin || (currentUser.allowedTabs||[]).includes(id)); }
function hasPerm(p){ return !!currentUser && (currentUser.isAdmin || (currentUser.permissions||[]).includes(p)); }
function taskAssignees(t){ return t.assigneeIds|| (t.assigneeId?[t.assigneeId]:[]); }
function taskPoints(t){ return t.pointIds|| (t.pointId?[t.pointId]:[]); }
function ownTask(t){ return !!currentUser?.employeeId && taskAssignees(t).includes(currentUser.employeeId); }
function canManageTasks(){ return hasPerm('tasks.manage'); }
function canCreateTasks(){ return hasPerm('tasks.create') || canManageTasks(); }
function canEditSchedule(){ return hasPerm('schedule.manage'); }
function canChangeRates(){ return currentUser?.isAdmin || currentUser?.role==='director' || currentUser?.role==='citydir'; }

function schedAllowedCities(){
  if(!currentUser) return [];
  if(currentUser.isAdmin || currentUser.role==='director') return db.cities;
  const allowed = new Set(currentUser.cityIds || (currentUser.cityId ? [currentUser.cityId] : []));
  if(currentUser.pointIds?.length || currentUser.pointId){
    const pts = currentUser.pointIds || (currentUser.pointId ? [currentUser.pointId] : []);
    pts.forEach(pid=>{
      const p = db.points.find(x=>x.id===pid);
      if(p) allowed.add(p.cityId);
    });
  }
  return db.cities.filter(c=>allowed.has(c.id));
}

function schedAllowedEmployees(){
  const cities = new Set(schedAllowedCities().map(c=>c.id));
  const allowedPoints = new Set();
  if(currentUser.pointIds) currentUser.pointIds.forEach(pid=>allowedPoints.add(pid));
  if(currentUser.pointId) allowedPoints.add(currentUser.pointId);
  const scopePoints = (currentUser.role==='wholesale' || currentUser.role==='seller') && allowedPoints.size ? allowedPoints : null;
  return db.employees.filter(e=>{
    if(e.status!=='active') return false;
    const eCities = empCities(e);
    if(!eCities.some(cid=>cities.has(cid))) return false;
    if(scopePoints){
      const empPts = empPoints(e);
      if(!empPts.some(pid=>scopePoints.has(pid)) && empPts.length) return false;
    }
    return true;
  });
}

async function loadDB(){
  try{
    const response = await fetch('/api/data', {cache:'no-store'});
    if(!response.ok) throw new Error('HTTP '+response.status);
    const payload = await response.json();
    return payload && payload.data ? payload.data : null;
  }catch(e){
    storageAvailable=false;
    console.warn('Не удалось загрузить данные с сервера', e);
    return null;
  }
}
async function saveDB(){
  try{
    const response = await fetch('/api/data', {
      method:'PUT',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({data:db})
    });
    if(!response.ok) throw new Error('HTTP '+response.status);
    storageAvailable=true;
  }catch(e){
    storageAvailable=false;
    console.warn('Не удалось сохранить данные на сервере', e);
  }
}
function mutate(fn){ fn(); saveDB(); render(); }

async function refreshUsers(){ const p=await api('/api/users'); usersCache=p.users||[]; render(); }
