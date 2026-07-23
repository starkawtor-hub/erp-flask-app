"""SQLAlchemy models for ERP Flask application."""
from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class City(db.Model):
    __tablename__ = 'cities'
    id = db.Column(db.String(50), primary_key=True)
    name = db.Column(db.String(200), nullable=False)


class Point(db.Model):
    __tablename__ = 'points'
    id = db.Column(db.String(50), primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    code = db.Column(db.String(10))
    city_id = db.Column(db.String(50), db.ForeignKey('cities.id'))
    type = db.Column(db.String(50), default='retail')
    archived = db.Column(db.Boolean, default=False)


class Employee(db.Model):
    __tablename__ = 'employees'
    id = db.Column(db.String(50), primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    surname = db.Column(db.String(100))
    first_name = db.Column(db.String(100))
    patronymic = db.Column(db.String(100))
    hire_date = db.Column(db.String(20))
    city_id = db.Column(db.String(50))
    city_ids = db.Column(db.JSON, default=list)
    point_id = db.Column(db.String(50))
    point_ids = db.Column(db.JSON, default=list)
    role = db.Column(db.String(100))
    rate_type = db.Column(db.String(50))
    rate = db.Column(db.Float, default=0)
    phone = db.Column(db.String(50))
    email = db.Column(db.String(200))
    emp_login = db.Column(db.String(100))
    status = db.Column(db.String(50), default='active')
    archived_date = db.Column(db.String(20))


class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.String(50), primary_key=True)
    employee_id = db.Column(db.String(50))
    display_name = db.Column(db.String(200))
    login = db.Column(db.String(100), unique=True, nullable=False)
    password_hash = db.Column(db.String(500), nullable=False)
    is_admin = db.Column(db.Boolean, default=False)
    active = db.Column(db.Boolean, default=True)
    role = db.Column(db.String(50))
    allowed_tabs = db.Column(db.JSON, default=list)
    city_id = db.Column(db.String(50))
    city_ids = db.Column(db.JSON, default=list)
    point_id = db.Column(db.String(50))
    point_ids = db.Column(db.JSON, default=list)
    permissions = db.Column(db.JSON, default=list)


class Shift(db.Model):
    __tablename__ = 'shifts'
    id = db.Column(db.String(50), primary_key=True)
    employee_id = db.Column(db.String(50))
    point_id = db.Column(db.String(50))
    date = db.Column(db.String(20))
    start = db.Column(db.String(10))
    end = db.Column(db.String(10))
    type = db.Column(db.String(100))
    status = db.Column(db.String(50))
    point_id = db.Column(db.String(50))
    start_time = db.Column(db.String(10))
    end_time = db.Column(db.String(10))
    shift_type = db.Column(db.String(100))
    shift_status = db.Column(db.String(50))
    rate_override = db.Column(db.Float)
    comment = db.Column(db.Text)


class Task(db.Model):
    __tablename__ = 'tasks'
    id = db.Column(db.String(50), primary_key=True)
    title = db.Column(db.String(500), nullable=False)
    comment = db.Column(db.Text)
    task_type = db.Column(db.String(100), default='Задача')
    priority = db.Column(db.String(50), default='Средний')
    status = db.Column(db.String(100), default='Новая')
    due = db.Column(db.String(20))
    due_from = db.Column(db.String(20))
    city_id = db.Column(db.String(50))
    city_ids = db.Column(db.JSON, default=list)
    point_id = db.Column(db.String(50))
    point_ids = db.Column(db.JSON, default=list)
    assignee_id = db.Column(db.String(50))
    assignee_ids = db.Column(db.JSON, default=list)
    responsible_id = db.Column(db.String(50))
    observer_ids = db.Column(db.JSON, default=list)
    manager_id = db.Column(db.String(50))
    created_at = db.Column(db.String(50))
    created_by = db.Column(db.String(50))
    started_at = db.Column(db.String(50))
    completed_at = db.Column(db.String(50))
    accepted_at = db.Column(db.String(50))
    review_at = db.Column(db.String(50))
    returned_at = db.Column(db.String(50))
    postponed_at = db.Column(db.String(50))
    attachments = db.Column(db.JSON, default=list)


class RetailSale(db.Model):
    __tablename__ = 'retail_sales'
    id = db.Column(db.String(50), primary_key=True)
    point_id = db.Column(db.String(50))
    date = db.Column(db.String(20))
    amount = db.Column(db.Float, default=0)
    cash = db.Column(db.Float, default=0)
    noncash = db.Column(db.Float, default=0)
    receipt_count = db.Column(db.Integer, default=0)
    employee_id = db.Column(db.String(50))
    comment = db.Column(db.Text)


class RetailPlan(db.Model):
    __tablename__ = 'retail_plans'
    id = db.Column(db.String(50), primary_key=True)
    point_id = db.Column(db.String(50))
    month = db.Column(db.String(10))
    plan1 = db.Column(db.Float, default=0)
    bonus1 = db.Column(db.Float, default=0)
    plan2 = db.Column(db.Float, default=0)
    bonus2 = db.Column(db.Float, default=0)
    plan3 = db.Column(db.Float, default=0)
    bonus3 = db.Column(db.Float, default=0)


class WholesalePlan(db.Model):
    __tablename__ = 'wholesale_plans'
    id = db.Column(db.String(50), primary_key=True)
    city_id = db.Column(db.String(50))
    month = db.Column(db.String(10))
    plan1 = db.Column(db.Float, default=0)
    bonus1 = db.Column(db.Float, default=0)
    plan2 = db.Column(db.Float, default=0)
    bonus2 = db.Column(db.Float, default=0)
    plan3 = db.Column(db.Float, default=0)
    bonus3 = db.Column(db.Float, default=0)


class Client(db.Model):
    __tablename__ = 'clients'
    id = db.Column(db.String(50), primary_key=True)
    name = db.Column(db.String(500), nullable=False)
    city_id = db.Column(db.String(50))
    manager_id = db.Column(db.String(50))
    contact_name = db.Column(db.String(200))
    phone = db.Column(db.String(50))
    email = db.Column(db.String(200))
    inn = db.Column(db.String(50))
    bank_details = db.Column(db.Text)
    addresses = db.Column(db.JSON, default=list)
    segment = db.Column(db.String(100))
    assortment = db.Column(db.Text)
    comment = db.Column(db.Text)
    acquired_manager_id = db.Column(db.String(50))
    acquired_date = db.Column(db.String(20))
    activity_log = db.Column(db.JSON, default=list)
    archived = db.Column(db.Boolean, default=False)


class WholesalePayment(db.Model):
    __tablename__ = 'wholesale_payments'
    id = db.Column(db.String(50), primary_key=True)
    client_id = db.Column(db.String(50))
    city_id = db.Column(db.String(50))
    date = db.Column(db.String(20))
    type = db.Column(db.String(100))
    amount = db.Column(db.Float, default=0)
    comment = db.Column(db.Text)


class Receivable(db.Model):
    __tablename__ = 'receivables'
    id = db.Column(db.String(50), primary_key=True)
    client_id = db.Column(db.String(50))
    amount = db.Column(db.Float, default=0)
    due_date = db.Column(db.String(20))
    manager_id = db.Column(db.String(50))
    status = db.Column(db.String(100))
    comment = db.Column(db.Text)


class Deal(db.Model):
    __tablename__ = 'deals'
    id = db.Column(db.String(50), primary_key=True)
    title = db.Column(db.String(500), nullable=False)
    client_id = db.Column(db.String(50))
    city_id = db.Column(db.String(50))
    manager_id = db.Column(db.String(50))
    amount = db.Column(db.Float, default=0)
    stage = db.Column(db.String(100))
    probability = db.Column(db.Integer, default=0)
    created_at = db.Column(db.String(20))
    due_date = db.Column(db.String(20))
    comment = db.Column(db.Text)


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'
    id = db.Column(db.String(50), primary_key=True)
    timestamp = db.Column(db.String(50))
    user_id = db.Column(db.String(50))
    user_name = db.Column(db.String(200))
    action = db.Column(db.String(200))
    entity = db.Column(db.String(200))
    details = db.Column(db.Text)
    ip = db.Column(db.String(50))


class CashReportStatus(db.Model):
    __tablename__ = 'cash_report_status'
    id = db.Column(db.String(100), primary_key=True)
    status = db.Column(db.String(50))
    closed_at = db.Column(db.String(50))
    closed_by = db.Column(db.String(200))


class CashWithdrawal(db.Model):
    __tablename__ = 'cash_withdrawals'
    id = db.Column(db.String(50), primary_key=True)
    point_id = db.Column(db.String(50))
    week_start = db.Column(db.String(20))
    employee_id = db.Column(db.String(50))
    amount = db.Column(db.Float, default=0)
    comment = db.Column(db.Text)
    date = db.Column(db.String(20))


class ShiftHistory(db.Model):
    __tablename__ = 'shift_history'
    id = db.Column(db.String(50), primary_key=True)
    timestamp = db.Column(db.String(50))
    user_id = db.Column(db.String(50))
    user_name = db.Column(db.String(200))
    user_role = db.Column(db.String(100))
    employee_id = db.Column(db.String(50))
    employee_name = db.Column(db.String(200))
    date = db.Column(db.String(20))
    old_value = db.Column(db.Text)
    new_value = db.Column(db.Text)
    comment = db.Column(db.Text)


class Reminder(db.Model):
    __tablename__ = 'reminders'
    id = db.Column(db.String(50), primary_key=True)
    date = db.Column(db.String(20))
    text = db.Column(db.Text)
    employee_id = db.Column(db.String(50))
    done = db.Column(db.Boolean, default=False)
    fired = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.String(50))


