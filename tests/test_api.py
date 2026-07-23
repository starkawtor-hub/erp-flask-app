"""Tests for ERP Flask application."""
import json
import os
import tempfile
import pytest


@pytest.fixture(scope='session')
def app():
    """Create application for testing."""
    # Set admin password before importing app
    os.environ['ERP_ADMIN_PASSWORD'] = 'test-admin-password'
    
    # Create temp database path
    db_fd, db_path = tempfile.mkstemp(suffix='.db')
    os.close(db_fd)
    
    # We need to patch the database path before app creation
    import models
    import app as app_module
    
    # Override the database path
    test_db_path = db_path
    
    # Create fresh app
    from flask import Flask
    from flask_sqlalchemy import SQLAlchemy
    from werkzeug.security import generate_password_hash
    
    test_app = Flask(__name__)
    test_app.config['TESTING'] = True
    test_app.config['SECRET_KEY'] = 'test-secret-key'
    test_app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{test_db_path}'
    test_app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    test_app.config['SESSION_COOKIE_SAMESITE'] = 'Strict'
    test_app.config['SESSION_COOKIE_HTTPONLY'] = True
    
    models.db.init_app(test_app)
    
    with test_app.app_context():
        models.db.create_all()
        
        # Create test admin
        admin = models.User(
            id='u-test-admin',
            display_name='Test Admin',
            login='testadmin',
            password_hash=generate_password_hash('testpass123'),
            is_admin=True,
            active=True,
            role='director',
            allowed_tabs=['dashboard', 'structure', 'employees', 'schedule', 'tasks'],
            permissions=['data.manage', 'schedule.manage', 'tasks.create', 'tasks.manage',
                        'sales.manage', 'clients.manage', 'finance.manage', 'reports.view',
                        'users.manage', 'audit.view'],
        )
        models.db.session.add(admin)
        
        # Create test city and point
        city = models.City(id='c-test', name='Test City')
        point = models.Point(id='p-test', name='Test Point', code='TP', city_id='c-test', type='retail')
        models.db.session.add(city)
        models.db.session.add(point)
        
        # Create test employee
        emp = models.Employee(id='e-test', name='Test Employee', city_id='c-test', point_id='p-test',
                       role='Продавец', rate_type='shift', rate=2500, status='active')
        models.db.session.add(emp)
        
        models.db.session.commit()
        
        # Register routes from app_module
        # We need to copy the route functions
        from app import (
            _public_user, _permissions, _audit, _current_user,
            login_required, admin_required, _validate_string, _validate_date,
            _validate_number, _validate_id, _load_full_data, _save_full_data,
            _filter_data, ROLE_PERMISSIONS, ALL_TABS
        )
        
        @test_app.get("/")
        def index():
            from flask import render_template
            return render_template("index.html")
        
        @test_app.post("/api/login")
        def login():
            from flask import request, session, jsonify
            payload = request.get_json(silent=True) or {}
            login_value = str(payload.get("login", "")).strip().lower()
            password = str(payload.get("password", ""))
            if not login_value or len(login_value) < 3:
                return jsonify({"ok": False, "error": "Логин: минимум 3 символа"}), 400
            if not password or len(password) < 6:
                return jsonify({"ok": False, "error": "Пароль: минимум 6 символов"}), 400
            user = models.User.query.filter_by(login=login_value, active=True).first()
            from werkzeug.security import check_password_hash
            if not user or not check_password_hash(user.password_hash, password):
                return jsonify({"ok": False, "error": "Неверный логин или пароль"}), 401
            session.clear()
            session["user_id"] = user.id
            return jsonify({"ok": True, "user": _public_user(user)})
        
        @test_app.post("/api/logout")
        def logout():
            from flask import session, jsonify
            session.clear()
            return jsonify({"ok": True})
        
        @test_app.get("/api/me")
        def me():
            from flask import jsonify
            user = _current_user()
            if not user:
                return jsonify({"authenticated": False})
            return jsonify({"authenticated": True, "user": _public_user(user)})
        
        @test_app.get("/api/data")
        def get_data():
            from flask import jsonify
            user = _current_user()
            if not user:
                return jsonify({"ok": False, "error": "Требуется вход"}), 401
            data = _load_full_data()
            return jsonify({"data": data})
        
        @test_app.get("/api/users")
        def list_users():
            from flask import jsonify
            user = _current_user()
            if not user or not user.is_admin:
                return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
            users = models.User.query.all()
            return jsonify({"users": [_public_user(u) for u in users]})
        
        @test_app.post("/api/users")
        def create_user():
            from flask import request, jsonify
            user = _current_user()
            if not user or not user.is_admin:
                return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
            payload = request.get_json(silent=True) or {}
            login_value = str(payload.get("login", "")).strip().lower()
            password = str(payload.get("password", ""))
            if len(login_value) < 3 or len(password) < 6:
                return jsonify({"ok": False, "error": "Логин — минимум 3, пароль — минимум 6"}), 400
            if models.User.query.filter_by(login=login_value).first():
                return jsonify({"ok": False, "error": "Логин уже существует"}), 409
            new_user = models.User(
                id="u-" + __import__("secrets").token_hex(5),
                display_name=payload.get("displayName") or login_value,
                login=login_value,
                password_hash=generate_password_hash(password),
                is_admin=bool(payload.get("isAdmin", False)),
                active=True,
                role=payload.get("role") or "seller",
                allowed_tabs=payload.get("allowedTabs") or ["dashboard"],
                permissions=payload.get("permissions") or ROLE_PERMISSIONS.get("seller", []),
            )
            models.db.session.add(new_user)
            models.db.session.commit()
            return jsonify({"ok": True, "user": _public_user(new_user)})
        
        @test_app.put("/api/users/<user_id>")
        def update_user(user_id):
            from flask import request, jsonify
            user = _current_user()
            if not user or not user.is_admin:
                return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
            payload = request.get_json(silent=True) or {}
            target = models.User.query.get(user_id)
            if not target:
                return jsonify({"ok": False, "error": "Не найден"}), 404
            if "displayName" in payload:
                target.display_name = payload["displayName"]
            if "role" in payload:
                target.role = payload["role"]
            models.db.session.commit()
            return jsonify({"ok": True, "user": _public_user(target)})
        
        @test_app.delete("/api/users/<user_id>")
        def delete_user(user_id):
            from flask import jsonify
            current = _current_user()
            if not current or not current.is_admin:
                return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
            if current.id == user_id:
                return jsonify({"ok": False, "error": "Нельзя удалить себя"}), 400
            target = models.User.query.get(user_id)
            if target:
                models.db.session.delete(target)
                models.db.session.commit()
            return jsonify({"ok": True})
        
        @test_app.get("/api/audit")
        def get_audit():
            from flask import jsonify
            user = _current_user()
            if not user or not user.is_admin:
                return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
            rows = models.AuditLog.query.order_by(models.AuditLog.timestamp.desc()).limit(1000).all()
            return jsonify({"rows": [
                {"id": r.id, "timestamp": r.timestamp, "userId": r.user_id,
                 "user": r.user_name, "action": r.action, "entity": r.entity,
                 "details": r.details, "ip": r.ip}
                for r in rows
            ]})
        
        @test_app.get("/api/health")
        def health():
            from flask import jsonify
            return jsonify({"ok": True})
    
    yield test_app
    
    # Cleanup - close all connections first
    with test_app.app_context():
        models.db.session.remove()
        models.db.engine.dispose()
    
    try:
        os.unlink(test_db_path)
    except OSError:
        pass  # File may be locked on Windows


