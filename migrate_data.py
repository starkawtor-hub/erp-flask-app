"""Migrate data from JSON files to SQLite database."""
import json
import sys
from pathlib import Path
from models import db, City, Point, Employee, User, Shift, Task, RetailSale, RetailPlan, WholesalePlan, Client, WholesalePayment, Receivable, Deal, AuditLog, CashReportStatus, CashWithdrawal, ShiftHistory, Reminder, Notification, ShiftRate, PayrollAdjustment, PayrollSnapshot, ShiftHandoff

DATA_DIR = Path(__file__).parent / 'data'
DATA_FILE = DATA_DIR / 'erp_data.json'
USERS_FILE = DATA_DIR / 'users.json'
AUDIT_FILE = DATA_DIR / 'audit.json'


def read_json(path, default=None):
    if not path.exists():
        return default or {}
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except Exception:
        return default or {}


def migrate(app):
    with app.app_context():
        db.create_all()
        
        # Check if data already migrated
        if City.query.first():
            print("Database already contains data. Skipping migration.")
            return
        
        print("Starting migration from JSON to SQLite...")
        
        data = read_json(DATA_FILE, {})
        users = read_json(USERS_FILE, [])
        audit_rows = read_json(AUDIT_FILE, [])
        
        # Migrate cities
        for c in data.get('cities', []):
            db.session.add(City(id=c['id'], name=c['name']))
        print(f"  Cities: {len(data.get('cities', []))}")
        
        # Migrate points
        for p in data.get('points', []):
            db.session.add(Point(
                id=p['id'], name=p['name'], code=p.get('code'),
                city_id=p.get('cityId'), type=p.get('type', 'retail'),
                archived=p.get('archived', False)
            ))
        print(f"  Points: {len(data.get('points', []))}")
        
        # Migrate employees
        for e in data.get('employees', []):
            db.session.add(Employee(
                id=e['id'], name=e['name'], surname=e.get('surname', ''),
                first_name=e.get('firstName', e.get('name', '')),
                patronymic=e.get('patronymic', ''),
                hire_date=e.get('hireDate'),
                city_id=e.get('cityId'), city_ids=e.get('cityIds', []),
                point_id=e.get('pointId'), point_ids=e.get('pointIds', []),
                role=e.get('role'), rate_type=e.get('rateType'),
                rate=e.get('rate', 0), phone=e.get('phone'),
                email=e.get('email'), emp_login=e.get('empLogin'),
                status=e.get('status', 'active'), archived_date=e.get('archivedDate')
            ))
        print(f"  Employees: {len(data.get('employees', []))}")
        
        # Migrate users (skip if already exists - created by _ensure_admin)
        existing_logins = {u.login for u in User.query.all()}
        user_count = 0
        for u in users:
            if u['login'] in existing_logins:
                continue
            db.session.add(User(
                id=u['id'], employee_id=u.get('employeeId'),
                display_name=u.get('displayName'), login=u['login'],
                password_hash=u['passwordHash'],
                is_admin=u.get('isAdmin', False),
                active=u.get('active', True), role=u.get('role'),
                allowed_tabs=u.get('allowedTabs', []),
                city_id=u.get('cityId'), city_ids=u.get('cityIds', []),
                point_id=u.get('pointId'), point_ids=u.get('pointIds', []),
                permissions=u.get('permissions', [])
            ))
            user_count += 1
        print(f"  Users: {user_count} (skipped {len(users) - user_count} existing)")
        
        # Migrate shifts
        for s in data.get('shifts', []):
            db.session.add(Shift(
                id=s['id'], employee_id=s.get('employeeId'),
                point_id=s.get('pointId'), date=s.get('date'),
                start=s.get('start'), end=s.get('end'),
                type=s.get('type'), status=s.get('status'),
                rate_override=s.get('rateOverride'),
                comment=s.get('comment', '')
            ))
        print(f"  Shifts: {len(data.get('shifts', []))}")
        
        # Migrate tasks
        for t in data.get('tasks', []):
            db.session.add(Task(
                id=t['id'], title=t['title'], comment=t.get('comment', ''),
                task_type=t.get('taskType', 'Задача'),
                priority=t.get('priority', 'Средний'),
                status=t.get('status', 'Новая'),
                due=t.get('due'), due_from=t.get('dueFrom'),
                city_id=t.get('cityId'), city_ids=t.get('cityIds', []),
                point_id=t.get('pointId'), point_ids=t.get('pointIds', []),
                assignee_id=t.get('assigneeId'),
                assignee_ids=t.get('assigneeIds', []),
                responsible_id=t.get('responsibleId'),
                observer_ids=t.get('observerIds', []),
                manager_id=t.get('managerId'),
                created_at=t.get('createdAt'),
                created_by=t.get('createdBy'),
                started_at=t.get('startedAt'),
                completed_at=t.get('completedAt'),
                accepted_at=t.get('acceptedAt'),
                review_at=t.get('reviewAt'),
                returned_at=t.get('returnedAt'),
                postponed_at=t.get('postponedAt'),
                attachments=t.get('attachments', [])
            ))
        print(f"  Tasks: {len(data.get('tasks', []))}")
        
        # Migrate retail sales
        for s in data.get('retailSales', []):
            db.session.add(RetailSale(
                id=s['id'], point_id=s.get('pointId'),
                date=s.get('date'), amount=s.get('amount', 0),
                cash=s.get('cash', 0), noncash=s.get('noncash', 0),
                receipt_count=s.get('receiptCount', 0),
                employee_id=s.get('employeeId'),
                comment=s.get('comment', '')
            ))
        print(f"  Retail Sales: {len(data.get('retailSales', []))}")
        
        # Migrate retail plans
        for p in data.get('retailPlans', []):
            db.session.add(RetailPlan(
                id=p['id'], point_id=p.get('pointId'),
                month=p.get('month'),
                plan1=p.get('plan1', 0), bonus1=p.get('bonus1', 0),
                plan2=p.get('plan2', 0), bonus2=p.get('bonus2', 0),
                plan3=p.get('plan3', 0), bonus3=p.get('bonus3', 0)
            ))
        print(f"  Retail Plans: {len(data.get('retailPlans', []))}")
        
        # Migrate wholesale plans
        for p in data.get('wholesalePlans', []):
            db.session.add(WholesalePlan(
                id=p['id'], city_id=p.get('cityId'),
                month=p.get('month'),
                plan1=p.get('plan1', 0), bonus1=p.get('bonus1', 0),
                plan2=p.get('plan2', 0), bonus2=p.get('bonus2', 0),
                plan3=p.get('plan3', 0), bonus3=p.get('bonus3', 0)
            ))
        print(f"  Wholesale Plans: {len(data.get('wholesalePlans', []))}")
        
        # Migrate clients
        for c in data.get('clients', []):
            db.session.add(Client(
                id=c['id'], name=c['name'],
                city_id=c.get('cityId'), manager_id=c.get('managerId'),
                contact_name=c.get('contactName'),
                phone=c.get('phone'), email=c.get('email'),
                inn=c.get('inn'), bank_details=c.get('bankDetails'),
                addresses=c.get('addresses', []),
                segment=c.get('segment'),
                assortment=c.get('assortment', c.get('assortiment', '')),
                comment=c.get('comment'),
                acquired_manager_id=c.get('acquiredManagerId'),
                acquired_date=c.get('acquiredDate'),
                activity_log=c.get('activityLog', []),
                archived=c.get('archived', False)
            ))
        print(f"  Clients: {len(data.get('clients', []))}")
        
        # Migrate wholesale payments
        for w in data.get('wholesalePayments', []):
            db.session.add(WholesalePayment(
                id=w['id'], client_id=w.get('clientId'),
                city_id=w.get('cityId'), date=w.get('date'),
                type=w.get('type'), amount=w.get('amount', 0),
                comment=w.get('comment', '')
            ))
        print(f"  Wholesale Payments: {len(data.get('wholesalePayments', []))}")
        
        # Migrate receivables
        for r in data.get('receivables', []):
            db.session.add(Receivable(
                id=r['id'], client_id=r.get('clientId'),
                amount=r.get('amount', 0), due_date=r.get('dueDate'),
                manager_id=r.get('managerId'),
                status=r.get('status', 'Новая'),
                comment=r.get('comment', '')
            ))
        print(f"  Receivables: {len(data.get('receivables', []))}")
        
        # Migrate deals
        for d in data.get('deals', []):
            db.session.add(Deal(
                id=d['id'], title=d['title'],
                client_id=d.get('clientId'),
                city_id=d.get('cityId'),
                manager_id=d.get('managerId'),
                amount=d.get('amount', 0),
                stage=d.get('stage', 'lead'),
                probability=d.get('probability', 0),
                created_at=d.get('createdAt'),
                due_date=d.get('dueDate'),
                comment=d.get('comment', '')
            ))
        print(f"  Deals: {len(data.get('deals', []))}")
        
        # Migrate audit logs
        for a in audit_rows:
            db.session.add(AuditLog(
                id=a['id'], timestamp=a.get('timestamp'),
                user_id=a.get('userId'),
                user_name=a.get('user', a.get('userName', '')),
                action=a.get('action'),
                entity=a.get('entity'),
                details=a.get('details', ''),
                ip=a.get('ip', '')
            ))
        print(f"  Audit Logs: {len(audit_rows)}")
        
        # Migrate cash report statuses
        for key, val in data.get('cashReportStatus', {}).items():
            db.session.add(CashReportStatus(
                id=key, status=val.get('status'),
                closed_at=val.get('closedAt'),
                closed_by=val.get('closedBy', '')
            ))
        print(f"  Cash Report Statuses: {len(data.get('cashReportStatus', {}))}")
        
        # Migrate cash withdrawals
        for w in data.get('cashWithdrawals', []):
            db.session.add(CashWithdrawal(
                id=w['id'], point_id=w.get('pointId'),
                week_start=w.get('weekStart'),
                employee_id=w.get('employeeId'),
                amount=w.get('amount', 0),
                comment=w.get('comment', ''),
                date=w.get('date')
            ))
        print(f"  Cash Withdrawals: {len(data.get('cashWithdrawals', []))}")
        
        # Migrate shift history
        for h in data.get('shiftHistory', []):
            db.session.add(ShiftHistory(
                id=h['id'], timestamp=h.get('timestamp'),
                user_id=h.get('userId'),
                user_name=h.get('userName', ''),
                user_role=h.get('userRole', ''),
                employee_id=h.get('employeeId'),
                employee_name=h.get('employeeName', ''),
                date=h.get('date'),
                old_value=h.get('oldValue'),
                new_value=h.get('newValue'),
                comment=h.get('comment', '')
            ))
        print(f"  Shift History: {len(data.get('shiftHistory', []))}")
        
        # Migrate reminders
        for r in data.get('reminders', []):
            db.session.add(Reminder(
                id=r['id'], date=r.get('date'),
                text=r.get('text', ''),
                employee_id=r.get('employeeId'),
                done=r.get('done', False),
                fired=r.get('fired', False),
                created_at=r.get('createdAt')
            ))
        print(f"  Reminders: {len(data.get('reminders', []))}")
        
        # Migrate notifications
        for n in data.get('notifications', []):
            db.session.add(Notification(
                id=n['id'], date=n.get('date'),
                from_name=n.get('fromName', ''),
                from_role=n.get('fromRole', ''),
                message=n.get('message', ''),
                to_roles=n.get('toRoles', []),
                read=n.get('read', False)
            ))
        print(f"  Notifications: {len(data.get('notifications', []))}")
        
        # Migrate shift rates
        for key, val in data.get('shiftRates', {}).items():
            db.session.add(ShiftRate(id=key, rate=val))
        print(f"  Shift Rates: {len(data.get('shiftRates', {}))}")
        
        # Migrate payroll adjustments
        for key, val in data.get('payrollAdjustments', {}).items():
            db.session.add(PayrollAdjustment(id=key, data=val))
        print(f"  Payroll Adjustments: {len(data.get('payrollAdjustments', {}))}")
        
        # Migrate payroll snapshots
        for key, val in data.get('payrollSnapshots', {}).items():
            db.session.add(PayrollSnapshot(
                month=key, frozen_at=val.get('frozenAt'),
                status=val.get('status', 'draft'),
                rows=val.get('rows', [])
            ))
        print(f"  Payroll Snapshots: {len(data.get('payrollSnapshots', {}))}")
        
        # Migrate shift handoffs
        for h in data.get('shiftHandoffs', []):
            db.session.add(ShiftHandoff(
                id=h['id'], point_id=h.get('pointId'),
                author_id=h.get('authorId'),
                date=h.get('date'), text=h.get('text', '')
            ))
        print(f"  Shift Handoffs: {len(data.get('shiftHandoffs', []))}")
        
        db.session.commit()
        print("Migration completed successfully!")
        
        # Backup original JSON files
        import shutil
        backup_dir = DATA_DIR / 'backup_json'
        backup_dir.mkdir(exist_ok=True)
        for f in [DATA_FILE, USERS_FILE, AUDIT_FILE]:
            if f.exists():
                shutil.copy2(f, backup_dir / f.name)
        print(f"Original JSON files backed up to {backup_dir}")


if __name__ == '__main__':
    from app import create_app
    app = create_app()
    migrate(app)
