ERP Flask — панель управления сетью

Запуск:
1. Установите Python 3.10+.
2. Запустите start.bat.
3. Откройте http://127.0.0.1:5000

Главный администратор:
- Логин: anatoliy
- Пароль: генерируется автоматически при первом запуске
  (см. вывод в консоли при запуске)
- Для задания пароля: set ERP_ADMIN_PASSWORD=ваш_пароль

Во вкладке «Доступы и логины» главный администратор создаёт учётные записи сотрудников.

Для входа с другого устройства:
http://IP-АДРЕС-КОМПЬЮТЕРА:5000
Компьютер с приложением должен быть включён, а порт 5000 разрешён в брандмауэре.

БЕЗОПАСНОСТЬ:
- Пароль администратора НЕ захардкожен — генерируется при первом запуске
- Rate limiting: 10 попыток входа в минуту
- Rate limiting: 20 загрузок файлов в минуту
- Rate limiting: 200 запросов в минуту (общий лимит)
- Security headers: X-Content-Type-Options, X-Frame-Options, X-XSS-Protection
- CSRF защита включена (WTF_CSRF)
- Пароли хэшируются через werkzeug (scrypt)
- Данные хранятся в SQLite (файл data/erp.db)
- Журнал аудита: все изменения записываются с timestamp, user, IP

ДЛЯ ОБЛАКА:
1. Задайте переменные окружения:
   - ERP_SECRET_KEY (секретный ключ сессий)
   - ERP_ADMIN_PASSWORD (пароль администратора)
2. Используйте gunicorn: gunicorn -w 4 -b 0.0.0.0:5000 app:app
3. Рекомендуется PostgreSQL вместо SQLite
4. Обязательно HTTPS (nginx/caddy reverse proxy)

ФАЙЛЫ:
- app.py — Flask API (SQLAlchemy + SQLite)
- models.py — SQLAlchemy модели (20 таблиц)
- migrate_data.py — миграция JSON → SQLite
- static/style.css — стили (+ mobile)
- static/js/ — 24 JS-модуля (разбиты по вкладкам)
- data/erp.db — база данных SQLite
- data/secret.key — ключ шифрования сессий
