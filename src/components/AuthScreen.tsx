import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function AuthScreen() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { data, error } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.href.split('#')[0] } })
    setBusy(false)
    if (error) setMsg({ text: error.message, bad: true })
    else if (mode === 'up' && !data.session) setMsg({ text: 'Готово. Подтвердите адрес по ссылке из письма, затем войдите.' })
  }

  async function reset() {
    if (!email) return setMsg({ text: 'Введите email, чтобы получить ссылку для сброса пароля.', bad: true })
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split('#')[0] })
    setMsg(error ? { text: error.message, bad: true } : { text: 'Ссылка для сброса пароля отправлена на почту.' })
  }

  return (
    <main className="auth">
      <div>
        <h1>Учёт капитала</h1>
        <p className="lead">Активы, долги и чистый капитал по месяцам. Данные хранятся в вашей защищённой базе — каждый видит только своё.</p>
      </div>
      <form className="card" onSubmit={submit}>
        <div className="seg" role="tablist">
          <button type="button" aria-pressed={mode === 'in'} onClick={() => setMode('in')}>Вход</button>
          <button type="button" aria-pressed={mode === 'up'} onClick={() => setMode('up')}>Регистрация</button>
        </div>
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Пароль<input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {msg && <p className={msg.bad ? 'warn' : 'note'} role="status">{msg.text}</p>}
        <button className="pri" disabled={busy}>{busy ? 'Подождите…' : mode === 'in' ? 'Войти' : 'Создать аккаунт'}</button>
        {mode === 'in' && <button type="button" className="link" onClick={reset}>Забыли пароль?</button>}
      </form>
    </main>
  )
}
