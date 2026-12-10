import Av from './Av'
import { ago } from '../lib/api'
import { PLink } from '../lib/nav'
import type { FeedItem } from '../lib/useData'

export default function Feed({ items, big }: { items: FeedItem[]; big?: boolean }) {
  if (!items.length) return <p className="empty">No endorsements yet. Be the first to validate a stranger.</p>
  return (
    <ul className={big ? 'feed big' : 'feed'}>
      {items.map((i) => (
        <li key={i.id}>
          <PLink id={i.from_id} className="av-l"><Av id={i.from_id} emoji={i.fromEmoji} /></PLink>
          <span>
            <PLink id={i.from_id}><b>{i.fromName}</b></PLink> endorsed <PLink id={i.to_id}><b>{i.toName}</b></PLink> for <em>{i.skill}</em>
            <small> · {ago(i.created_at)}</small>
          </span>
        </li>
      ))}
    </ul>
  )
}