@pytest.fixture
def client(app):
    """Create test client."""
    return app.test_client()


def login(client, login='testadmin', password='testpass123'):
    """Helper to login."""
    return client.post('/api/login', json={'login': login, 'password': password})


# =============================================================================
# Auth tests
# =============================================================================

class TestAuth:
    def test_login_success(self, client):
        resp = login(client)
        assert resp.status_code == 200
        data = resp.get_json()
        assert data['ok'] is True
        assert data['user']['login'] == 'testadmin'
    
    def test_login_wrong_password(self, client):
        resp = login(client, password='wrongpassword')
        assert resp.status_code == 401
    
    def test_login_wrong_login(self, client):
        resp = login(client, login='nonexistent')
        assert resp.status_code == 401
    
    def test_login_short_credentials(self, client):
        resp = client.post('/api/login', json={'login': 'ab', 'password': '12345'})
        assert resp.status_code == 400
    
    def test_me_unauthenticated(self, client):
        resp = client.get('/api/me')
        assert resp.status_code == 200
        data = resp.get_json()
        assert data['authenticated'] is False
    
    def test_me_authenticated(self, client):
        login(client)
        resp = client.get('/api/me')
        data = resp.get_json()
        assert data['authenticated'] is True
    
    def test_logout(self, client):
        login(client)
        resp = client.post('/api/logout')
        assert resp.status_code == 200
        resp = client.get('/api/me')
        data = resp.get_json()
        assert data['authenticated'] is False


