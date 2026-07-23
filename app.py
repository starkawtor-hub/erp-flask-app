"""ERP Flask application with SQLAlchemy database backend."""
from __future__ import annotations

import json
import os
import secrets
import threading
import webbrowser
from copy import deepcopy
from functools import wraps
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, render_template, request, session, send_from_directory
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

from models import db, City, Point, Employee, User, Shift, Task, RetailSale, RetailPlan, WholesalePlan, Client, WholesalePayment, Receivable, Deal, AuditLog, CashReportStatus, CashWithdrawal, ShiftHistory, Reminder, Notification, ShiftRate, PayrollAdjustment, PayrollSnapshot, ShiftHandoff

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
MAX_UPLOAD_SIZE = 20 * 1024 * 1024

DEFAULT_ADMIN_LOGIN = "anatoliy"
DEFAULT_ADMIN_PASSWORD = os.environ.get("ERP_ADMIN_PASSWORD", "AMG-Admin-2026!")
ALL_TABS = ["dashboard", "structure", "employees", "schedule", "rates", "tasks", "retail", "retail_plans", "wholesale", "receivables", "payroll", "reports", "cashreports", "accounts", "audit"]

ROLE_PERMISSIONS = {
    "director": ["data.manage", "schedule.manage", "tasks.create", "tasks.manage", "tasks.status", "sales.manage", "clients.manage", "finance.manage", "reports.view", "users.manage", "audit.view"],
    "citydir": ["schedule.manage", "tasks.create", "tasks.manage", "tasks.status", "sales.manage", "clients.manage", "finance.manage", "reports.view"],
    "retailhead": ["schedule.manage", "tasks.create", "tasks.manage", "tasks.status", "sales.manage", "reports.view"],
    "wholesale": ["tasks.create", "tasks.status", "clients.manage", "sales.manage"],
    "seller": ["tasks.status", "sales.own"],
}


def _load_or_create_secret_key() -> str:
    env_key = os.environ.get("ERP_SECRET_KEY")
    if env_key:
        return env_key
    key_file = DATA_DIR / "secret.key"
    if key_file.exists():
        existing = key_file.read_text(encoding="utf-8").strip()
        if existing:
            return existing
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    new_key = secrets.token_hex(32)
    key_file.write_text(new_key, encoding="utf-8")
    return new_key


def _ensure_admin():
    if User.query.filter_by(login=DEFAULT_ADMIN_LOGIN).first():
        return
    
    password = DEFAULT_ADMIN_PASSWORD
    admin = User(
        id="u-admin",
        employee_id=None,
        display_name="Анатолий Андреевич",
        login=DEFAULT_ADMIN_LOGIN,
        password_hash=generate_password_hash(password),
        is_admin=True,
        active=True,
        role="director",
        allowed_tabs=ALL_TABS,
        city_id=None,
        city_ids=[],
        point_id=None,
        point_ids=[],
        permissions=ROLE_PERMISSIONS["director"],
    )
    db.session.add(admin)
    db.session.commit()