class Notification(db.Model):
    __tablename__ = 'notifications'
    id = db.Column(db.String(50), primary_key=True)
    date = db.Column(db.String(50))
    from_name = db.Column(db.String(200))
    from_role = db.Column(db.String(100))
    message = db.Column(db.Text)
    to_roles = db.Column(db.JSON, default=list)
    read = db.Column(db.Boolean, default=False)


class ShiftRate(db.Model):
    __tablename__ = 'shift_rates'
    id = db.Column(db.String(100), primary_key=True)
    rate = db.Column(db.Float, default=0)


class PayrollAdjustment(db.Model):
    __tablename__ = 'payroll_adjustments'
    id = db.Column(db.String(200), primary_key=True)
    data = db.Column(db.JSON)


class PayrollSnapshot(db.Model):
    __tablename__ = 'payroll_snapshots'
    month = db.Column(db.String(10), primary_key=True)
    frozen_at = db.Column(db.String(50))
    status = db.Column(db.String(50))
    rows = db.Column(db.JSON)


class ShiftHandoff(db.Model):
    __tablename__ = 'shift_handoffs'
    id = db.Column(db.String(50), primary_key=True)
    point_id = db.Column(db.String(50))
    author_id = db.Column(db.String(50))
    date = db.Column(db.String(50))
    text = db.Column(db.Text)
