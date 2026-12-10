import type { Top } from '../lib/api'

export default function TopVoices({ top, big }: { top: Top[]; big?: boolean }) {
  if (!top.length) return <p className="empty">Nobody has thought-led yet.</p>
  return (
    <ol className={big ? 'top big' : 'top'}>
      {top.map((p, i) => (
        <li key={p.id}>
          <span className="rank">{i + 1}</span>
          <span className="av">{p.emoji}</span>
          <span className="who"><b>{p.name}</b><small>{p.headline}</small></span>
          <span className="count">{p.endorsements}</span>
        </li>
      ))}
    </ol>
  )
}
