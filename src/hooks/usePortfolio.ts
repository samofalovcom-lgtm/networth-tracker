import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as api from '../lib/api'
import { cleanTags, normalizeCatalog, planMergeIntoPlaces } from '../lib/catalog'
import { monthKey, totals } from '../lib/money'
import { DEFAULT_SETTINGS, type Account, type Catalog, type CategoryDef, type LegacyCatalog, type Settings, type Snapshot } from '../lib/types'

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
  const [schema, setSchema] = useState<api.Schema>({ institution: true, tags: true, catalog: true })
  const [stored, setStored] = useState<Catalog | LegacyCatalog | null>(null)
  const localKey = `nw-catalog-${userId}`
  const dirty = useRef(false)

  const reload = useCallback(async () => {
    try {
      const d = await api.loadAll()
      setAccounts(d.accounts)
      setSnapshots(d.snapshots)
      setSchema(d.schema)
      let cat = d.catalog
      if (!d.schema.catalog) {
        try { cat = JSON.parse(localStorage.getItem(localKey) ?? 'null') } catch { cat = null }
      }
      setStored(cat)
      setSettings(d.settings ? { ...d.settings, rates: { ...d.settings.rates } } : DEFAULT_SETTINGS)
      setStatus('ready')
    } catch (e) {
      setError((e as Error).message)
      setStatus('error')
    }
  }, [localKey])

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

  // ---- Catalog: the user's own categories, and tags ----
  const catalog = useMemo(() => normalizeCatalog(stored, accounts), [stored, accounts])

  const saveCatalog = (c: Catalog) => {
    setStored(c)
    if (!schema.catalog) {
      localStorage.setItem(localKey, JSON.stringify(c))
      return Promise.resolve()
    }
    return run(() => api.saveCatalog(c))
  }

  /** Rename a category (with a new icon/colour), or merge it into another one when `to` already exists. */
  const renameCategory = (from: string, to: string, def: Partial<CategoryDef> = {}) => {
    const exists = from !== to && catalog.categories.some((c) => c.name === to)
    const categories = exists
      ? catalog.categories.filter((c) => c.name !== from)
      : catalog.categories.map((c) => (c.name === from ? { ...c, ...def, name: to } : c))
    saveCatalog({ ...catalog, categories })
    if (from === to) return
    touch()
    setAccounts((l) => l.map((a) => (a.category === from ? { ...a, category: to } : a)))
    return run(() => api.moveAccounts('category', from, to))
  }

  /** Places from older versions that are still split into several accounts inside one bank. */
  const mergePlan = useMemo(
    () => planMergeIntoPlaces(accounts, (stored && !(stored as Catalog).version ? stored : null) as LegacyCatalog | null, catalog.categories),
    [accounts, stored, catalog.categories],
  )

  /** Fold old accounts into one place per bank (and side and currency). */
  const mergeIntoPlaces = () => {
    const { keep, remove } = mergePlan
    touch()
    setAccounts((l) => l.filter((a) => !remove.some((r) => r.id === a.id)).map((a) => {
      const k = keep.find((x) => x.id === a.id)
      return k ? { ...a, ...k.patch } : a
    }))
    saveCatalog(catalog)
    return run(async () => {
      for (const k of keep) await api.updateAccount(k.id, k.patch)
      for (const r of remove) await api.deleteAccount(r.id)
    })
  }

  /** Rename a tag on every account (merging duplicates), or remove it when `to` is null. */
  const renameTag = (from: string, to: string | null) => {
    const changed = accounts
      .filter((a) => a.tags?.includes(from))
      .map((a) => ({ ...a, tags: cleanTags((a.tags ?? []).flatMap((t) => (t === from ? (to ? [to] : []) : [t]))) }))
    setAccounts((l) => l.map((a) => changed.find((c) => c.id === a.id) ?? a))
    return run(() => Promise.all(changed.map((a) => api.updateAccount(a.id, { tags: a.tags }))))
  }

  const updateSettings = (s: Settings) => {
    touch()
    setSettings(s)
    return run(() => api.saveSettings(s))
  }

  return {
    accounts, snapshots, settings, totals: t, status, error, saving: saving > 0, schema, catalog,
    addAccount, editAccount, removeAccount, restoreAccount, putSnapshot, removeSnapshot, updateSettings,
    saveCatalog, renameCategory, renameTag, mergePlan, mergeIntoPlaces,
    reload, clearError: () => setError(null),
  }
}

export type Portfolio = ReturnType<typeof usePortfolio>
