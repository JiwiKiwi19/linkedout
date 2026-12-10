import { useCallback, useEffect, useRef, useState } from 'react'
import Av from './Av'
import Logo from './Logo'
import { ago, fetchOverview, fetchThread, friendlyError, markThreadSeen, sendMessage, type Msg, type Overview } from '../lib/api'
import { go } from '../lib/nav'
import { hasBackend, supabase } from '../lib/supabase'
import { useApp } from '../lib/app'
import { LangToggle, tr } from '../lib/i18n'

export default function Chat({ id }: { id: string }) {
  const { me, ready, refreshCounts } = useApp()
  const [other, setOther] = useState<Overview | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const log = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    setMsgs(await fetchThread(id))
    markThreadSeen(id).then(refreshCounts).catch(() => {})
  }, [id, refreshCounts])
  useEffect(() => { fetchOverview(id).then(setOther) }, [id])
  useEffect(() => {
    if (!me) return
    load()
    if (!hasBackend) return
    const ch = supabase.channel(`dm-${id}-${Math.random()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `to_id=eq.${me.id}` }, (p) => {
        const m = p.new as { id: number; from_id: string; body: string; created_at: string }
        if (m.from_id !== id) return
        setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, { ...m, is_mine: false }]))
        markThreadSeen(id).catch(() => {})
      })
      .subscribe((st) => { if (st === 'SUBSCRIBED') load() })
    const t = setInterval(load, 20000)
    return () => { clearInterval(t); supabase.removeChannel(ch) }
  }, [me, id, load])
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight) }, [msgs])

  const send = async () => {
    if (!text.trim()) return
    setBusy(true); setErr('')
    try { await sendMessage(id, text); setText(''); await load() } catch (e) { setErr(friendlyError(e)) }
    setBusy(false)
  }

  return (
    <div className="app">
      <header>
        <a href="/" className="logo-a" aria-label="LinkedOut" onClick={(e) => { e.preventDefault(); go('/') }}><Logo /></a>
        <span className="hd-r"><LangToggle /></span>
      </header>
      <p><a className="plink back" href="/messages" onClick={(e) => { e.preventDefault(); go('/messages') }}>{tr('chat.back')}</a></p>
      {other && <div className="chat-head"><Av id={other.id} emoji={other.emoji} /><h1>{other.name}</h1></div>}
      {ready && !me ? <p className="empty">{tr('chat.join')}</p> : (
        <>
          <div className="chat-log" ref={log}>
            {!msgs.length && <p className="empty">{tr('chat.empty')}</p>}
            {msgs.map((m) => <div key={m.id} className={m.is_mine ? 'bub mine' : 'bub'}>{m.body}<small>{ago(m.created_at)}</small></div>)}
          </div>
          <form className="cm-form" onSubmit={(e) => { e.preventDefault(); send() }}>
            <input value={text} maxLength={500} placeholder={tr('chat.ph')} onChange={(e) => setText(e.target.value)} />
            <button className="cta small" disabled={busy || !text.trim()}>{tr('chat.send')}</button>
          </form>
          {err && <p className="err">{err}</p>}
        </>
      )}
    </div>
  )
}