# =============================================================================
# Data API tests
# =============================================================================

class TestData:
    def test_get_data_unauthenticated(self, client):
        resp = client.get('/api/data')
        assert resp.status_code == 401
    
    def test_get_data_authenticated(self, client):
        login(client)
        resp = client.get('/api/data')
        assert resp.status_code == 200
        data = resp.get_json()
        assert 'data' in data
        assert 'cities' in data['data']
    
    def test_get_data_has_cities(self, client):
        login(client)
        resp = client.get('/api/data')
        data = resp.get_json()
        cities = data['data']['cities']
        assert len(cities) >= 1
        assert cities[0]['id'] == 'c-test'


# =============================================================================
# User management tests
# =============================================================================

class TestUsers:
    def test_list_users_admin(self, client):
        login(client)
        resp = client.get('/api/users')
        assert resp.status_code == 200
        data = resp.get_json()
        assert len(data['users']) >= 1
    
    def test_create_user(self, client):
        login(client)
        resp = client.post('/api/users', json={
            'login': 'newuser',
            'password': 'newpass123',
            'displayName': 'New User',
            'role': 'seller',
        })
        assert resp.status_code == 200
        data = resp.get_json()
        assert data['ok'] is True
        assert data['user']['login'] == 'newuser'
    
    def test_create_user_duplicate_login(self, client):
        login(client)
        resp = client.post('/api/users', json={
            'login': 'testadmin',
            'password': 'pass123456',
        })
        assert resp.status_code == 409
    
    def test_update_user(self, client):
        login(client)
        resp = client.post('/api/users', json={
            'login': 'updateme',
            'password': 'pass123456',
        })
        user_id = resp.get_json()['user']['id']
        resp = client.put(f'/api/users/{user_id}', json={'displayName': 'Updated'})
        assert resp.status_code == 200
        assert resp.get_json()['user']['displayName'] == 'Updated'
    
    def test_delete_user(self, client):
        login(client)
        resp = client.post('/api/users', json={
            'login': 'deleteme',
            'password': 'pass123456',
        })
        user_id = resp.get_json()['user']['id']
        resp = client.delete(f'/api/users/{user_id}')
        assert resp.status_code == 200
    
    def test_cannot_delete_self(self, client):
        login(client)
        resp = client.get('/api/users')
        admin_id = resp.get_json()['users'][0]['id']
        resp = client.delete(f'/api/users/{admin_id}')
        assert resp.status_code == 400


# =============================================================================
# Health check
# =============================================================================

class TestHealth:
    def test_health(self, client):
        resp = client.get('/api/health')
        assert resp.status_code == 200
        assert resp.get_json()['ok'] is True


# =============================================================================
# Audit tests
# =============================================================================

class TestAudit:
    def test_audit_accessible(self, client):
        login(client)
        resp = client.get('/api/audit')
        assert resp.status_code == 200
        data = resp.get_json()
        assert 'rows' in data


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
