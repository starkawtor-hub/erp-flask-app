# Деплой ERP Flask приложения

## Быстрый старт (Railway)

### 1. Подготовка
```bash
# Убедитесь что код в Git репозитории
git init
git add .
git commit -m "Initial ERP Flask app"
```

### 2. Деплой на Railway
1. Зайдите на [railway.app](https://railway.app)
2. Нажмите "New Project" → "Deploy from GitHub repo"
3. Выберите ваш репозиторий
4. Railway автоматически определит Dockerfile
5. В Variables задайте:
   - `ERP_ADMIN_PASSWORD` — пароль администратора

### 3. Готово!
Приложение будет доступно по URL вида: `https://your-app.up.railway.app`

---

## Быстрый старт (Render)

### 1. Подготовка
То же что и для Railway.

### 2. Деплой на Render
1. Зайдите на [render.com](https://render.com)
2. Нажмите "New" → "Web Service"
3. Подключите GitHub репозиторий
4. Настройки:
   - **Runtime**: Python
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn -w 4 -b 0.0.0.0:$PORT --timeout 120 app:app`
5. В Environment Variables задайте:
   - `ERP_ADMIN_PASSWORD` — пароль администратора

### 3. Готово!
Render предоставит URL вида: `https://erp-flask.onrender.com`

---

## Локальный деплой через Docker

```bash
# Создайте .env файл
cp .env.example .env
# Отредактируйте .env:
# ERP_ADMIN_PASSWORD=your-secure-password
# ERP_SECRET_KEY=your-secret-key

# Запустите
docker-compose up -d

# Проверьте
curl http://localhost:5000/api/health
```

---

## Важные переменные окружения

| Переменная | Обязательна | Описание |
|------------|-------------|----------|
| `ERP_SECRET_KEY` | Нет (генерируется) | Секретный ключ для сессий |
| `ERP_ADMIN_PASSWORD` | Да | Пароль администратора |
| `PORT` | Нет (5000) | Порт сервера |

---

## После деплоя

1. Откройте приложение по ссылке
2. Войдите как `anatoliy` с заданным паролем
3. Создайте учётные записи сотрудников
4. Настройте роли и доступы

---

## Особенности

- **SQLite** — данные хранятся в `data/erp.db`
- **Автосоздание** — таблицы создаются автоматически
- **Бэкап** — регулярно бэкапируйте `data/erp.db`
- **HTTPS** — Railway/Render предоставляют HTTPS автоматически

---

## Бэкап данных

```bash
# Локально
cp data/erp.db data/erp_backup_$(date +%Y%m%d).db

# На сервере (если есть SSH)
scp user@server:/path/to/data/erp.db ./backup/
```
