# Публикация Let's Meet: GitHub Pages + QR-код

Публичные туннели (ngrok, cloudflared) не используются. Вместо них — постоянная
бесплатная схема:

| Часть | Где живёт | Адрес |
|---|---|---|
| Web-версия приложения | GitHub Pages (статика) | `https://<username>.github.io/lets-meet/` |
| Backend API | Render.com (или любой хостинг Python) | `https://<имя-сервиса>.onrender.com` |
| QR-код | печать/рассылка | ведёт на адрес GitHub Pages |

---

## Шаг 1. Backend на Render.com (бесплатно)

1. Зарегистрируйтесь на [render.com](https://render.com) (можно войти через GitHub).
2. **New → Web Service** → подключите свой GitHub-репозиторий (создадим его в
   шаге 2; можно вернуться к этому шагу после пуша кода).
3. Параметры сервиса:
   - **Root Directory**: `backend`
   - **Runtime**: Python 3
   - **Build Command**: `pip install -r requirements.txt && alembic upgrade head`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Переменные окружения (Environment):
   - `DATABASE_URL` — **обязательно PostgreSQL**, SQLite не подходит: диск
     бесплатного тарифа эфемерный, данные стираются при каждом рестарте.
     Бесплатная БД: [Neon.tech](https://neon.tech) (без ограничения срока),
     Render PostgreSQL или Supabase. Скопируйте строку подключения вида
     `postgresql+asyncpg://user:pass@host/db` в переменную `DATABASE_URL`.
   - `SECRET_KEY` — любая длинная случайная строка (например,
     `python -c "import secrets; print(secrets.token_hex(32))"`).
   - `CORS_ORIGINS` — `https://<username>.github.io`
5. Нажмите **Create Web Service** и дождитесь деплоя.
6. Проверьте: `https://<имя-сервиса>.onrender.com/api/ping` → `{"message":"pong"}`.

> ⚠️ Бесплатный сервис Render «засыпает» после 15 минут неактивности:
> первый запрос после паузы занимает 30–60 секунд. Это нормально.

## Шаг 2. Код — на GitHub

```bash
cd let-meet
git init
git add .
git commit -m "Let's Meet: initial release"
git branch -M main
git remote add origin https://github.com/<username>/lets-meet.git
git push -u origin main
```

`.gitignore` уже исключает `node_modules`, `dist`, базы данных (`*.db`) и
временные файлы — в репозиторий попадёт только исходный код.

## Шаг 3. Настройка репозитория

1. **Settings → Pages → Source: GitHub Actions** (не «Deploy from a branch»).
2. **Settings → Secrets and variables → Actions → вкладка Variables →
   New repository variable**:
   - Name: `API_URL`
   - Value: `https://<имя-сервиса>.onrender.com/api`
3. Workflow `.github/workflows/deploy-web.yml` уже в репозитории. Он запустится
   сам на каждый push в `main`; вручную — **Actions → Deploy web → Run workflow**.
   Без переменной `API_URL` сборка завершится ошибкой с подсказкой — это
   сделано специально, чтобы сайт не задеплоился с нерабочим API.

Что workflow делает автоматически: ставит зависимости, подставляет
`baseUrl` репозитория (чтобы стatica работала на подпути
`/lets-meet/`), экспортирует web-сборку с `EXPO_PUBLIC_API_URL` из
переменной, публикует на GitHub Pages.

## Шаг 4. Проверка

Откройте `https://<username>.github.io/lets-meet/`:
- загружается экран входа Let's Meet;
- регистрация и вход работают (запросы уходят на ваш backend);
- создайте тестовую встречу, проверьте голосование.

## Шаг 5. QR-код

**Онлайн** (быстрее): любой генератор QR-кодов — вставьте ссылку
`https://<username>.github.io/lets-meet/`, скачайте PNG/SVG.

**Локально** (скрипт в репозитории):

```bash
pip install "qrcode[pil]"
python scripts/make-qr.py https://<username>.github.io/lets-meet/ qr.png
```

Полученный `qr.png` можно распечатать или отправить — сканирование открывает
web-версию в браузере телефона, авторизация работает без настройки.

---

## Обновления

- Изменили код → `git push` → web-версия на Pages обновится автоматически.
- Backend на Render: Push to the repo → автодеплой (включён по умолчанию).

## Мобильное приложение (Expo Go)

QR-код выше ведёт на web-версию. Если нужно давать ссылку на исходный код —
второй QR-код с адресом репозитория `https://github.com/<username>/lets-meet`:

```bash
python scripts/make-qr.py https://github.com/<username>/lets-meet qr-repo.png
```
