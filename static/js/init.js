/* =========================================================
   ИНИЦИАЛИЗАЦИЯ
========================================================= */
document.getElementById('notif-btn').addEventListener('click', openNotificationsPanel);
document.getElementById('export-btn').addEventListener('click', openExportPanel);
document.getElementById('logout-btn').addEventListener('click', async () => {
  disconnectSSE();
  await api('/api/logout', { method: 'POST' });
  location.reload();
});
document.getElementById('login-card').addEventListener('submit', async e => {
  e.preventDefault();
  const err = document.getElementById('login-error');
  err.textContent = '';
  try {
    const p = await api('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        login: document.getElementById('login-name').value,
        password: document.getElementById('login-password').value
      })
    });
    currentUser = p.user;
    await startApp();
  } catch (ex) {
    err.textContent = ex.message;
  }
});

// Mobile sidebar toggle
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('mobile-toggle');
  const sidebar = document.getElementById('sidebar');
  if (toggle) toggle.addEventListener('click', () => { sidebar.classList.toggle('open'); });
  document.getElementById('view')?.addEventListener('click', () => { sidebar.classList.remove('open'); });
  // Request notification permission
  requestNotificationPermission();
});

async function startApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  document.getElementById('role-select').closest('label').style.display = currentUser.isAdmin ? '' : 'none';
  currentRole = currentUser.role || 'seller';
  const loaded = await loadDB();
  db = loaded || seedData();
  (db.employees || []).forEach(migrateEmployee);
  (db.points || []).forEach(migratePoint);
  (db.retailSales || []).forEach(migrateRetailSale);
  if (!db.notifications) db.notifications = [];
  if (!db.shiftRates) db.shiftRates = {};
  if (!db.cashWithdrawals) db.cashWithdrawals = [];
  if (!db.cashReportStatus) db.cashReportStatus = {};
  if (!db.reminders) db.reminders = [];
  autoCloseFinishedWeeks();
  if (!loaded && currentUser.isAdmin) await saveDB();
  if (currentUser.isAdmin) try { const p = await api('/api/users'); usersCache = p.users || []; } catch (e) { }
  render();
  // Connect to SSE for real-time notifications
  connectSSE();
}

(async function init() { try { if (await checkAuth()) await startApp(); } catch (e) { } })();
