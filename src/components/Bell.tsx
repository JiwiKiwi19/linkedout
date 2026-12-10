import Av from './Av'
import { useCallback, useEffect, useRef, useState } from 'react'
import { acceptConnection, ago, fetchNotifs, fetchUnread, friendlyError, markSeen, type Notif } from '../lib/api'
import { PLink } from '../lib/nav'
import { REACTIONS } from './Posts'
import { hasBackend, supabase } from '../lib/supabase'
import { rich, tr } from '../lib/i18n'

const line = (n: Notif) => {
  const who = <PLink id={n.actor_id}><b>{n.actor_name}</b></PLink>
  switch (n.kind) {
    case 'endorse': return <>{rich(tr('n.endorse'), { who, skill: <em>{n.detail}</em> })}</>
    case 'react': return <>{rich(tr('n.react'), { who, emoji: REACTIONS.find((r) => r.kind === n.detail)?.emoji ?? '👍' })}</>
    case 'comment': return <>{rich(tr('n.comment'), { who, detail: n.detail })}</>
    case 'connect_request': return <>{rich(tr('n.request'), { who })}</>
    default: return <>{rich(tr('n.accepted'), { who })}</>
  }
}

export default function Bell({ toast }: { toast: (m: string) => void }) {
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notif[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const openRef = useRef(false)
  openRef.current = open

  const refresh = useCallback(async () => {
    setUnread(await fetchUnread())
    if (openRef.current) setItems(await fetchNotifs())
  }, [])

  useEffect(() => {
    refresh()
    if (!hasBackend) return
    const soon = () => { clearTimeout(timer.current); timer.current = setTimeout(refresh, 1000) }
    let ch = supabase.channel(`bell-${Math.random()}`)
    for (const t of ['endorsements', 'reactions', 'comments', 'connections']) ch = ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: t }, soon)
    ch.subscribe()
    const iv = setInterval(refresh, 15000)
    return () => { clearTimeout(timer.current); clearInterval(iv); supabase.removeChannel(ch) }
  }, [refresh])

  const toggle = async () => {
    if (open) return setOpen(false)
    setOpen(true)
    setItems(await fetchNotifs())
    try { await markSeen(); setUnread(0) } catch { /* migration not applied */ }
  }
  const accept = async (id: string) => {
    try { await acceptConnection(id); toast(tr('bell.connected_toast')); setItems(await fetchNotifs()) } catch (e) { toast(friendlyError(e)) }
  }

  return (
    <div className="bell-wrap">
      <button className="bell" onClick={toggle} aria-label={unread ? tr('bell.aria_n', { n: unread }) : tr('bell.aria')}>
        🔔{unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <>
          <div className="bell-scrim" onClick={() => setOpen(false)} />
          <div className="bell-menu" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false) }}>
            <h3>{tr('bell.title')}</h3>
            {!items.length && <p className="empty">{tr('bell.empty')}</p>}
            {items.map((n, i) => (
              <div key={i} className="nt">
                <Av id={n.actor_id} emoji={n.actor_emoji} />
                <p>{line(n)} <small>{ago(n.created_at)}</small></p>
                {n.kind === 'connect_request' && <button className="cta small" onClick={() => accept(n.actor_id)}>{tr('bell.accept')}</button>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
