# Учёт капитала (Net Worth Tracker)

Веб-приложение для учёта личного капитала: активы и долги в разных валютах, чистый капитал, его история по месяцам и структура по категориям.

- **Фронтенд:** React 19 + TypeScript + Vite
- **Бэкенд:** [Supabase](https://supabase.com): Postgres, регистрация и вход по email, Row Level Security (каждый пользователь видит только свои данные)
- **Хостинг:** GitHub Pages; сборка и деплой через GitHub Actions при каждом push в `main`

## Возможности

- Счета-активы (карты, вклады, инвестиции, недвижимость, авто, крипта) и долги (ипотека, кредиты, кредитки)
- Любая валюта у каждого счёта, пересчёт в основную валюту по курсам, которые вы задаёте сами
- Снимок текущего месяца сохраняется автоматически при изменении балансов; прошлые месяцы можно внести вручную
- График капитала, изменение за месяц и за 12 месяцев, структура активов и долгов
- Отмена удаления, экспорт в CSV (копируется в буфер обмена)

## Структура

```
supabase/migrations/   SQL-схема: таблицы, триггеры, политики RLS
src/lib/               клиент Supabase, API, расчёты и форматирование (+ тесты)
src/hooks/             useAuth (сессия), usePortfolio (данные и сохранение)
src/components/        экраны и диалоги
.github/workflows/     сборка и деплой на GitHub Pages
```

### Схема базы данных

| Таблица | Что хранит |
|---|---|
| `accounts` | счета: название, актив/долг, категория, валюта, баланс |
| `snapshots` | итоги по месяцам (активы, долги, валюта); ключ — пользователь + месяц |
| `user_settings` | основная валюта и курсы валют |

На всех таблицах включён RLS: чтение и запись разрешены, только если `user_id = auth.uid()`.

## Запуск

### 1. Создайте проект Supabase

1. Зарегистрируйтесь на [supabase.com](https://supabase.com) и создайте проект (бесплатного тарифа хватает).
2. Откройте **SQL Editor**, вставьте содержимое `supabase/migrations/20261215000000_init.sql` и нажмите **Run**.
   Или через CLI: `supabase link --project-ref <ref>` и `supabase db push`.
3. В **Project Settings → API** скопируйте **Project URL** и **anon / publishable key**.

### 2. Локально

```bash
cp .env.example .env.local   # вставьте URL и ключ
npm install
npm run dev
```

Проверки: `npm test`, `npm run typecheck`, `npm run build`.

### 3. Деплой на GitHub Pages

1. В репозитории: **Settings → Pages → Source: GitHub Actions**.
2. **Settings → Secrets and variables → Actions → Variables**: добавьте `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY`.
   Anon-ключ предназначен для браузера и не секретный: данные защищает RLS. Никогда не используйте здесь `service_role`-ключ.
3. Сделайте push в `main` (или запустите workflow вручную во вкладке **Actions**). Сайт появится по адресу `https://<логин>.github.io/<репозиторий>/`.
4. В Supabase: **Authentication → URL Configuration** укажите этот адрес в **Site URL** и **Redirect URLs**, чтобы ссылки из писем (подтверждение, сброс пароля) вели на сайт.

Если не нужно подтверждать email при регистрации, отключите **Authentication → Providers → Email → Confirm email**.

## Лицензия

MIT
