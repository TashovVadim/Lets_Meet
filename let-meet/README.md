# Let's Meet — монорепозиторий

Приложение для планирования встреч с голосованием за место и время.
Стек: **React Native (Expo SDK 58)** + **FastAPI** + **PostgreSQL** + **Alembic**.

> Проект использует актуальный SDK 58 — работает в последней версии **Expo Go**
> из магазинов приложений (Expo Go поддерживает только самый новый SDK).

## Структура

```
let-meet/
├── docker-compose.yml           # PostgreSQL + FastAPI
├── docker-compose.override.yml  # dev-настройки (миграции при старте, hot-reload)
├── backend/                     # FastAPI + SQLAlchemy 2.0 (async) + Alembic
│   ├── app/
│   │   ├── main.py              # точка входа приложения
│   │   ├── core/config.py       # настройки через pydantic-settings
│   │   ├── db/                  # async engine, session, Base
│   │   ├── api/routes/          # роутеры (пока health)
│   │   └── models/              # SQLAlchemy-модели (подзадача 2)
│   ├── alembic/                 # миграции (async env.py)
│   ├── tests/                   # pytest
│   └── Dockerfile
└── mobile/                      # Expo (managed) + expo-router
    ├── app/                     # файловая навигация
    │   └── (tabs)/              # Встречи / Приглашения / Профиль
    └── src/
        ├── theme/               # дизайн-токены (цвета, типографика)
        └── api/                 # клиент к backend'у
```

## Быстрый старт (Docker)

```bash
cd let-meet
cp .env.example .env
docker compose up --build
```

- Backend: http://localhost:8000
- Swagger UI: http://localhost:8000/docs
- Проверка БД: http://localhost:8000/api/health/db

При старте backend автоматически выполняет `alembic upgrade head`
(см. `backend/entrypoint.sh`), затем поднимает uvicorn.

## Backend без Docker (локально)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL="postgresql+asyncpg://letsmeet:letsmeet_dev_password@localhost:5432/letsmeet"
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Требуется запущенный PostgreSQL (например, только сервис `db`:
`docker compose up -d db`).

### Тесты

```bash
pytest
```

## Mobile (Expo)

```bash
cd mobile
npm install
npx expo start
```

Используется npm (в репозитории один lock-файл — `package-lock.json`).

### Если при запуске появляется «The required package `expo-asset` cannot be found»

Это признак повреждённой/неполной установки зависимостей. Лечится переустановкой:

```bash
cd mobile
rm -rf node_modules package-lock.json   # Windows: rmdir /s /q node_modules
npm install
npx expo start
```

Также убедитесь, что команда выполняется в папке `mobile/`, а Node.js — версии 18+.

- Нажмите `w` — открыть в браузере (expo web). Локально web-версия ходит
  в `http://localhost:8000/api` (docker backend) напрямую.
- Отсканируйте QR в **Expo Go** (Android/iOS) — приложение откроется на устройстве.
  Адрес backend'а на реальном телефоне определяется **автоматически** из адреса
  dev-сервера Expo: телефон и компьютер в одной Wi-Fi сети — всё работает сразу,
  при условии, что backend слушает порт 8000 (в docker это так).
- Android-эмулятор: нажмите `a` (адрес `10.0.2.2:8000` подставляется сам).

Если адрес определился неверно (например, backend на другой машине) — на экране
входа раскройте «Адрес сервера» и введите его вручную
(например `http://192.168.1.5:8000/api`); адрес сохраняется между запусками.

## Доступ с устройств из разных сетей

HTTP-туннели (ngrok, cloudflared) **не используются** — они зависят от
сторонних сервисов, ссылки одноразовые, а ngrok в ряде стран заблокирован.
Рабочие способы:

### Вариант 1. Публикация через GitHub Pages + QR-код (рекомендуется)

Постоянная бесплатная публичная ссылка на web-версию:
`https://<username>.github.io/lets-meet/`. Backend бесплатно хостится на
Render.com с PostgreSQL. Полная пошаговая инструкция —
**[docs/DEPLOY-GITHUB.md](docs/DEPLOY-GITHUB.md)**:

1. Backend на Render.com (Neon.tech / Render PostgreSQL для БД).
2. Код — на GitHub (workflow `.github/workflows/deploy-web.yml` уже готов).
3. В репозитории задать переменную `API_URL` и включить Pages.
4. QR-код: `python scripts/make-qr.py https://<username>.github.io/lets-meet/ qr.png`.

Локальная проверка web-версии без публикации:

```bash
bash scripts/web-public.sh   # http://localhost:8000 (web + API на одном порту)
```

### Вариант 2. Tailscale (для Expo Go)

Tailscale создаёт виртуальную сеть (VPN) между вашими устройствами —
трафик идёт напрямую, порты сохраняются, ограничения провайдера не мешают.
Бесплатно для личного использования.

1. Установите Tailscale на компьютер и телефон, войдите в один аккаунт.
2. Узнайте IP компьютера в сети Tailscale: `tailscale ip -4` (вида `100.x.y.z`).
3. Запустите dev-сервер с этим адресом:
   ```bash
   # Linux/macOS
   REACT_NATIVE_PACKAGER_HOSTNAME=100.x.y.z npx expo start
   # Windows (PowerShell)
   $env:REACT_NATIVE_PACKAGER_HOSTNAME="100.x.y.z"; npx expo start
   ```
4. В Expo Go: «Enter URL manually» → `exp://100.x.y.z:8081`.
5. Адрес backend'а (`http://100.x.y.z:8000/api`) определится автоматически;
   при необходимости введите его в «Адрес сервера».

### Вариант 3. SSH-туннель к своему VPS

Если есть сервер с белым IP:

```bash
ssh -R 8081:localhost:8081 -R 8000:localhost:8000 user@vps.example.com
# на компьютере:
REACT_NATIVE_PACKAGER_HOSTNAME=vps.example.com npx expo start
# в Expo Go: exp://vps.example.com:8081
```

Обычные HTTP-туннели (ngrok, cloudflared, localtunnel) не подходят
именно для **Expo Go**: они отдают адрес на 443-м порту без возможности
указать порт dev-сервера, и манифест приложения собирается с неверными URL.
Для **web-версии** постоянное решение — GitHub Pages (Вариант 1).


## Полезные команды

| Команда | Что делает |
|---|---|
| `docker compose up` | поднять db + backend (dev, с миграциями) |
| `docker compose exec backend alembic revision --autogenerate -m "..."` | сгенерировать миграцию |
| `docker compose exec backend alembic upgrade head` | применить миграции вручную |
| `docker compose down -v` | остановить и удалить данные БД |

## Дорожная карта подзадач

1. [x] Каркас: монорепо, Docker Compose, Alembic, заготовка RN
2. [x] Схема БД и модели
3. [x] Авторизация (backend + экраны входа)
4. [x] UI-кит и навигация
5. [x] Список встреч (backend + экран)
6. [x] Создание встречи
7. [x] Детали встречи: голосование за место
8. [x] Детали встречи: голосование за время
9. [x] Финализация и экран «Встреча назначена»
10. [x] Приглашения (экран + логика)
11. [ ] Профиль
12. [ ] Полировка: пустые состояния, ошибки, загрузка, тесты
