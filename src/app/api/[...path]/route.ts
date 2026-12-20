import { spawn } from 'child_process'

const BACKEND_URL = 'http://127.0.0.1:8000'

/**
 * Self-healing: если бэкенд не отвечает, запускаем скрипт восстановления
 * (detached-процесс) и повторяем запрос. Первый запрос при этом получит 502
 * с заголовком Retry-After, следующий — уже нормальный ответ.
 */
let healing = false
let lastHealAt = 0

function triggerHeal() {
  const now = Date.now()
  if (healing || now - lastHealAt < 15_000) return
  healing = true
  lastHealAt = now
  try {
    const child = spawn('bash', ['/home/z/backend-heal.sh'], {
      detached: true,
      stdio: 'ignore',
    })
    child.unref()
  } catch {
    // best effort
  } finally {
    setTimeout(() => {
      healing = false
    }, 15_000)
  }
}

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  const incoming = new URL(request.url)
  const target = `${BACKEND_URL}/api/${path.join('/')}${incoming.search}`

  const headers = new Headers()
  for (const key of ['content-type', 'authorization', 'accept']) {
    const value = request.headers.get(key)
    if (value) headers.set(key, value)
  }

  const method = request.method
  const hasBody = method !== 'GET' && method !== 'HEAD'

  try {
    let response: Response
    try {
      response = await fetch(target, {
        method,
        headers,
        body: hasBody ? await request.arrayBuffer() : undefined,
        cache: 'no-store',
      })
    } catch {
      // Бэкенд недоступен — пробуем восстановить его и повторить один раз.
      triggerHeal()
      await new Promise((r) => setTimeout(r, 8000))
      response = await fetch(target, {
        method,
        headers,
        body: hasBody ? await request.arrayBuffer() : undefined,
        cache: 'no-store',
      })
    }

    const responseHeaders = new Headers()
    const contentType = response.headers.get('content-type')
    if (contentType) responseHeaders.set('content-type', contentType)

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    })
  } catch {
    triggerHeal()
    return Response.json(
      { detail: 'Backend is warming up, try again in a few seconds' },
      { status: 502, headers: { 'Retry-After': '5' } },
    )
  }
}

export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