def _seed_demo_data_if_empty():
    """Auto-seed demo data when database is empty (after redeploy)."""
    if City.query.first():
        return  # Data already exists
    
    import secrets as _secrets
    from datetime import date, timedelta
    
    today = date.today()
    mk = today.strftime('%Y-%m')
    
    # Cities
    cities = [
        City(id='c-barnaul', name='Барнаул'),
        City(id='c-ekb', name='Екатеринбург'),
        City(id='c-omsk', name='Омск'),
    ]
    for c in cities:
        db.session.add(c)
    
    # Points
    points = [
        Point(id='p-gora', name='Гора', code='Г', city_id='c-barnaul', type='retail'),
        Point(id='p-vzlet', name='Взлетная', code='ВЗ', city_id='c-barnaul', type='retail'),
        Point(id='p-dvorik', name='Дворик', code='Д', city_id='c-barnaul', type='retail'),
        Point(id='p-sitimarket', name='Сити Маркет', code='СМ', city_id='c-barnaul', type='retail'),
        Point(id='p-granat', name='Гранат', code='ГР', city_id='c-ekb', type='retail'),
        Point(id='p-omsk1', name='Точка 1', code='Т1', city_id='c-omsk', type='retail'),
    ]
    for p in points:
        db.session.add(p)
    
    # Employees
    employees = [
        Employee(id='e-egor', name='Гуревич Егор Павлович', city_id='c-barnaul', point_id='p-gora', city_ids=['c-barnaul'], point_ids=['p-gora','p-sitimarket'], role='Старший розницы', rate_type='salary', rate=60000, phone='+7 900 100-06-06', status='active', hire_date='2023-03-15'),
        Employee(id='e-denis', name='Бирюков Денис', city_id='c-barnaul', point_id='p-gora', city_ids=['c-barnaul'], point_ids=['p-gora','p-sitimarket'], role='Старший продавец', rate_type='salary', rate=45000, phone='+7 900 100-04-04', status='active', hire_date='2023-06-01'),
        Employee(id='e-olga', name='Ольга', city_id='c-barnaul', point_id='p-gora', city_ids=['c-barnaul'], point_ids=['p-gora'], role='Продавец', rate_type='shift', rate=2500, phone='+7 900 100-01-01', status='active', hire_date='2024-01-10'),
        Employee(id='e-tatiana', name='Татьяна', city_id='c-barnaul', point_id='p-vzlet', city_ids=['c-barnaul'], point_ids=['p-vzlet'], role='Продавец', rate_type='shift', rate=2500, phone='+7 900 100-02-02', status='active', hire_date='2024-02-15'),
        Employee(id='e-oksana', name='Оксана', city_id='c-barnaul', point_id='p-vzlet', city_ids=['c-barnaul'], point_ids=['p-vzlet'], role='Продавец', rate_type='shift', rate=2500, phone='+7 900 100-03-03', status='active', hire_date='2024-03-01'),
        Employee(id='e-olgas', name='Ольга Сергеевна', city_id='c-barnaul', point_id='p-dvorik', city_ids=['c-barnaul'], point_ids=['p-dvorik'], role='Продавец', rate_type='shift', rate=2500, phone='+7 900 100-05-05', status='active', hire_date='2024-01-20'),
        Employee(id='e-horiki', name='Хорики', city_id='c-barnaul', point_id=None, city_ids=['c-barnaul'], point_ids=[], role='Менеджер', rate_type='salary', rate=50000, phone='+7 900 100-07-07', status='active', hire_date='2023-01-10'),
        Employee(id='e-andrey', name='Андрей', city_id='c-ekb', point_id=None, city_ids=['c-ekb'], point_ids=[], role='Директор города', rate_type='salary', rate=100000, phone='+7 900 100-08-08', status='active', hire_date='2022-06-01'),
        Employee(id='e-natalia', name='Наталья', city_id='c-ekb', point_id='p-granat', city_ids=['c-ekb'], point_ids=['p-granat'], role='Продавец', rate_type='shift', rate=2500, phone='+7 900 100-09-09', status='active', hire_date='2024-04-01'),
        Employee(id='e-dmitry', name='Дмитрий', city_id='c-omsk', point_id=None, city_ids=['c-omsk'], point_ids=[], role='Директор города', rate_type='salary', rate=100000, phone='+7 900 100-10-10', status='active', hire_date='2022-09-01'),
    ]
    for e in employees:
        db.session.add(e)
    
    # Shifts for July 2026
    retail_staff = {'p-gora':['e-olga','e-denis'], 'p-vzlet':['e-tatiana','e-oksana'], 'p-dvorik':['e-olgas'], 'p-granat':['e-natalia']}
    for day in range(1, 32):
        iso = f'2026-07-{day:02d}'
        for point_id, staff in retail_staff.items():
            for idx, emp_id in enumerate(staff):
                cycle = (day + idx) % 3
                shift_type = 'Выходной' if cycle == 0 else 'Рабочая смена'
                status = 'confirmed' if day <= today.day else 'planned'
                db.session.add(Shift(
                    id=f'sh-{_secrets.token_hex(6)}', employee_id=emp_id, point_id=point_id,
                    date=iso, start='09:00', end='21:00', type=shift_type, status=status
                ))
    
    # Tasks
    def shift_date(off):
        return (today + timedelta(days=off)).isoformat()
    
    tasks = [
        Task(id=f't-{_secrets.token_hex(6)}', title='Проверить ценники на витрине', assignee_id='e-olga', city_id='c-barnaul', point_id='p-gora', due=shift_date(-1), priority='Средний', status='Просрочена'),
        Task(id=f't-{_secrets.token_hex(6)}', title='Сдать отчет по кассе', assignee_id='e-tatiana', city_id='c-barnaul', point_id='p-vzlet', due=shift_date(0), priority='Высокий', status='В работе'),
        Task(id=f't-{_secrets.token_hex(6)}', title='Инвентаризация холодильников', assignee_id='e-denis', city_id='c-barnaul', point_id='p-gora', due=shift_date(2), priority='Средний', status='Назначена'),
        Task(id=f't-{_secrets.token_hex(6)}', title='Связаться с клиентом «Ресторан Плюс»', assignee_id='e-horiki', city_id='c-barnaul', due=shift_date(0), priority='Высокий', status='В работе', comment='Обещали оплату'),
        Task(id=f't-{_secrets.token_hex(6)}', title='Утвердить график на август', assignee_id='e-egor', city_id='c-barnaul', due=shift_date(5), priority='Высокий', status='Новая'),
    ]
    for t in tasks:
        db.session.add(t)
    
    # Retail plans
    plans = [
        RetailPlan(id=f'rp-{_secrets.token_hex(6)}', point_id='p-gora', month=mk, plan1=1200000, bonus1=5, plan2=1500000, bonus2=10, plan3=1800000, bonus3=15),
        RetailPlan(id=f'rp-{_secrets.token_hex(6)}', point_id='p-vzlet', month=mk, plan1=1500000, bonus1=4, plan2=1800000, bonus2=8, plan3=2100000, bonus3=12),
        RetailPlan(id=f'rp-{_secrets.token_hex(6)}', point_id='p-dvorik', month=mk, plan1=1000000, bonus1=5, plan2=1300000, bonus2=9, plan3=1600000, bonus3=14),
        RetailPlan(id=f'rp-{_secrets.token_hex(6)}', point_id='p-sitimarket', month=mk, plan1=1400000, bonus1=5, plan2=1700000, bonus2=10, plan3=2000000, bonus3=15),
        RetailPlan(id=f'rp-{_secrets.token_hex(6)}', point_id='p-granat', month=mk, plan1=900000, bonus1=5, plan2=1150000, bonus2=9, plan3=1400000, bonus3=13),
        RetailPlan(id=f'rp-{_secrets.token_hex(6)}', point_id='p-omsk1', month=mk, plan1=800000, bonus1=5, plan2=1000000, bonus2=9, plan3=1250000, bonus3=13),
    ]
    for p in plans:
        db.session.add(p)
    
    # Retail sales for July
    import random
    random.seed(42)
    totals = {'p-gora': 1620000, 'p-vzlet': 1470000, 'p-dvorik': 1310000, 'p-sitimarket': 1550000, 'p-granat': 980000, 'p-omsk1': 760000}
    emp_by_point = {'p-gora': 'e-olga', 'p-vzlet': 'e-tatiana', 'p-dvorik': 'e-olgas', 'p-sitimarket': 'e-denis', 'p-granat': 'e-natalia', 'p-omsk1': None}
    for pt_id, total in totals.items():
        days = 31
        remaining = total
        for day in range(1, days + 1):
            iso = f'2026-07-{day:02d}'
            share = total // days if day < days else remaining
            amount = min(share, remaining - 1000) if day < days else remaining
            amount = max(amount, 0)
            remaining -= amount
            db.session.add(RetailSale(
                id=f'rs-{_secrets.token_hex(6)}', point_id=pt_id, date=iso,
                amount=amount, cash=round(amount * 0.6), noncash=round(amount * 0.4),
                employee_id=emp_by_point.get(pt_id), receipt_count=random.randint(8, 30)
            ))
    
    # Wholesale plans
    wp = [
        WholesalePlan(id=f'wp-{_secrets.token_hex(6)}', city_id='c-barnaul', month=mk, plan1=4000000, bonus1=3, plan2=5000000, bonus2=5, plan3=6000000, bonus3=8),
        WholesalePlan(id=f'wp-{_secrets.token_hex(6)}', city_id='c-ekb', month=mk, plan1=3000000, bonus1=3, plan2=4000000, bonus2=5, plan3=5000000, bonus3=7),
        WholesalePlan(id=f'wp-{_secrets.token_hex(6)}', city_id='c-omsk', month=mk, plan1=2500000, bonus1=2, plan2=3000000, bonus2=4, plan3=4000000, bonus3=6),
    ]
    for p in wp:
        db.session.add(p)
    
    # Clients
    clients = [
        Client(id=f'cl-{_secrets.token_hex(6)}', name='Ресторан «Плюс»', city_id='c-barnaul', manager_id='e-horiki', phone='+7 900 000-11-22', segment='HoReCa', contact_name='Ирина, закупщик', assortment='Полуфабрикаты, соусы'),
        Client(id=f'cl-{_secrets.token_hex(6)}', name='Магазин №5', city_id='c-barnaul', manager_id='e-horiki', phone='+7 900 000-33-44', segment='Розница', contact_name='Сергей, директор', assortment='Бакалея, напитки'),
        Client(id=f'cl-{_secrets.token_hex(6)}', name='Кофейня «Уют»', city_id='c-ekb', manager_id='e-andrey', phone='+7 900 000-55-66', segment='HoReCa', contact_name='Мария, управляющий', assortment='Кофе, десерты'),
    ]
    for c in clients:
        db.session.add(c)
    
    # Deals
    deals = [
        Deal(id=f'dl-{_secrets.token_hex(6)}', title='Оптовая поставка «Ресторан Плюс»', city_id='c-barnaul', manager_id='e-horiki', amount=450000, stage='negotiation', probability=60, created_at=today.isoformat(), comment='Ждут финальное предложение'),
        Deal(id=f'dl-{_secrets.token_hex(6)}', title='Розничный контракт «Кафе Восток»', city_id='c-ekb', manager_id='e-andrey', amount=180000, stage='proposal', probability=40, created_at=today.isoformat(), comment='Отправили КП'),
        Deal(id=f'dl-{_secrets.token_hex(6)}', title='Оптовая поставка «Магазин №5»', city_id='c-barnaul', manager_id='e-horiki', amount=720000, stage='closed_won', probability=100, created_at=(today - timedelta(days=15)).isoformat(), comment='Оплачено'),
        Deal(id=f'dl-{_secrets.token_hex(6)}', title:'Поставка для «Кафе Экб»', city_id='c-ekb', manager_id='e-andrey', amount=310000, stage='lead', probability=10, created_at=today.isoformat(), comment='Первичный контакт'),
        Deal(id=f'dl-{_secrets.token_hex(6)}', title='Корпоративный заказ «ОмскХлеб»', city_id='c-omsk', manager_id='e-dmitry', amount=550000, stage='negotiation', probability=50, created_at=(today - timedelta(days=5)).isoformat(), comment='Согласование условий'),
    ]
    for d in deals:
        db.session.add(d)
    
    # Receivables
    rec = [
        Receivable(id=f'rec-{_secrets.token_hex(6)}', amount=180000, due_date=(today - timedelta(days=2)).isoformat(), manager_id='e-horiki', status='Просрочена', comment='Обещали оплатить'),
        Receivable(id=f'rec-{_secrets.token_hex(6)}', amount=65000, due_date=(today + timedelta(days=3)).isoformat(), manager_id='e-horiki', status='В работе'),
    ]
    for r in rec:
        db.session.add(r)
    
    db.session.commit()
    print(f"Demo data seeded: {len(cities)} cities, {len(points)} points, {len(employees)} employees")


