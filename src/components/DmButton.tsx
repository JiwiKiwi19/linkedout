import { useCallback, useEffect, useRef, useState } from 'react'
import Av from './Av'
import { ago, fetchConvos, fetchDmUnread, type Convo } from '../lib/api'
import { go } from '../lib/nav'
import { hasBackend, supabase } from '../lib/supabase'
import { tr } from '../lib/i18n'

export default function DmButton({ myId }: { myId: string }) {
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Convo[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const openRef = useRef(false)
  openRef.current = open
  const refresh = useCallback(async () => {
    setUnread(await fetchDmUnread())
    if (openRef.current) setItems(await fetchConvos())
  }, [])
  useEffect(() => {
    refresh()
    if (!hasBackend) return
    const ch = supabase.channel(`dmb-${Math.random()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `to_id=eq.${myId}` }, () => {
        clearTimeout(timer.current); timer.current = setTimeout(refresh, 600)
      }).subscribe((st) => { if (st === 'SUBSCRIBED') refresh() })
    const iv = setInterval(refresh, 15000)
    return () => { clearTimeout(timer.current); clearInterval(iv); supabase.removeChannel(ch) }
  }, [refresh, myId])

  const toggle = async () => {
    if (open) return setOpen(false)
    setOpen(true)
    setItems(await fetchConvos())
  }
  return (
    <div className="bell-wrap">
      <button className="bell" onClick={toggle} aria-label={unread ? tr('dm.aria_n', { n: unread }) : tr('dm.aria')}>
        💬{unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <>
          <div className="bell-scrim" onClick={() => setOpen(false)} />
          <div className="bell-menu">
            <h3>{tr('dm.title')}</h3>
            {!items.length && <p className="empty">{tr('dm.empty')}</p>}
            {items.map((c) => (
              <div key={c.other_id} className="cv" onClick={() => { setOpen(false); go(`/chat/${c.other_id}`) }}>
                <Av id={c.other_id} emoji={c.other_emoji} />
                <p><b>{c.other_name}</b> <small>{c.last_body}</small></p>
                <small>{ago(c.last_at)}</small>{c.unread > 0 && <i>{c.unread}</i>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
