import { AuthScreen } from './components/AuthScreen'
import { Dashboard } from './components/Dashboard'
import { useAuth } from './hooks/useAuth'
import { isConfigured } from './lib/supabase'

export default function App() {
  const { session, ready } = useAuth()

  if (!isConfigured)
    return (
      <main className="wrap center">
        <h1>Учёт капитала</h1>
        <p className="warn">Не заданы переменные VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY.</p>
        <p className="note">Скопируйте .env.example в .env.local и вставьте данные своего проекта Supabase (см. README).</p>
      </main>
    )
  if (!ready) return <main className="wrap center note">Загрузка…</main>
  return session ? <Dashboard key={session.user.id} session={session} /> : <AuthScreen />
}