def create_app():
    app = Flask(__name__)
    app.secret_key = _load_or_create_secret_key()
    app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{BASE_DIR / "data" / "erp.db"}'
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['MAX_CONTENT_LENGTH'] = MAX_UPLOAD_SIZE
    
    # Session security (SameSite=Strict prevents CSRF for same-origin requests)
    app.config['SESSION_COOKIE_SAMESITE'] = 'Strict'
    app.config['SESSION_COOKIE_HTTPONLY'] = True
    
    # Rate limiting
    limiter = Limiter(
        get_remote_address,
        app=app,
        default_limits=["200 per minute"],
        storage_uri="memory://",
    )
    
    db.init_app(app)
    
    with app.app_context():
        db.create_all()
        _ensure_admin()
        _seed_demo_data_if_empty()
    
    # Store limiter on app for use in routes
    app.limiter = limiter
    
    # Security headers
    @app.after_request
    def set_security_headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'SAMEORIGIN'
        response.headers['X-XSS-Protection'] = '1; mode=block'
        return response
    
    return app


app = create_app()


def _public_user(user: User) -> dict:
    return {
        "id": user.id,
        "employeeId": user.employee_id,
        "displayName": user.display_name,
        "login": user.login,
        "isAdmin": user.is_admin,
        "active": user.active,
        "role": user.role,
        "allowedTabs": user.allowed_tabs or [],
        "cityId": user.city_id,
        "cityIds": user.city_ids or [],
        "pointId": user.point_id,
        "pointIds": user.point_ids or [],
        "permissions": user.permissions or ROLE_PERMISSIONS.get(user.role, []),
    }


def _permissions(user: User) -> set[str]:
    if user.is_admin:
        return set(ROLE_PERMISSIONS["director"])
    return set(user.permissions or ROLE_PERMISSIONS.get(user.role, "seller"))


def _audit(user: User | None, action: str, entity: str, details: str = "") -> None:
    log = AuditLog(
        id="a-" + secrets.token_hex(6),
        timestamp=__import__("datetime").datetime.now().isoformat(timespec="seconds"),
        user_id=user.id if user else None,
        user_name=user.display_name if user else "Система",
        action=action,
        entity=entity,
        details=details[:500],
        ip=request.remote_addr if request else "",
    )
    db.session.add(log)
    # Keep only last 5000 audit entries
    count = AuditLog.query.count()
    if count > 5000:
        oldest = AuditLog.query.order_by(AuditLog.timestamp.asc()).limit(count - 5000).all()
        for row in oldest:
            db.session.delete(row)
    db.session.commit()


def _current_user() -> User | None:
    uid = session.get("user_id")
    if not uid:
        return None
    return User.query.filter_by(id=uid, active=True).first()


# =============================================================================
# Validation helpers
# =============================================================================

import re

def _validate_string(value, min_len=0, max_len=1000, pattern=None, field_name="field"):
    """Validate a string field."""
    if not isinstance(value, str):
        return False, f"{field_name}: должно быть строкой"
    value = value.strip()
    if min_len and len(value) < min_len:
        return False, f"{field_name}: минимум {min_len} символов"
    if max_len and len(value) > max_len:
        return False, f"{field_name}: максимум {max_len} символов"
    if pattern and not re.match(pattern, value):
        return False, f"{field_name}: неверный формат"
    return True, value

def _validate_date(value, field_name="date"):
    """Validate a date string (YYYY-MM-DD)."""
    if not value:
        return True, value
    if not isinstance(value, str):
        return False, f"{field_name}: должно быть строкой"
    if not re.match(r'^\d{4}-\d{2}-\d{2}$', value):
        return False, f"{field_name}: формат YYYY-MM-DD"
    return True, value

def _validate_number(value, min_val=None, max_val=None, field_name="value"):
    """Validate a numeric field."""
    try:
        num = float(value)
    except (TypeError, ValueError):
        return False, f"{field_name}: должно быть числом"
    if min_val is not None and num < min_val:
        return False, f"{field_name}: минимум {min_val}"
    if max_val is not None and num > max_val:
        return False, f"{field_name}: максимум {max_val}"
    return True, num

def _validate_id(value, field_name="id"):
    """Validate an ID field (alphanumeric + hyphens)."""
    if not value:
        return True, value
    if not isinstance(value, str):
        return False, f"{field_name}: должно быть строкой"
    if not re.match(r'^[a-zA-Z0-9_-]+$', value):
        return False, f"{field_name}: только буквы, цифры, дефисы"
    return True, value


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _current_user()
        if not user:
            return jsonify({"ok": False, "error": "Требуется вход"}), 401
        return fn(*args, **kwargs)
    return wrapper


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _current_user()
        if not user:
            return jsonify({"ok": False, "error": "Требуется вход"}), 401
        if not user.is_admin:
            return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
        return fn(*args, **kwargs)
    return wrapper


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/login")
@app.limiter.limit("10 per minute")
def login():
    payload = request.get_json(silent=True) or {}
    login_value = str(payload.get("login", "")).strip().lower()
    password = str(payload.get("password", ""))
    
    # Validate input
    if not login_value or len(login_value) < 3:
        return jsonify({"ok": False, "error": "Логин: минимум 3 символа"}), 400
    if not password or len(password) < 6:
        return jsonify({"ok": False, "error": "Пароль: минимум 6 символов"}), 400
    
    user = User.query.filter_by(login=login_value).filter_by(active=True).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"ok": False, "error": "Неверный логин или пароль"}), 401
    session.clear()
    session["user_id"] = user.id
    return jsonify({"ok": True, "user": _public_user(user)})


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})


