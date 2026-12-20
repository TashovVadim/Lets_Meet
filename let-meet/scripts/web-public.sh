#!/usr/bin/env bash
# Публичная web-версия Let's Meet одним портом.
#
# Экспортирует web-сборку и запускает backend так, чтобы он раздавал
# и веб-приложение, и API на :8000 (один origin — авторизация работает
# из коробки). Для ПОСТОЯННОГО публичного доступа используйте GitHub Pages:
# см. docs/DEPLOY-GITHUB.md (туннели ngrok/cloudflared больше не применяются).
#
# Использование:
#   bash scripts/web-public.sh            # локально на http://localhost:8000
set -euo pipefail

cd "$(dirname "$0")/.."

echo "==> 1/3 Экспорт web-сборки (mobile/dist)"
( cd mobile && EXPO_PUBLIC_API_URL=/api npx expo export --platform web )

if [ ! -f "mobile/dist/index.html" ]; then
  echo "!! Ошибка: после экспорта нет mobile/dist/index.html."
  echo "   Экспорт завершился с ошибкой. Перепроверьте зависимости (cd mobile && npm install)"
  echo "   и версию Node (node --version, должно быть >= 18), затем запустите экспорт вручную:"
  echo "     cd mobile && npx expo export --platform web"
  echo "   и пришлите вывод ошибки."
  exit 1
fi
echo "    Сборка готова: mobile/dist/index.html"

echo "==> 2/3 Запуск backend :8000 c web-сборкой на том же origin"
(
  cd backend
  DATABASE_URL="sqlite+aiosqlite:///./verify.db" \
  E2E_STATIC_DIR="$(pwd)/../mobile/dist" \
  nohup python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 \
    >/tmp/letsmeet-web-public.log 2>&1 &
)
sleep 3
if curl -sf http://localhost:8000/api/ping >/dev/null; then
  echo "    API:   http://localhost:8000/api/ping ok"
else
  echo "!! API не отвечает. Лог backend:"
  tail -n 30 /tmp/letsmeet-web-public.log
  exit 1
fi
if curl -sf http://localhost:8000/ >/dev/null; then
  echo "    Web:   http://localhost:8000/ ok"
else
  echo "!! Главная страница http://localhost:8000/ не отдаётся."
  echo "   Проверьте, что mobile/dist существует и содержит index.html."
  tail -n 20 /tmp/letsmeet-web-public.log
  exit 1
fi

echo "==> 3/3 Готово: web-версия + API на http://localhost:8000"

if [ "${1:-}" = "--tunnel" ]; then
  echo "!! Режим --tunnel удалён: туннели ngrok/cloudflared больше не используются."
  echo "   Публичная версия публикуется через GitHub Pages (постоянная ссылка + QR-код):"
  echo "     см. docs/DEPLOY-GITHUB.md"
  exit 1
fi

echo "    Постоянная публичная версия: GitHub Pages — см. docs/DEPLOY-GITHUB.md"
