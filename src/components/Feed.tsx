import Av from './Av'
import { ago } from '../lib/api'
import { PLink } from '../lib/nav'
import type { FeedItem } from '../lib/useData'
import { rich, tr } from '../lib/i18n'

export default function Feed({ items, big }: { items: FeedItem[]; big?: boolean }) {
  if (!items.length) return <p className="empty">{tr('feed.empty')}</p>
  return (
    <ul className={big ? 'feed big' : 'feed'}>
      {items.map((i) => (
        <li key={i.id}>
          <PLink id={i.from_id} className="av-l"><Av id={i.from_id} emoji={i.fromEmoji} /></PLink>
          <span>
            {rich(tr('feed.line'), { from: <PLink id={i.from_id}><b>{i.fromName}</b></PLink>, to: <PLink id={i.to_id}><b>{i.toName}</b></PLink>, skill: <em>{i.skill}</em> })}
            <small> · {ago(i.created_at)}</small>
          </span>
        </li>
      ))}
    </ul>
  )
}
