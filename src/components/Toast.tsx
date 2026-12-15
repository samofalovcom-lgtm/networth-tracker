import { useEffect } from 'react'

export interface ToastMsg { id: number; text: string; undo?: () => void }

export function Toast({ msg, onDone }: { msg: ToastMsg | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(onDone, 6000)
    return () => clearTimeout(t)
  }, [msg, onDone])
  if (!msg) return null
  return (
    <div className="toast" role="status">
      <span>{msg.text}</span>
      {msg.undo && <button onClick={() => { msg.undo!(); onDone() }}>Вернуть</button>}
    </div>
  )
}
