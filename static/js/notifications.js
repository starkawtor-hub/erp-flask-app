/* =========================================================
   УВЕДОМЛЕНИЯ + SSE
========================================================= */
let _sseConnection = null;

function connectSSE() {
  if (_sseConnection) return;
  try {
    _sseConnection = new EventSource('/api/events');
    _sseConnection.addEventListener('connected', (e) => {
      console.log('SSE connected:', JSON.parse(e.data));
    });
    _sseConnection.addEventListener('notification', (e) => {
      const data = JSON.parse(e.data);
      if (!db.notifications) db.notifications = [];
      db.notifications.unshift({
        id: data.id || uid('ntf'),
        date: data.date || new Date().toISOString(),
        fromName: data.fromName || '—',
        fromRole: data.fromRole || '',
        message: data.message,
        toRoles: data.toRoles || [],
        read: false,
      });
      db.notifications = db.notifications.slice(0, 300);
      updateNotifBadge();
      // Show browser notification if permitted
      if (Notification.permission === 'granted') {
        new Notification(data.fromName || 'Уведомление', { body: data.message });
      }
    });
    _sseConnection.addEventListener('data-changed', (e) => {
      // Auto-reload data when server signals changes
      const data = JSON.parse(e.data);
      if (data.collection && db[data.collection]) {
        // Could reload specific collection here
      }
    });
    _sseConnection.onerror = () => {
      console.log('SSE connection error, will retry...');
      _sseConnection.close();
      _sseConnection = null;
      setTimeout(connectSSE, 5000);
    };
  } catch (e) {
    console.log('SSE not supported or error:', e);
  }
}

function disconnectSSE() {
  if (_sseConnection) {
    _sseConnection.close();
    _sseConnection = null;
  }
}

// Request browser notification permission
function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function notify(toRoles, message) {
  if (!db.notifications) db.notifications = [];
  const notification = {
    id: uid('ntf'),
    date: new Date().toISOString(),
    fromName: currentUser?.displayName || currentUser?.username || '—',
    fromRole: currentUser?.role || '',
    message,
    toRoles,
    read: false,
  };
  db.notifications.unshift(notification);
  db.notifications = db.notifications.slice(0, 300);
  updateNotifBadge();
  
  // Broadcast via SSE to other clients
  if (_sseConnection && _sseConnection.readyState === EventSource.OPEN) {
    fetch('/api/events/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'notification',
        data: notification
      })
    }).catch(() => {});
  }
}

function notificationsForMe() {
  if (!db?.notifications) return [];
  return db.notifications.filter(n => currentUser?.isAdmin || n.toRoles.includes(currentUser?.role));
}

function updateNotifBadge() {
  const badge = document.getElementById('notif-badge');
  if (!badge) return;
  const count = notificationsForMe().filter(n => !n.read).length;
  badge.textContent = count > 9 ? '9+' : String(count);
  badge.style.display = count > 0 ? 'inline-block' : 'none';
}

function openNotificationsPanel() {
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = 'Уведомления';
  const mine = notificationsForMe();
  const body = document.getElementById('modal-body');
  body.innerHTML = `<div style="max-height:50vh;overflow-y:auto;">
    ${mine.map(n => `<div style="padding:8px 0;border-bottom:1px solid var(--border);${n.read ? 'opacity:.55;' : ''}">
      <div style="font-size:.78rem;color:var(--muted);">${n.date.replace('T', ' ').slice(0, 16)} · ${n.fromName}</div>
      <div style="font-size:.86rem;">${n.message}</div>
    </div>`).join('') || '<div class="empty">Уведомлений нет</div>'}
  </div>`;
  const actions = document.getElementById('modal-actions');
  actions.innerHTML = '';
  if (mine.some(n => !n.read)) {
    const markAll = document.createElement('button');
    markAll.className = 'btn';
    markAll.textContent = 'Отметить всё прочитанным';
    markAll.onclick = () => { mutate(() => { mine.forEach(n => n.read = true); }); closeModal(); };
    actions.appendChild(markAll);
  }
  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn primary';
  closeBtn.textContent = 'Закрыть';
  closeBtn.onclick = closeModal;
  actions.appendChild(closeBtn);
  overlay.classList.add('show');
}

/* =========================================================
   CSV ЭКСПОРТ
========================================================= */
function exportCSV(endpoint, filename) {
  const link = document.createElement('a');
  link.href = endpoint;
  link.download = filename || 'export.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function openExportPanel() {
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = 'Экспорт данных';
  const body = document.getElementById('modal-body');
  const today = new Date().toISOString().slice(0, 10);
  body.innerHTML = `<div style="display:flex;flex-direction:column;gap:10px;">
    <button class="btn" onclick="exportCSV('/api/export/retail-sales', 'retail_sales_${today}.csv')">📊 Продажи розницы (CSV)</button>
    <button class="btn" onclick="exportCSV('/api/export/employees', 'employees_${today}.csv')">👥 Сотрудники (CSV)</button>
    <button class="btn" onclick="exportCSV('/api/export/tasks', 'tasks_${today}.csv')">✓ Задачи (CSV)</button>
    <button class="btn" onclick="exportCSV('/api/export/wholesale', 'wholesale_${today}.csv')">⇄ Оптовые продажи (CSV)</button>
    <button class="btn" onclick="exportCSV('/api/export/clients', 'clients_${today}.csv')">☺ Клиенты (CSV)</button>
    <button class="btn" onclick="exportCSV('/api/export/payroll', 'payroll_${today}.csv')">💰 Зарплата (CSV)</button>
  </div>`;
  const actions = document.getElementById('modal-actions');
  actions.innerHTML = '';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn primary';
  closeBtn.textContent = 'Закрыть';
  closeBtn.onclick = closeModal;
  actions.appendChild(closeBtn);
  overlay.classList.add('show');
}

/* =========================================================
   ОБЩИЕ СЕЛЕКТЫ ДЛЯ ФОРМ
========================================================= */
const cityOptions = () => db.cities.map(c => ({ value: c.id, label: c.name }));
const pointOptions = (cityId) => db.points.filter(p => !cityId || p.cityId === cityId).map(p => ({ value: p.id, label: p.name + ' (' + cityName(p.cityId) + ')' }));
const pointOptionsWithEmpty = (cityId) => [{ value: '', label: '— не привязан —' }, ...pointOptions(cityId)];
const employeeOptions = (activeOnly = true) => db.employees.filter(e => !activeOnly || e.status === 'active').map(e => ({ value: e.id, label: e.name }));
const employeeOptionsWithEmpty = () => [{ value: '', label: '— не назначен —' }, ...employeeOptions()];
const clientOptions = () => db.clients.filter(c => !c.archived).map(c => ({ value: c.id, label: c.name }));
