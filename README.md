
```
lets_meet
├─ .zscripts
│  ├─ database-runtime-build.sh
│  ├─ dev.pid
│  ├─ dev.sh
│  ├─ mini-services-build.sh
│  ├─ mini-services-install.sh
│  ├─ mini-services-start.sh
│  ├─ python-runtime-build.sh
│  └─ start.sh
├─ backend-watchdog.sh
├─ bun.lock
├─ Caddyfile
├─ components.json
├─ db
├─ download
│  └─ README.md
├─ eslint.config.mjs
├─ examples
│  └─ websocket
│     ├─ frontend.tsx
│     └─ server.ts
├─ let-meet
│  ├─ backend
│  │  ├─ alembic
│  │  │  ├─ env.py
│  │  │  ├─ script.py.mako
│  │  │  └─ versions
│  │  │     ├─ 2026_11_16_0001_skeleton.py
│  │  │     ├─ 2026_11_16_0002_schema.py
│  │  │     └─ 2026_11_16_0003_auth.py
│  │  ├─ alembic.ini
│  │  ├─ app
│  │  │  ├─ api
│  │  │  │  ├─ deps.py
│  │  │  │  ├─ routes
│  │  │  │  │  ├─ auth.py
│  │  │  │  │  ├─ geocode.py
│  │  │  │  │  ├─ health.py
│  │  │  │  │  ├─ meetings.py
│  │  │  │  │  ├─ users.py
│  │  │  │  │  └─ __init__.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ core
│  │  │  │  ├─ config.py
│  │  │  │  ├─ security.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ db
│  │  │  │  ├─ base.py
│  │  │  │  ├─ session.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ main.py
│  │  │  ├─ models
│  │  │  │  ├─ enums.py
│  │  │  │  ├─ invitation.py
│  │  │  │  ├─ meeting.py
│  │  │  │  ├─ place.py
│  │  │  │  ├─ time.py
│  │  │  │  ├─ user.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ schemas
│  │  │  │  ├─ auth.py
│  │  │  │  ├─ invitation.py
│  │  │  │  ├─ meeting.py
│  │  │  │  ├─ user.py
│  │  │  │  └─ __init__.py
│  │  │  └─ __init__.py
│  │  ├─ Dockerfile
│  │  ├─ entrypoint.sh
│  │  ├─ requirements.txt
│  │  └─ scripts
│  │     └─ seed_demo.py
│  ├─ docker-compose.override.yml
│  ├─ docker-compose.yml
│  ├─ docs
│  │  └─ DEPLOY-GITHUB.md
│  ├─ e2e
│  │  ├─ serve.py
│  │  └─ up.sh
│  ├─ mobile
│  │  ├─ android
│  │  │  ├─ app
│  │  │  │  ├─ debug.keystore
│  │  │  │  ├─ proguard-rules.pro
│  │  │  │  └─ src
│  │  │  │     ├─ debug
│  │  │  │     │  └─ AndroidManifest.xml
│  │  │  │     └─ main
│  │  │  │        ├─ AndroidManifest.xml
│  │  │  │        ├─ java
│  │  │  │        │  └─ com
│  │  │  │        │     └─ letsmeet
│  │  │  │        │        └─ app
│  │  │  │        │           ├─ MainActivity.kt
│  │  │  │        │           └─ MainApplication.kt
│  │  │  │        └─ res
│  │  │  │           ├─ drawable
│  │  │  │           │  ├─ ic_launcher_background.xml
│  │  │  │           │  └─ rn_edit_text_material.xml
│  │  │  │           ├─ drawable-hdpi
│  │  │  │           │  └─ splashscreen_logo.png
│  │  │  │           ├─ drawable-mdpi
│  │  │  │           │  └─ splashscreen_logo.png
│  │  │  │           ├─ drawable-xhdpi
│  │  │  │           │  └─ splashscreen_logo.png
│  │  │  │           ├─ drawable-xxhdpi
│  │  │  │           │  └─ splashscreen_logo.png
│  │  │  │           ├─ drawable-xxxhdpi
│  │  │  │           │  └─ splashscreen_logo.png
│  │  │  │           ├─ mipmap-anydpi-v26
│  │  │  │           │  ├─ ic_launcher.xml
│  │  │  │           │  └─ ic_launcher_round.xml
│  │  │  │           ├─ mipmap-hdpi
│  │  │  │           │  ├─ ic_launcher.webp
│  │  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │  │           │  └─ ic_launcher_round.webp
│  │  │  │           ├─ mipmap-mdpi
│  │  │  │           │  ├─ ic_launcher.webp
│  │  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │  │           │  └─ ic_launcher_round.webp
│  │  │  │           ├─ mipmap-xhdpi
│  │  │  │           │  ├─ ic_launcher.webp
│  │  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │  │           │  └─ ic_launcher_round.webp
│  │  │  │           ├─ mipmap-xxhdpi
│  │  │  │           │  ├─ ic_launcher.webp
│  │  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │  │           │  └─ ic_launcher_round.webp
│  │  │  │           ├─ mipmap-xxxhdpi
│  │  │  │           │  ├─ ic_launcher.webp
│  │  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │  │           │  └─ ic_launcher_round.webp
│  │  │  │           ├─ values
│  │  │  │           │  ├─ colors.xml
│  │  │  │           │  ├─ strings.xml
│  │  │  │           │  └─ styles.xml
│  │  │  │           └─ values-night
│  │  │  │              └─ colors.xml
│  │  │  ├─ gradle
│  │  │  │  └─ wrapper
│  │  │  │     ├─ gradle-wrapper.jar
│  │  │  │     └─ gradle-wrapper.properties
│  │  │  ├─ gradle.properties
│  │  │  ├─ gradlew
│  │  │  ├─ gradlew.bat
│  │  │  └─ settings.gradle
│  │  ├─ app
│  │  │  ├─ (auth)
│  │  │  │  ├─ login.tsx
│  │  │  │  ├─ register.tsx
│  │  │  │  └─ _layout.tsx
│  │  │  ├─ (tabs)
│  │  │  │  ├─ index.tsx
│  │  │  │  ├─ invitations.tsx
│  │  │  │  ├─ profile.tsx
│  │  │  │  └─ _layout.tsx
│  │  │  ├─ create.tsx
│  │  │  ├─ meeting
│  │  │  │  └─ [id].tsx
│  │  │  └─ _layout.tsx
│  │  ├─ app.json
│  │  ├─ assets
│  │  │  ├─ adaptive-icon.png
│  │  │  ├─ favicon.png
│  │  │  ├─ icon-raw.png
│  │  │  ├─ icon.png
│  │  │  ├─ logo-mark.png
│  │  │  └─ splash-icon.png
│  │  ├─ babel.config.js
│  │  ├─ letsmeet-release.keystore
│  │  ├─ package-lock.json
│  │  ├─ package.json
│  │  ├─ src
│  │  │  ├─ api
│  │  │  │  ├─ auth.ts
│  │  │  │  ├─ client.ts
│  │  │  │  ├─ config.ts
│  │  │  │  ├─ geocode.ts
│  │  │  │  ├─ meetings.ts
│  │  │  │  └─ users.ts
│  │  │  ├─ auth
│  │  │  │  ├─ AuthProvider.tsx
│  │  │  │  └─ sessionStorage.ts
│  │  │  ├─ components
│  │  │  │  ├─ AvatarStack.tsx
│  │  │  │  ├─ Card.tsx
│  │  │  │  ├─ Checkbox.tsx
│  │  │  │  ├─ DatePill.tsx
│  │  │  │  ├─ EmptyState.tsx
│  │  │  │  ├─ IconButton.tsx
│  │  │  │  ├─ index.ts
│  │  │  │  ├─ MeetingCard.tsx
│  │  │  │  ├─ OptionRow.tsx
│  │  │  │  ├─ ParticipantsCard.tsx
│  │  │  │  ├─ PlaceMapPicker.tsx
│  │  │  │  ├─ ProgressBar.tsx
│  │  │  │  ├─ ScreenTitle.tsx
│  │  │  │  ├─ SegmentedTabs.tsx
│  │  │  │  ├─ Skeleton.tsx
│  │  │  │  ├─ StatusBadge.tsx
│  │  │  │  ├─ ui.tsx
│  │  │  │  └─ YandexMapView.tsx
│  │  │  ├─ lib
│  │  │  │  └─ datetime.ts
│  │  │  ├─ store
│  │  │  │  └─ invitationsBadge.ts
│  │  │  └─ theme
│  │  │     └─ tokens.ts
│  │  └─ tsconfig.json
│  ├─ README.md
│  └─ scripts
│     ├─ backend-watchdog.sh
│     ├─ make-qr.py
│     ├─ rebuild-apk.sh
│     └─ web-public.sh
├─ mini-services
├─ next.config.ts
├─ package-lock.json
├─ package.json
├─ postcss.config.mjs
├─ prisma
│  └─ schema.prisma
├─ public
│  ├─ logo.svg
│  └─ robots.txt
├─ src
│  ├─ app
│  │  ├─ api
│  │  │  ├─ route.ts
│  │  │  └─ [...path]
│  │  │     └─ route.ts
│  │  ├─ api-heal
│  │  │  └─ route.ts
│  │  ├─ globals.css
│  │  ├─ layout.tsx
│  │  └─ page.tsx
│  ├─ components
│  │  └─ ui
│  │     ├─ accordion.tsx
│  │     ├─ alert-dialog.tsx
│  │     ├─ alert.tsx
│  │     ├─ aspect-ratio.tsx
│  │     ├─ avatar.tsx
│  │     ├─ badge.tsx
│  │     ├─ breadcrumb.tsx
│  │     ├─ button.tsx
│  │     ├─ calendar.tsx
│  │     ├─ card.tsx
│  │     ├─ carousel.tsx
│  │     ├─ chart.tsx
│  │     ├─ checkbox.tsx
│  │     ├─ collapsible.tsx
│  │     ├─ command.tsx
│  │     ├─ context-menu.tsx
│  │     ├─ dialog.tsx
│  │     ├─ drawer.tsx
│  │     ├─ dropdown-menu.tsx
│  │     ├─ form.tsx
│  │     ├─ hover-card.tsx
│  │     ├─ input-otp.tsx
│  │     ├─ input.tsx
│  │     ├─ label.tsx
│  │     ├─ menubar.tsx
│  │     ├─ navigation-menu.tsx
│  │     ├─ pagination.tsx
│  │     ├─ popover.tsx
│  │     ├─ progress.tsx
│  │     ├─ radio-group.tsx
│  │     ├─ resizable.tsx
│  │     ├─ scroll-area.tsx
│  │     ├─ select.tsx
│  │     ├─ separator.tsx
│  │     ├─ sheet.tsx
│  │     ├─ sidebar.tsx
│  │     ├─ skeleton.tsx
│  │     ├─ slider.tsx
│  │     ├─ sonner.tsx
│  │     ├─ switch.tsx
│  │     ├─ table.tsx
│  │     ├─ tabs.tsx
│  │     ├─ textarea.tsx
│  │     ├─ toast.tsx
│  │     ├─ toaster.tsx
│  │     ├─ toggle-group.tsx
│  │     ├─ toggle.tsx
│  │     └─ tooltip.tsx
│  ├─ hooks
│  │  ├─ use-mobile.ts
│  │  └─ use-toast.ts
│  └─ lib
│     ├─ db.ts
│     └─ utils.ts
├─ tailwind.config.ts
├─ tool-results
│  ├─ bash_1796629712062_d1b001ceb601.txt
│  ├─ read_1796143266079_533b594db28c.txt
│  └─ read_1796143269464_00e571002c86.txt
├─ tsconfig.json
└─ upload
   ├─ pasted_image_1796143244390.png
   ├─ photo_2026-11-09_00-31-06.jpg
   ├─ photo_2026-11-09_00-31-110.jpg
   ├─ photo_2026-11-14_21-21-24 2.jpg
   ├─ photo_2026-11-14_21-21-24.jpg
   ├─ photo_2026-11-14_21-21-33.jpg
   ├─ photo_2026-11-14_21-21-34.jpg
   ├─ photo_2026-11-14_21-22-13.jpg
   ├─ photo_2026-11-16_17-40-09.jpg
   ├─ photo_2026-11-16_17-40-12.jpg
   ├─ photo_2026-11-16_17-41-10.jpg
   └─ photo_2026-11-16_17-41-11.jpg

```