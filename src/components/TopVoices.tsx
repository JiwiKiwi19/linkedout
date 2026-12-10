import Av from './Av'
import { PLink } from '../lib/nav'
import type { Top } from '../lib/api'
import { tr } from '../lib/i18n'

export default function TopVoices({ top, big }: { top: Top[]; big?: boolean }) {
  if (!top.length) return <p className="empty">{tr('top.empty')}</p>
  return (
    <ol className={big ? 'top big' : 'top'}>
      {top.map((p, i) => (
        <li key={p.id}>
          <span className="rank">{i + 1}</span>
          <PLink id={p.id} className="av-l"><Av id={p.id} emoji={p.emoji} /></PLink>
          <span className="who"><PLink id={p.id}><b>{p.name}</b></PLink><small>{p.headline}</small></span>
          <span className="count">{p.endorsements}</span>
        </li>
      ))}
    </ol>
  )
}