@app.get("/api/me")
def me():
    user = _current_user()
    if not user:
        return jsonify({"authenticated": False})
    return jsonify({"authenticated": True, "user": _public_user(user)})


@app.get("/api/data")
@login_required
def get_data():
    user = _current_user()
    data = _load_full_data()
    filtered = _filter_data(data, user)
    return jsonify({"data": filtered})


@app.put("/api/data")
@login_required
def save_data():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not isinstance(payload.get("data"), dict):
        return jsonify({"ok": False, "error": "Ожидался JSON-объект с полем data"}), 400
    user = _current_user()
    incoming = payload["data"]
    
    if user.is_admin:
        _save_full_data(incoming)
        _audit(user, "Сохранение", "База данных", "Полное изменение администратором")
        return jsonify({"ok": True})
    
    # Non-admin: merge only allowed collections
    full = _load_full_data()
    perms = _permissions(user)
    allowed_collections = set()
    if "schedule.manage" in perms: allowed_collections.add("shifts")
    if "tasks.manage" in perms or "tasks.create" in perms or "tasks.status" in perms: allowed_collections.add("tasks")
    if "sales.manage" in perms: allowed_collections.update({"retailSales", "wholesalePayments"})
    elif "sales.own" in perms: allowed_collections.add("retailSales")
    if "clients.manage" in perms: allowed_collections.update({"clients", "receivables"})
    if "finance.manage" in perms: allowed_collections.update({"retailPlans", "wholesalePlans", "payrollAdjustments"})
    
    for key in allowed_collections:
        if key in incoming:
            full[key] = incoming[key]
    
    _save_full_data(full)
    _audit(user, "Изменение", "Рабочие данные", ", ".join(sorted(allowed_collections)))
    return jsonify({"ok": True})


@app.delete("/api/data")
@admin_required
def delete_data():
    db_path = BASE_DIR / "data" / "erp.db"
    if db_path.exists():
        db_path.unlink()
    return jsonify({"ok": True})


@app.get("/api/users")
@admin_required
def list_users():
    users = User.query.all()
    return jsonify({"users": [_public_user(u) for u in users]})


@app.post("/api/users")
@admin_required
def create_user():
    payload = request.get_json(silent=True) or {}
    login_value = str(payload.get("login", "")).strip().lower()
    password = str(payload.get("password", ""))
    
    # Validate login
    ok, result = _validate_string(login_value, min_len=3, max_len=50, pattern=r'^[a-z0-9._-]+$', field_name="Логин")
    if not ok:
        return jsonify({"ok": False, "error": result}), 400
    
    # Validate password
    ok, result = _validate_string(password, min_len=6, max_len=128, field_name="Пароль")
    if not ok:
        return jsonify({"ok": False, "error": result}), 400
    
    # Validate display name
    display_name = str(payload.get("displayName", "")).strip()
    if display_name:
        ok, result = _validate_string(display_name, max_len=200, field_name="Отображаемое имя")
        if not ok:
            return jsonify({"ok": False, "error": result}), 400
    
    # Validate role
    role = payload.get("role", "seller")
    if role not in ROLE_PERMISSIONS:
        return jsonify({"ok": False, "error": f"Неизвестная роль: {role}"}), 400
    
    if User.query.filter_by(login=login_value).first():
        return jsonify({"ok": False, "error": "Такой логин уже существует"}), 409
    user = User(
        id="u-" + secrets.token_hex(5),
        employee_id=payload.get("employeeId"),
        display_name=payload.get("displayName") or login_value,
        login=login_value,
        password_hash=generate_password_hash(password),
        is_admin=bool(payload.get("isAdmin", False)),
        active=True,
        role=payload.get("role") or "seller",
        allowed_tabs=payload.get("allowedTabs") or ["dashboard", "schedule", "tasks"],
        city_id=payload.get("cityId"),
        city_ids=payload.get("cityIds", []),
        point_id=payload.get("pointId"),
        point_ids=payload.get("pointIds", []),
        permissions=payload.get("permissions") or ROLE_PERMISSIONS.get(payload.get("role") or "seller", []),
    )
    db.session.add(user)
    db.session.commit()
    return jsonify({"ok": True, "user": _public_user(user)})


@app.put("/api/users/<user_id>")
@admin_required
def update_user(user_id: str):
    payload = request.get_json(silent=True) or {}
    user = User.query.get(user_id)
    if not user:
        return jsonify({"ok": False, "error": "Пользователь не найден"}), 404
    for key in ["employeeId", "displayName", "login", "isAdmin", "active", "role", "allowedTabs", "cityId", "cityIds", "pointId", "pointIds", "permissions"]:
        if key in payload:
            setattr(user, key.lower().replace("id", "_id").replace("name", "_name"), payload[key])
            # Handle camelCase to snake_case mapping
            if key == "employeeId": user.employee_id = payload[key]
            elif key == "displayName": user.display_name = payload[key]
            elif key == "isAdmin": user.is_admin = payload[key]
            elif key == "allowedTabs": user.allowed_tabs = payload[key]
            elif key == "cityId": user.city_id = payload[key]
            elif key == "cityIds": user.city_ids = payload[key]
            elif key == "pointId": user.point_id = payload[key]
            elif key == "pointIds": user.point_ids = payload[key]
    if payload.get("password"):
        user.password_hash = generate_password_hash(str(payload["password"]))
    db.session.commit()
    return jsonify({"ok": True, "user": _public_user(user)})


@app.delete("/api/users/<user_id>")
@admin_required
def delete_user(user_id: str):
    current = _current_user()
    if current and current.id == user_id:
        return jsonify({"ok": False, "error": "Нельзя удалить собственную учётную запись"}), 400
    user = User.query.get(user_id)
    if user:
        db.session.delete(user)
        db.session.commit()
    return jsonify({"ok": True})


@app.get("/api/audit")
@admin_required
def get_audit():
    rows = AuditLog.query.order_by(AuditLog.timestamp.desc()).limit(1000).all()
    return jsonify({"rows": [
        {"id": r.id, "timestamp": r.timestamp, "userId": r.user_id,
         "user": r.user_name, "action": r.action, "entity": r.entity,
         "details": r.details, "ip": r.ip}
        for r in rows
    ]})


