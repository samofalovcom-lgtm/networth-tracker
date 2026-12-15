import { useEffect } from 'react'

export interface ToastMsg { id: number; text: string; undo?: () => void }

export function Toast({ msg, onDone }: { msg: ToastMsg | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(onDone, 6000)
    return () => clearTimeout(t)
  }, [msg, onDone])
  return (
    <div role="status" aria-live="polite">
      {msg && (
        <div className="toast">
          <span>{msg.text}</span>
          {msg.undo && <button onClick={() => { msg.undo!(); onDone() }}>Отменить</button>}
        </div>
      )}
    </div>
  )
}
