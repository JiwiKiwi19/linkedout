import { ago } from '../lib/api'
import type { FeedItem } from '../lib/useData'

export default function Feed({ items, big }: { items: FeedItem[]; big?: boolean }) {
  if (!items.length) return <p className="empty">No endorsements yet. Be the first to validate a stranger.</p>
  return (
    <ul className={big ? 'feed big' : 'feed'}>
      {items.map((i) => (
        <li key={i.id}>
          <span className="av">{i.fromEmoji}</span>
          <span>
            <b>{i.fromName}</b> endorsed <b>{i.toName}</b> for <em>{i.skill}</em>
            <small> · {ago(i.created_at)}</small>
          </span>
        </li>
      ))}
    </ul>
  )
}