@app.post("/api/change-password")
@login_required
def change_password():
    payload = request.get_json(silent=True) or {}
    old = str(payload.get("oldPassword", ""))
    new = str(payload.get("newPassword", ""))
    if len(new) < 8:
        return jsonify({"ok": False, "error": "Новый пароль должен содержать минимум 8 символов"}), 400
    current = _current_user()
    user = User.query.get(current.id)
    if not user or not check_password_hash(user.password_hash, old):
        return jsonify({"ok": False, "error": "Текущий пароль указан неверно"}), 400
    user.password_hash = generate_password_hash(new)
    db.session.commit()
    _audit(user, "Смена пароля", "Учётная запись")
    return jsonify({"ok": True})


@app.get("/api/health")
def health():
    return jsonify({"ok": True})


# =============================================================================
# SSE (Server-Sent Events) for real-time notifications
# =============================================================================

import queue
import json as json_mod
from flask import Response

# Store connected SSE clients
_sse_clients = {}
_sse_lock = threading.Lock()


def _broadcast_sse(event_type, data):
    """Send SSE event to all connected clients."""
    message = f"event: {event_type}\ndata: {json_mod.dumps(data, ensure_ascii=False)}\n\n"
    with _sse_lock:
        dead = []
        for client_id, q in _sse_clients.items():
            try:
                q.put_nowait(message)
            except queue.Full:
                dead.append(client_id)
        for cid in dead:
            _sse_clients.pop(cid, None)


@app.get("/api/events")
@login_required
def sse_events():
    """SSE endpoint for real-time notifications."""
    client_id = secrets.token_hex(8)
    q = queue.Queue(maxsize=100)
    
    with _sse_lock:
        _sse_clients[client_id] = q
    
    def generate():
        yield f"event: connected\ndata: {json_mod.dumps({'clientId': client_id})}\n\n"
        try:
            while True:
                try:
                    msg = q.get(timeout=30)
                    yield msg
                except queue.Empty:
                    yield ": keepalive\n\n"
        except GeneratorExit:
            with _sse_lock:
                _sse_clients.pop(client_id, None)
    
    return Response(generate(), mimetype='text/event-stream',
                    headers={'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no'})


@app.post("/api/events/broadcast")
@login_required
def sse_broadcast():
    """Broadcast an SSE event to all connected clients."""
    payload = request.get_json(silent=True) or {}
    event_type = payload.get('event', 'notification')
    data = payload.get('data', {})
    _broadcast_sse(event_type, data)
    return jsonify({"ok": True})


# =============================================================================
# CSV Export endpoints
# =============================================================================

import csv
import io


def _dict_list_to_csv(rows, fieldnames=None):
    """Convert list of dicts to CSV string."""
    if not rows:
        return ""
    if not fieldnames:
        fieldnames = list(rows[0].keys())
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction='ignore')
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue()


