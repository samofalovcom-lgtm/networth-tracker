import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Icon, type IconName } from './Icon'

const FEATURES: [IconName, string][] = [
  ['wallet', 'Активы и долги в любых валютах'],
  ['up', 'История капитала по месяцам и график роста'],
  ['card', 'Структура: где лежат деньги и сколько вы должны'],
]

export function AuthScreen() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const redirect = window.location.href.split('#')[0]

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { data, error } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
    setBusy(false)
    if (error) setMsg({ text: error.message === 'Invalid login credentials' ? 'Неверный email или пароль' : error.message, bad: true })
    else if (mode === 'up' && !data.session) setMsg({ text: 'Аккаунт создан. Подтвердите email по ссылке из письма, затем войдите.' })
  }

  async function reset() {
    if (!email) return setMsg({ text: 'Введите email, и мы пришлём ссылку для сброса пароля.', bad: true })
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirect })
    setMsg(error ? { text: error.message, bad: true } : { text: 'Ссылка для сброса пароля отправлена на почту.' })
  }

  return (
    <main className="auth" id="main">
      <div>
        <div className="brand"><span className="brand-mark"><Icon name="logo" /></span>Учёт капитала</div>
        <h1 style={{ marginTop: 24 }}>Сколько вы на самом деле стоите — в одной цифре</h1>
        <p className="lead">Запишите, где лежат деньги и какие есть долги, а приложение посчитает чистый капитал и покажет, как он меняется.</p>
        <ul className="features">
          {FEATURES.map(([ic, t]) => (
            <li key={t}><span className="stat-ic"><Icon name={ic} size={16} /></span>{t}</li>
          ))}
        </ul>
      </div>
      <form className="card" onSubmit={submit} noValidate={false}>
        <div className="seg full" role="tablist" aria-label="Вход или регистрация">
          <button type="button" role="tab" aria-selected={mode === 'in'} onClick={() => { setMode('in'); setMsg(null) }}>Вход</button>
          <button type="button" role="tab" aria-selected={mode === 'up'} onClick={() => { setMode('up'); setMsg(null) }}>Регистрация</button>
        </div>
        <label>Email
          <input type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>Пароль
          <input type="password" name="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" />
          {mode === 'up' && <span className="hint" id="pw-hint">Не короче 8 символов</span>}
        </label>
        {msg && <p className={msg.bad ? 'notice bad' : 'notice'} role="alert">{msg.text}</p>}
        <button className="primary" disabled={busy} aria-busy={busy}>
          {busy ? 'Подождите…' : mode === 'in' ? 'Войти' : 'Создать аккаунт'}
        </button>
        {mode === 'in' && <p style={{ margin: '16px 0 0', textAlign: 'center' }}><button type="button" className="link" onClick={reset}>Забыли пароль?</button></p>}
      </form>
    </main>
  )
}
