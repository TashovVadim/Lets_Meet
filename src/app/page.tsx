'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Download, MapPin, Clock, CheckCircle2, Send, Loader2, Server, Smartphone, PackageCheck } from 'lucide-react'

const BRAND = '#F0604F'

function LogoMark() {
  return (
    <div
      aria-hidden
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-md"
      style={{ background: BRAND }}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3.5 2" />
      </svg>
    </div>
  )
}

export default function Home() {
  const [apkReady, setApkReady] = useState<boolean | null>(null)
  const [apkSize, setApkSize] = useState<string>('')

  useEffect(() => {
    fetch('/lets-meet.apk', { method: 'HEAD' })
      .then((r) => {
        setApkReady(r.ok)
        const len = Number(r.headers.get('content-length') || 0)
        if (len > 0) setApkSize(`${(len / (1024 * 1024)).toFixed(0)} МБ`)
      })
      .catch(() => setApkReady(false))
  }, [])

  const features = [
    {
      icon: MapPin,
      title: 'Голосование за место',
      description: 'Участники предлагают варианты и голосуют за лучшую площадку встречи.',
    },
    {
      icon: Clock,
      title: 'Голосование за время',
      description: 'Каждый отмечает удобные слоты — приложение найдёт общее окно.',
    },
    {
      icon: CheckCircle2,
      title: 'Финальное подтверждение',
      description: 'Организатор фиксирует место и время, все получают итог встречи.',
    },
    {
      icon: Send,
      title: 'Приглашения',
      description: 'Делитесь ссылкой на встречу — новые участники подключаются в один тап.',
    },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-[#FDF8F5] text-foreground">
      <header className="border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <LogoMark />
          <div className="min-w-0">
            <p className="truncate text-base font-bold leading-tight">Let&apos;s Meet</p>
            <p className="truncate text-xs text-muted-foreground">Планирование встреч с голосованием</p>
          </div>
          <Badge variant="secondary" className="ml-auto hidden sm:inline-flex">
            v0.1.0 · Android
          </Badge>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero */}
        <section className="text-center">
          <div className="mx-auto mb-6 w-fit">
            <LogoMark />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Let&apos;s Meet — встречу спланируем вместе
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground sm:text-lg">
            Приложение для планирования встреч: участники голосуют за место и время,
            а организатор подтверждает финальный вариант.
          </p>

          <div className="mt-8">
            {apkReady === null && (
              <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Проверка наличия сборки…
              </div>
            )}

            {apkReady === false && (
              <Card className="mx-auto max-w-md border-dashed">
                <CardContent className="p-6 text-sm text-muted-foreground">
                  APK пересобирается после сброса окружения. Зайдите сюда через несколько минут.
                </CardContent>
              </Card>
            )}

            {apkReady === true && (
              <>
                <Button
                  asChild
                  size="lg"
                  className="h-14 px-8 text-base font-bold shadow-lg transition-transform hover:scale-[1.02]"
                  style={{ background: BRAND }}
                >
                  <a href="/lets-meet.apk" download>
                    <Download className="mr-2 h-5 w-5" aria-hidden />
                    Скачать APK{apkSize ? ` (${apkSize})` : ''}
                  </a>
                </Button>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline" className="gap-1">
                    <PackageCheck className="h-3 w-3" aria-hidden />
                    Подписано release-ключом
                  </Badge>
                  <Badge variant="outline">Android 6.0+</Badge>
                  <Badge variant="outline">arm64-v8a / armeabi-v7a</Badge>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Features */}
        <section aria-label="Возможности приложения" className="mt-12">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <Card key={f.title} className="transition-shadow hover:shadow-md">
                <CardHeader className="pb-2">
                  <div
                    className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: '#FDEBE7', color: BRAND }}
                  >
                    <f.icon className="h-5 w-5" aria-hidden />
                  </div>
                  <CardTitle className="text-base">{f.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed">{f.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Setup instructions */}
        <section aria-label="Как подключиться" className="mt-10">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Server className="h-5 w-5" style={{ color: BRAND }} aria-hidden />
                Как подключить приложение к серверу
              </CardTitle>
              <CardDescription>
                По умолчанию приложение обращается к <code className="rounded bg-muted px-1 py-0.5 text-xs">10.0.2.2:8000</code> (эмулятор Android).
                На реальном устройстве укажите адрес сервера вручную.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed">
                <li>Установите APK по кнопке выше и откройте приложение.</li>
                <li>
                  На экране входа раскройте блок{' '}
                  <span className="font-semibold">«Адрес сервера»</span>.
                </li>
                <li>
                  Введите адрес бэкенда, например{' '}
                  <code className="rounded bg-muted px-1 py-0.5 text-xs">http://192.168.1.100:8000/api</code>, и нажмите{' '}
                  <span className="font-semibold">«Сохранить»</span>.
                </li>
                <li>Войдите под своей учётной записью или зарегистрируйтесь.</li>
              </ol>
              <Separator className="my-4" />
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Тестовые аккаунты доступны в демонстрационной базе (например, Маша / пароль из seed-данных).
                  Docker-запуск бэкенда: <code className="rounded bg-muted px-1 py-0.5">docker compose up</code>.
                </span>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="mt-auto border-t bg-background pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>Let&apos;s Meet · React Native (Expo) + FastAPI + PostgreSQL</p>
          <p>Версия 0.1.0 · сборка для Android</p>
        </div>
      </footer>
    </div>
  )
}