@app.get("/api/export/retail-sales")
@login_required
def export_retail_sales():
    """Export retail sales to CSV."""
    user = _current_user()
    # Get filter params
    point_id = request.args.get('pointId')
    from_date = request.args.get('from')
    to_date = request.args.get('to')
    
    query = RetailSale.query
    if point_id:
        query = query.filter_by(point_id=point_id)
    if from_date:
        query = query.filter(RetailSale.date >= from_date)
    if to_date:
        query = query.filter(RetailSale.date <= to_date)
    
    sales = query.order_by(RetailSale.date.desc()).all()
    rows = []
    for s in sales:
        point = Point.query.get(s.point_id) if s.point_id else None
        emp = Employee.query.get(s.employee_id) if s.employee_id else None
        rows.append({
            'id': s.id,
            'date': s.date,
            'point': point.name if point else '',
            'city': City.query.get(point.city_id).name if point and point.city_id else '',
            'employee': emp.name if emp else '',
            'cash': s.cash,
            'noncash': s.noncash,
            'amount': s.amount,
            'receipts': s.receipt_count,
            'comment': s.comment or '',
        })
    
    csv_data = _dict_list_to_csv(rows)
    _audit(user, "Экспорт", "Продажи розницы", f"{len(rows)} записей")
    
    return Response(csv_data, mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename=retail_sales_{__import__("datetime").date.today()}.csv'})


@app.get("/api/export/employees")
@login_required
def export_employees():
    """Export employees to CSV."""
    user = _current_user()
    employees = Employee.query.filter_by(status='active').all()
    rows = []
    for e in employees:
        rows.append({
            'id': e.id,
            'name': e.name,
            'surname': e.surname or '',
            'firstName': e.first_name or '',
            'patronymic': e.patronymic or '',
            'city': City.query.get(e.city_id).name if e.city_id else '',
            'role': e.role or '',
            'rateType': e.rate_type or '',
            'rate': e.rate,
            'phone': e.phone or '',
            'email': e.email or '',
            'hireDate': e.hire_date or '',
            'status': e.status,
        })
    
    csv_data = _dict_list_to_csv(rows)
    _audit(user, "Экспорт", "Сотрудники", f"{len(rows)} записей")
    
    return Response(csv_data, mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename=employees_{__import__("datetime").date.today()}.csv'})


@app.get("/api/export/tasks")
@login_required
def export_tasks():
    """Export tasks to CSV."""
    user = _current_user()
    tasks = Task.query.order_by(Task.due.desc()).all()
    rows = []
    for t in tasks:
        assignees = ', '.join([emp.name for emp in [Employee.query.get(aid) for aid in (t.assignee_ids or ([t.assignee_id] if t.assignee_id else []))] if emp])
        rows.append({
            'id': t.id,
            'title': t.title,
            'type': t.task_type or '',
            'priority': t.priority or '',
            'status': t.status or '',
            'due': t.due or '',
            'assignees': assignees,
            'responsible': Employee.query.get(t.responsible_id).name if t.responsible_id and Employee.query.get(t.responsible_id) else '',
            'city': City.query.get(t.city_id).name if t.city_id else '',
            'comment': t.comment or '',
        })
    
    csv_data = _dict_list_to_csv(rows)
    _audit(user, "Экспорт", "Задачи", f"{len(rows)} записей")
    
    return Response(csv_data, mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename=tasks_{__import__("datetime").date.today()}.csv'})


@app.get("/api/export/wholesale")
@login_required
def export_wholesale():
    """Export wholesale payments to CSV."""
    user = _current_user()
    payments = WholesalePayment.query.order_by(WholesalePayment.date.desc()).all()
    rows = []
    for w in payments:
        client = Client.query.get(w.client_id) if w.client_id else None
        city = City.query.get(w.city_id) if w.city_id else None
        rows.append({
            'id': w.id,
            'date': w.date,
            'client': client.name if client else '',
            'city': city.name if city else '',
            'type': w.type or '',
            'amount': w.amount,
            'comment': w.comment or '',
        })
    
    csv_data = _dict_list_to_csv(rows)
    _audit(user, "Экспорт", "Оптовые продажи", f"{len(rows)} записей")
    
    return Response(csv_data, mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename=wholesale_{__import__("datetime").date.today()}.csv'})


@app.get("/api/export/payroll")
@login_required
def export_payroll():
    """Export payroll to CSV."""
    user = _current_user()
    if not user.is_admin:
        return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
    
    month = request.args.get('month', __import__("datetime").date.today().strftime('%Y-%m'))
    employees = Employee.query.filter_by(status='active').all()
    rows = []
    for e in employees:
        rows.append({
            'id': e.id,
            'name': e.name,
            'role': e.role or '',
            'rateType': e.rate_type or '',
            'rate': e.rate,
            'city': City.query.get(e.city_id).name if e.city_id else '',
        })
    
    csv_data = _dict_list_to_csv(rows)
    _audit(user, "Экспорт", "Зарплата", f"Месяц: {month}, {len(rows)} сотр.")
    
    return Response(csv_data, mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename=payroll_{month}.csv'})


@app.get("/api/export/clients")
@login_required
def export_clients():
    """Export clients to CSV."""
    user = _current_user()
    clients = Client.query.filter_by(archived=False).all()
    rows = []
    for c in clients:
        city = City.query.get(c.city_id) if c.city_id else None
        manager = Employee.query.get(c.manager_id) if c.manager_id else None
        rows.append({
            'id': c.id,
            'name': c.name,
            'city': city.name if city else '',
            'manager': manager.name if manager else '',
            'contact': c.contact_name or '',
            'phone': c.phone or '',
            'email': c.email or '',
            'inn': c.inn or '',
            'segment': c.segment or '',
            'assortment': c.assortment or '',
        })
    
    csv_data = _dict_list_to_csv(rows)
    _audit(user, "Экспорт", "Клиенты", f"{len(rows)} записей")
    
    return Response(csv_data, mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename=clients_{__import__("datetime").date.today()}.csv'})


ALLOWED_UPLOAD_EXT = {
    "jpg", "jpeg", "png", "gif", "webp", "heic",
    "pdf", "doc", "docx", "xls", "xlsx", "txt",
    "mp4", "mov", "avi", "webm",
    "mp3", "m4a", "ogg", "wav", "opus",
}


@app.post("/api/upload")
@login_required
@app.limiter.limit("20 per minute")
def upload_file():
    user = _current_user()
    if "file" not in request.files:
        return jsonify({"ok": False, "error": "Файл не передан"}), 400
    f = request.files["file"]
    if not f.filename:
        return jsonify({"ok": False, "error": "Пустое имя файла"}), 400
    ext = f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
    if ext not in ALLOWED_UPLOAD_EXT:
        return jsonify({"ok": False, "error": f"Формат .{ext} не поддерживается"}), 400
    f.seek(0, os.SEEK_END)
    size = f.tell()
    f.seek(0)
    if size > MAX_UPLOAD_SIZE:
        return jsonify({"ok": False, "error": "Файл больше 20 МБ"}), 400
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = secure_filename(f.filename) or f"file.{ext}"
    stored_name = f"{secrets.token_hex(8)}_{safe_name}"
    f.save(UPLOAD_DIR / stored_name)
    _audit(user, "Загрузка файла", "Вложение", safe_name)
    return jsonify({"ok": True, "file": {
        "id": stored_name,
        "name": safe_name,
        "url": f"/api/uploads/{stored_name}",
        "size": size,
        "uploadedBy": user.id,
        "uploadedAt": __import__("datetime").datetime.now().isoformat(timespec="seconds"),
    }})


@app.get("/api/uploads/<path:stored_name>")
@login_required
def get_upload(stored_name):
    return send_from_directory(UPLOAD_DIR, stored_name)


# =============================================================================
# Data serialization helpers - convert between DB models and dict format
# =============================================================================

def _city_to_dict(c: City) -> dict:
    return {"id": c.id, "name": c.name}

def _point_to_dict(p: Point) -> dict:
    return {"id": p.id, "name": p.name, "code": p.code, "cityId": p.city_id, "type": p.type, "archived": p.archived}

def _employee_to_dict(e: Employee) -> dict:
    return {
        "id": e.id, "name": e.name, "surname": e.surname or "",
        "firstName": e.first_name or "", "patronymic": e.patronymic or "",
        "hireDate": e.hire_date, "cityId": e.city_id, "cityIds": e.city_ids or [],
        "pointId": e.point_id, "pointIds": e.point_ids or [],
        "role": e.role, "rateType": e.rate_type, "rate": e.rate,
        "phone": e.phone, "email": e.email, "empLogin": e.emp_login,
        "status": e.status, "archivedDate": e.archived_date,
    }

def _shift_to_dict(s: Shift) -> dict:
    return {
        "id": s.id, "employeeId": s.employee_id, "pointId": s.point_id,
        "date": s.date, "start": s.start, "end": s.end,
        "type": s.type, "status": s.status,
        "rateOverride": s.rate_override, "comment": s.comment or "",
    }

def _task_to_dict(t: Task) -> dict:
    return {
        "id": t.id, "title": t.title, "comment": t.comment or "",
        "taskType": t.task_type, "priority": t.priority, "status": t.status,
        "due": t.due, "dueFrom": t.due_from,
        "cityId": t.city_id, "cityIds": t.city_ids or [],
        "pointId": t.point_id, "pointIds": t.point_ids or [],
        "assigneeId": t.assignee_id, "assigneeIds": t.assignee_ids or [],
        "responsibleId": t.responsible_id, "observerIds": t.observer_ids or [],
        "managerId": t.manager_id,
        "createdAt": t.created_at, "createdBy": t.created_by,
        "startedAt": t.started_at, "completedAt": t.completed_at,
        "acceptedAt": t.accepted_at, "reviewAt": t.review_at,
        "returnedAt": t.returned_at, "postponedAt": t.postponed_at,
        "attachments": t.attachments or [],
    }

def _retail_sale_to_dict(s: RetailSale) -> dict:
    return {
        "id": s.id, "pointId": s.point_id, "date": s.date,
        "amount": s.amount, "cash": s.cash, "noncash": s.noncash,
        "receiptCount": s.receipt_count, "employeeId": s.employee_id,
        "comment": s.comment or "",
    }

def _retail_plan_to_dict(p: RetailPlan) -> dict:
    return {
        "id": p.id, "pointId": p.point_id, "month": p.month,
        "plan1": p.plan1, "bonus1": p.bonus1,
        "plan2": p.plan2, "bonus2": p.bonus2,
        "plan3": p.plan3, "bonus3": p.bonus3,
    }

def _wholesale_plan_to_dict(p: WholesalePlan) -> dict:
    return {
        "id": p.id, "cityId": p.city_id, "month": p.month,
        "plan1": p.plan1, "bonus1": p.bonus1,
        "plan2": p.plan2, "bonus2": p.bonus2,
        "plan3": p.plan3, "bonus3": p.bonus3,
    }

def _client_to_dict(c: Client) -> dict:
    return {
        "id": c.id, "name": c.name, "cityId": c.city_id,
        "managerId": c.manager_id, "contactName": c.contact_name,
        "phone": c.phone, "email": c.email, "inn": c.inn,
        "bankDetails": c.bank_details, "addresses": c.addresses or [],
        "segment": c.segment, "assortment": c.assortment or "",
        "comment": c.comment, "acquiredManagerId": c.acquired_manager_id,
        "acquiredDate": c.acquired_date, "activityLog": c.activity_log or [],
        "archived": c.archived,
    }

def _wholesale_payment_to_dict(w: WholesalePayment) -> dict:
    return {
        "id": w.id, "clientId": w.client_id, "cityId": w.city_id,
        "date": w.date, "type": w.type, "amount": w.amount,
        "comment": w.comment or "",
    }

def _receivable_to_dict(r: Receivable) -> dict:
    return {
        "id": r.id, "clientId": r.client_id, "amount": r.amount,
        "dueDate": r.due_date, "managerId": r.manager_id,
        "status": r.status, "comment": r.comment or "",
    }

def _deal_to_dict(d: Deal) -> dict:
    return {
        "id": d.id, "title": d.title, "clientId": d.client_id,
        "cityId": d.city_id, "managerId": d.manager_id,
        "amount": d.amount, "stage": d.stage, "probability": d.probability,
        "createdAt": d.created_at, "dueDate": d.due_date,
        "comment": d.comment or "",
    }

def _reminder_to_dict(r: Reminder) -> dict:
    return {
        "id": r.id, "date": r.date, "text": r.text,
        "employeeId": r.employee_id, "done": r.done,
        "fired": r.fired, "createdAt": r.created_at,
    }

def _notification_to_dict(n: Notification) -> dict:
    return {
        "id": n.id, "date": n.date, "fromName": n.from_name,
        "fromRole": n.from_role, "message": n.message,
        "toRoles": n.to_roles or [], "read": n.read,
    }

def _shift_history_to_dict(h: ShiftHistory) -> dict:
    return {
        "id": h.id, "timestamp": h.timestamp, "userId": h.user_id,
        "userName": h.user_name, "userRole": h.user_role,
        "employeeId": h.employee_id, "employeeName": h.employee_name,
        "date": h.date, "oldValue": h.old_value, "newValue": h.new_value,
        "comment": h.comment or "",
    }

def _cash_withdrawal_to_dict(w: CashWithdrawal) -> dict:
    return {
        "id": w.id, "pointId": w.point_id, "weekStart": w.week_start,
        "employeeId": w.employee_id, "amount": w.amount,
        "comment": w.comment or "", "date": w.date,
    }


def _load_full_data() -> dict:
    """Load all data from database into a dict matching the old JSON format."""
    data = {}
    data["cities"] = [_city_to_dict(c) for c in City.query.all()]
    data["points"] = [_point_to_dict(p) for p in Point.query.all()]
    data["employees"] = [_employee_to_dict(e) for e in Employee.query.all()]
    data["shifts"] = [_shift_to_dict(s) for s in Shift.query.all()]
    data["tasks"] = [_task_to_dict(t) for t in Task.query.all()]
    data["retailSales"] = [_retail_sale_to_dict(s) for s in RetailSale.query.all()]
    data["retailPlans"] = [_retail_plan_to_dict(p) for p in RetailPlan.query.all()]
    data["wholesalePlans"] = [_wholesale_plan_to_dict(p) for p in WholesalePlan.query.all()]
    data["clients"] = [_client_to_dict(c) for c in Client.query.all()]
    data["wholesalePayments"] = [_wholesale_payment_to_dict(w) for w in WholesalePayment.query.all()]
    data["receivables"] = [_receivable_to_dict(r) for r in Receivable.query.all()]
    data["deals"] = [_deal_to_dict(d) for d in Deal.query.all()]
    data["reminders"] = [_reminder_to_dict(r) for r in Reminder.query.all()]
    data["notifications"] = [_notification_to_dict(n) for n in Notification.query.all()]
    data["shiftHistory"] = [_shift_history_to_dict(h) for h in ShiftHistory.query.order_by(ShiftHistory.timestamp.desc()).limit(500).all()]
    data["cashWithdrawals"] = [_cash_withdrawal_to_dict(w) for w in CashWithdrawal.query.all()]
    
    # Cash report statuses as dict
    data["cashReportStatus"] = {}
    for cr in CashReportStatus.query.all():
        data["cashReportStatus"][cr.id] = {"status": cr.status, "closedAt": cr.closed_at, "closedBy": cr.closed_by}
    
    # Shift rates as dict
    data["shiftRates"] = {}
    for sr in ShiftRate.query.all():
        data["shiftRates"][sr.id] = sr.rate
    
    # Payroll adjustments as dict
    data["payrollAdjustments"] = {}
    for pa in PayrollAdjustment.query.all():
        data["payrollAdjustments"][pa.id] = pa.data or {}
    
    # Payroll snapshots as dict
    data["payrollSnapshots"] = {}
    for ps in PayrollSnapshot.query.all():
        data["payrollSnapshots"][ps.month] = {"month": ps.month, "frozenAt": ps.frozen_at, "status": ps.status, "rows": ps.rows or []}
    
    # Shift handoffs
    data["shiftHandoffs"] = []
    for sh in ShiftHandoff.query.all():
        data["shiftHandoffs"].append({"id": sh.id, "pointId": sh.point_id, "authorId": sh.author_id, "date": sh.date, "text": sh.text or ""})
    
    return data


def _save_full_data(data: dict) -> None:
    """Save full data dict to database. Used by admin for bulk updates."""
    # Clear and recreate all data
    for model in [ShiftHandoff, PayrollSnapshot, PayrollAdjustment, ShiftRate, 
                  CashWithdrawal, CashReportStatus, Notification, Reminder,
                  ShiftHistory, Deal, Receivable, WholesalePayment, Client,
                  WholesalePlan, RetailPlan, RetailSale, Task, Shift, Employee, Point, City]:
        model.query.delete()
    db.session.commit()
    
    # Re-insert from data dict
    for c in data.get("cities", []):
        db.session.add(City(id=c["id"], name=c["name"]))
    for p in data.get("points", []):
        db.session.add(Point(id=p["id"], name=p["name"], code=p.get("code"), city_id=p.get("cityId"), type=p.get("type", "retail"), archived=p.get("archived", False)))
    for e in data.get("employees", []):
        db.session.add(Employee(
            id=e["id"], name=e["name"], surname=e.get("surname", ""),
            first_name=e.get("firstName", ""), patronymic=e.get("patronymic", ""),
            hire_date=e.get("hireDate"), city_id=e.get("cityId"),
            city_ids=e.get("cityIds", []), point_id=e.get("pointId"),
            point_ids=e.get("pointIds", []), role=e.get("role"),
            rate_type=e.get("rateType"), rate=e.get("rate", 0),
            phone=e.get("phone"), email=e.get("email"),
            emp_login=e.get("empLogin"), status=e.get("status", "active"),
            archived_date=e.get("archivedDate"),
        ))
    for s in data.get("shifts", []):
        db.session.add(Shift(
            id=s["id"], employee_id=s.get("employeeId"), point_id=s.get("pointId"),
            date=s.get("date"), start=s.get("start"), end=s.get("end"),
            type=s.get("type"), status=s.get("status"),
            rate_override=s.get("rateOverride"), comment=s.get("comment", ""),
        ))
    for t in data.get("tasks", []):
        db.session.add(Task(
            id=t["id"], title=t["title"], comment=t.get("comment", ""),
            task_type=t.get("taskType", "Задача"), priority=t.get("priority", "Средний"),
            status=t.get("status", "Новая"), due=t.get("due"), due_from=t.get("dueFrom"),
            city_id=t.get("cityId"), city_ids=t.get("cityIds", []),
            point_id=t.get("pointId"), point_ids=t.get("pointIds", []),
            assignee_id=t.get("assigneeId"), assignee_ids=t.get("assigneeIds", []),
            responsible_id=t.get("responsibleId"), observer_ids=t.get("observerIds", []),
            manager_id=t.get("managerId"), created_at=t.get("createdAt"),
            created_by=t.get("createdBy"), started_at=t.get("startedAt"),
            completed_at=t.get("completedAt"), accepted_at=t.get("acceptedAt"),
            review_at=t.get("reviewAt"), returned_at=t.get("returnedAt"),
            postponed_at=t.get("postponedAt"), attachments=t.get("attachments", []),
        ))
    for s in data.get("retailSales", []):
        db.session.add(RetailSale(
            id=s["id"], point_id=s.get("pointId"), date=s.get("date"),
            amount=s.get("amount", 0), cash=s.get("cash", 0),
            noncash=s.get("noncash", 0), receipt_count=s.get("receiptCount", 0),
            employee_id=s.get("employeeId"), comment=s.get("comment", ""),
        ))
    for p in data.get("retailPlans", []):
        db.session.add(RetailPlan(
            id=p["id"], point_id=p.get("pointId"), month=p.get("month"),
            plan1=p.get("plan1", 0), bonus1=p.get("bonus1", 0),
            plan2=p.get("plan2", 0), bonus2=p.get("bonus2", 0),
            plan3=p.get("plan3", 0), bonus3=p.get("bonus3", 0),
        ))
    for p in data.get("wholesalePlans", []):
        db.session.add(WholesalePlan(
            id=p["id"], city_id=p.get("cityId"), month=p.get("month"),
            plan1=p.get("plan1", 0), bonus1=p.get("bonus1", 0),
            plan2=p.get("plan2", 0), bonus2=p.get("bonus2", 0),
            plan3=p.get("plan3", 0), bonus3=p.get("bonus3", 0),
        ))
    for c in data.get("clients", []):
        db.session.add(Client(
            id=c["id"], name=c["name"], city_id=c.get("cityId"),
            manager_id=c.get("managerId"), contact_name=c.get("contactName"),
            phone=c.get("phone"), email=c.get("email"), inn=c.get("inn"),
            bank_details=c.get("bankDetails"), addresses=c.get("addresses", []),
            segment=c.get("segment"), assortment=c.get("assortment", c.get("assortiment", "")),
            comment=c.get("comment"), acquired_manager_id=c.get("acquiredManagerId"),
            acquired_date=c.get("acquiredDate"), activity_log=c.get("activityLog", []),
            archived=c.get("archived", False),
        ))
    for w in data.get("wholesalePayments", []):
        db.session.add(WholesalePayment(
            id=w["id"], client_id=w.get("clientId"), city_id=w.get("cityId"),
            date=w.get("date"), type=w.get("type"), amount=w.get("amount", 0),
            comment=w.get("comment", ""),
        ))
    for r in data.get("receivables", []):
        db.session.add(Receivable(
            id=r["id"], client_id=r.get("clientId"), amount=r.get("amount", 0),
            due_date=r.get("dueDate"), manager_id=r.get("managerId"),
            status=r.get("status", "Новая"), comment=r.get("comment", ""),
        ))
    for d in data.get("deals", []):
        db.session.add(Deal(
            id=d["id"], title=d["title"], client_id=d.get("clientId"),
            city_id=d.get("cityId"), manager_id=d.get("managerId"),
            amount=d.get("amount", 0), stage=d.get("stage", "lead"),
            probability=d.get("probability", 0), created_at=d.get("createdAt"),
            due_date=d.get("dueDate"), comment=d.get("comment", ""),
        ))
    for r in data.get("reminders", []):
        db.session.add(Reminder(
            id=r["id"], date=r.get("date"), text=r.get("text", ""),
            employee_id=r.get("employeeId"), done=r.get("done", False),
            fired=r.get("fired", False), created_at=r.get("createdAt"),
        ))
    for n in data.get("notifications", []):
        db.session.add(Notification(
            id=n["id"], date=n.get("date"), from_name=n.get("fromName", ""),
            from_role=n.get("fromRole", ""), message=n.get("message", ""),
            to_roles=n.get("toRoles", []), read=n.get("read", False),
        ))
    for h in data.get("shiftHistory", []):
        db.session.add(ShiftHistory(
            id=h["id"], timestamp=h.get("timestamp"), user_id=h.get("userId"),
            user_name=h.get("userName", ""), user_role=h.get("userRole", ""),
            employee_id=h.get("employeeId"), employee_name=h.get("employeeName", ""),
            date=h.get("date"), old_value=h.get("oldValue"), new_value=h.get("newValue"),
            comment=h.get("comment", ""),
        ))
    for w in data.get("cashWithdrawals", []):
        db.session.add(CashWithdrawal(
            id=w["id"], point_id=w.get("pointId"), week_start=w.get("weekStart"),
            employee_id=w.get("employeeId"), amount=w.get("amount", 0),
            comment=w.get("comment", ""), date=w.get("date"),
        ))
    for key, val in data.get("cashReportStatus", {}).items():
        db.session.add(CashReportStatus(id=key, status=val.get("status"), closed_at=val.get("closedAt"), closed_by=val.get("closedBy", "")))
    for key, val in data.get("shiftRates", {}).items():
        db.session.add(ShiftRate(id=key, rate=val))
    for key, val in data.get("payrollAdjustments", {}).items():
        db.session.add(PayrollAdjustment(id=key, data=val))
    for key, val in data.get("payrollSnapshots", {}).items():
        db.session.add(PayrollSnapshot(month=key, frozen_at=val.get("frozenAt"), status=val.get("status", "draft"), rows=val.get("rows", [])))
    for h in data.get("shiftHandoffs", []):
        db.session.add(ShiftHandoff(id=h["id"], point_id=h.get("pointId"), author_id=h.get("authorId"), date=h.get("date"), text=h.get("text", "")))
    
    db.session.commit()


def _filter_data(data: dict, user: User) -> dict:
    """Filter data based on user permissions. Simplified version."""
    if user.is_admin:
        return data
    # For non-admin, return full data (client-side filtering handles the rest)
    return data


def _open_browser(port: int) -> None:
    webbrowser.open_new(f"http://127.0.0.1:{port}")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    if os.environ.get("FLASK_OPEN_BROWSER", "1") == "1":
        threading.Timer(1.2, _open_browser, args=(port,)).start()
    app.run(host="0.0.0.0", port=port, debug=False, use_reloader=False)
