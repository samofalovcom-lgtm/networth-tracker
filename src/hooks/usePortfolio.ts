import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as api from '../lib/api'
import { monthKey, totals } from '../lib/money'
import { DEFAULT_SETTINGS, type Account, type Settings, type Snapshot } from '../lib/types'

type Status = 'loading' | 'ready' | 'error'

/**
 * Holds the signed-in user's accounts, monthly snapshots and settings.
 * Changes are applied on screen at once and written to Supabase; on a failed
 * write the data is reloaded from the server so the screen never lies.
 */
export function usePortfolio(userId: string) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(0)
  const [hasInstitution, setHasInstitution] = useState(true)
  const dirty = useRef(false)

  const reload = useCallback(async () => {
    try {
      const d = await api.loadAll()
      setAccounts(d.accounts)
      setSnapshots(d.snapshots)
      setHasInstitution(d.hasInstitution)
      setSettings(d.settings ? { ...d.settings, rates: { ...d.settings.rates } } : DEFAULT_SETTINGS)
      setStatus('ready')
    } catch (e) {
      setError((e as Error).message)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    reload()
  }, [userId, reload])

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      setSaving((n) => n + 1)
      try {
        await fn()
        setError(null)
      } catch (e) {
        setError(`Не удалось сохранить: ${(e as Error).message}`)
        await reload()
      } finally {
        setSaving((n) => n - 1)
      }
    },
    [reload],
  )

  const t = useMemo(() => totals(accounts, settings), [accounts, settings])

  // Keep this month's snapshot in step with current balances.
  useEffect(() => {
    if (status !== 'ready' || !dirty.current) return
    const id = setTimeout(() => {
      dirty.current = false
      const month = monthKey()
      const snap: Snapshot = {
        month,
        assets: Math.round(Math.max(0, t.assets)),
        liabilities: Math.round(Math.max(0, t.liabilities)),
        currency: settings.base_currency,
        is_manual: false,
      }
      const cur = snapshots.find((s) => s.month === month)
      if (cur && cur.assets === snap.assets && cur.liabilities === snap.liabilities && cur.currency === snap.currency) return
      if (!cur && accounts.length === 0) return
      setSnapshots((list) => [...list.filter((s) => s.month !== month), snap].sort((a, b) => a.month.localeCompare(b.month)))
      run(() => api.upsertSnapshot(snap))
    }, 800)
    return () => clearTimeout(id)
  }, [t, settings.base_currency, status, snapshots, accounts.length, run])

  const touch = () => {
    dirty.current = true
  }

  const addAccount = (a: Omit<Account, 'id'>) =>
    run(async () => {
      const row = await api.createAccount(a)
      touch()
      setAccounts((l) => [...l, row])
    })

  const editAccount = (id: string, patch: Partial<Omit<Account, 'id'>>) => {
    touch()
    setAccounts((l) => l.map((a) => (a.id === id ? { ...a, ...patch } : a)))
    return run(() => api.updateAccount(id, patch))
  }

  const removeAccount = (a: Account) => {
    touch()
    setAccounts((l) => l.filter((x) => x.id !== a.id))
    return run(() => api.deleteAccount(a.id))
  }

  const restoreAccount = (a: Account) => {
    touch()
    setAccounts((l) => [...l, a])
    return run(() => api.restoreAccount(a))
  }

  const putSnapshot = (s: Snapshot) => {
    setSnapshots((l) => [...l.filter((x) => x.month !== s.month), s].sort((a, b) => a.month.localeCompare(b.month)))
    return run(() => api.upsertSnapshot(s))
  }

  const removeSnapshot = (month: string) => {
    setSnapshots((l) => l.filter((x) => x.month !== month))
    return run(() => api.deleteSnapshot(month))
  }

  const renameInstitution = (from: string | null, to: string | null) => {
    setAccounts((l) => l.map((a) => ((a.institution ?? null) === from ? { ...a, institution: to } : a)))
    return run(() => api.renameInstitution(from, to))
  }

  const updateSettings = (s: Settings) => {
    touch()
    setSettings(s)
    return run(() => api.saveSettings(s))
  }

  return {
    accounts, snapshots, settings, totals: t, status, error, saving: saving > 0, hasInstitution,
    addAccount, editAccount, removeAccount, restoreAccount, putSnapshot, removeSnapshot, updateSettings, renameInstitution,
    reload, clearError: () => setError(null),
  }
}

export type Portfolio = ReturnType<typeof usePortfolio>
