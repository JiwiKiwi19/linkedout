import { useEffect, useState } from 'react'
import Av from './Av'
import JoinPrompt from './JoinPrompt'
import { ago, fetchConvos, type Convo } from '../lib/api'
import { useApp } from '../lib/app'
import { tr } from '../lib/i18n'
import { go } from '../lib/nav'

export default function Messages() {
  const { me, ready, tick } = useApp()
  const [items, setItems] = useState<Convo[] | null>(null)
  const myId = me?.id
  useEffect(() => {
    if (!myId) return
    let alive = true
    fetchConvos().then((r) => alive && setItems(r))
    return () => { alive = false }
  }, [myId, tick])

  if (ready && !me) return <><h2>{tr('dm.title')}</h2><JoinPrompt /></>
  return (
    <>
      <h2>{tr('dm.title')}</h2>
      {items && !items.length && <p className="empty">{tr('dm.empty')}</p>}
      <div className="nlist">
        {items?.map((c) => (
          <div key={c.other_id} className="cv" onClick={() => go(`/chat/${c.other_id}`)}>
            <Av id={c.other_id} emoji={c.other_emoji} />
            <p><b>{c.other_name}</b> <small>{c.last_body}</small></p>
            <small>{ago(c.last_at)}</small>{c.unread > 0 && <i>{c.unread}</i>}
          </div>
        ))}
      </div>
    </>
  )
}
