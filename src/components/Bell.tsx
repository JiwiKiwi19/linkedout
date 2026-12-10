import Av from './Av'
import { useCallback, useEffect, useRef, useState } from 'react'
import { acceptConnection, ago, fetchNotifs, fetchUnread, friendlyError, markSeen, type Notif } from '../lib/api'
import { PLink } from '../lib/nav'
import { REACTIONS } from './Posts'
import { hasBackend, supabase } from '../lib/supabase'

const line = (n: Notif) => {
  const who = <PLink id={n.actor_id}><b>{n.actor_name}</b></PLink>
  switch (n.kind) {
    case 'endorse': return <>{who} endorsed you for <em>{n.detail}</em>. Allegedly deserved.</>
    case 'react': return <>{who} reacted {REACTIONS.find((r) => r.kind === n.detail)?.emoji ?? '👍'} to your post</>
    case 'comment': return <>{who} commented: “{n.detail}”</>
    case 'connect_request': return <>{who} wants to connect</>
    default: return <>{who} accepted your connection. You are now synergistically linked.</>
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
    try { await acceptConnection(id); toast('Connected! Your network grows by one.'); setItems(await fetchNotifs()) } catch (e) { toast(friendlyError(e)) }
  }

  return (
    <div className="bell-wrap">
      <button className="bell" onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
        🔔{unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <>
          <div className="bell-scrim" onClick={() => setOpen(false)} />
          <div className="bell-menu" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false) }}>
            <h3>Notifications</h3>
            {!items.length && <p className="empty">Nothing yet. Go be noticeable.</p>}
            {items.map((n, i) => (
              <div key={i} className="nt">
                <Av id={n.actor_id} emoji={n.actor_emoji} />
                <p>{line(n)} <small>{ago(n.created_at)}</small></p>
                {n.kind === 'connect_request' && <button className="cta small" onClick={() => accept(n.actor_id)}>Accept</button>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
