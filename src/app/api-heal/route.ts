import { spawn } from 'child_process'

/**
 * API self-heal endpoint.
 *
 * Запросы /api/* проксируются через rewrite в next.config.ts, поэтому при
 * падении бэкенда Next вернёт 500 без какой-либо логики. Клиент при сетевой
 * ошибке обращается сюда: этот роут запускает скрипт восстановления бэкенда
 * (detached-процесс) и ждёт, пока /api/ping ответит.
 *
 * Не попадает под rewrite /api/:path*, потому что путь /api-heal.
 */

const BACKEND_URL = 'http://127.0.0.1:8000'

let healing = false

export const dynamic = 'force-dynamic'

export async function GET() {
  // Запускаем скрипт восстановления (идемпотентен: если бэкенд жив, выйдет сразу).
  if (!healing) {
    healing = true
    setTimeout(() => {
      healing = false
    }, 20_000)
    try {
      const child = spawn('bash', ['/home/z/backend-heal.sh'], {
        detached: true,
        stdio: 'ignore',
      })
      child.unref()
    } catch {
      // best effort
    }
  }

  // Ждём подъёма до 20 секунд.
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${BACKEND_URL}/api/ping`, { cache: 'no-store' })
      if (r.ok) {
        return Response.json({ status: 'ok' })
      }
    } catch {
      // ещё не поднялся
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  return Response.json({ status: 'backend still down' }, { status: 503 })
}

export const POST = GET
