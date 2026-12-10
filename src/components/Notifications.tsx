import { useEffect, useState } from 'react'
import Av from './Av'
import JoinPrompt from './JoinPrompt'
import { REACTIONS } from './Posts'
import { acceptConnection, ago, fetchNotifs, friendlyError, markSeen, type Notif } from '../lib/api'
import { useApp } from '../lib/app'
import { rich, tr } from '../lib/i18n'
import { PLink } from '../lib/nav'

const line = (n: Notif) => {
  const who = <PLink id={n.actor_id}><b>{n.actor_name}</b></PLink>
  switch (n.kind) {
    case 'endorse': return rich(tr('n.endorse'), { who, skill: <em>{n.detail}</em> })
    case 'react': return rich(tr('n.react'), { who, emoji: REACTIONS.find((r) => r.kind === n.detail)?.emoji ?? '👍' })
    case 'comment': return rich(tr('n.comment'), { who, detail: n.detail })
    case 'connect_request': return rich(tr('n.request'), { who })
    default: return rich(tr('n.accepted'), { who })
  }
}

export default function Notifications() {
  const { me, ready, tick, toast, clearNotif, refreshCounts } = useApp()
  const [items, setItems] = useState<Notif[] | null>(null)
  const myId = me?.id

  useEffect(() => {
    if (!myId) return
    let alive = true
    fetchNotifs().then((r) => alive && setItems(r))
    markSeen().then(clearNotif).catch(() => { /* migration not applied */ })
    return () => { alive = false }
  }, [myId, tick, clearNotif])

  const accept = async (id: string) => {
    try { await acceptConnection(id); toast(tr('bell.connected_toast')); setItems(await fetchNotifs()); refreshCounts() } catch (e) { toast(friendlyError(e)) }
  }

  if (ready && !me) return <><h2>{tr('bell.title')}</h2><JoinPrompt /></>
  return (
    <>
      <h2>{tr('bell.title')}</h2>
      {items && !items.length && <p className="empty">{tr('bell.empty')}</p>}
      <div className="nlist">
        {items?.map((n, i) => (
          <div key={i} className="nt">
            <Av id={n.actor_id} emoji={n.actor_emoji} />
            <p>{line(n)} <small>{ago(n.created_at)}</small></p>
            {n.kind === 'connect_request' && <button className="cta small" onClick={() => accept(n.actor_id)}>{tr('bell.accept')}</button>}
          </div>
        ))}
      </div>
    </>
  )
}
