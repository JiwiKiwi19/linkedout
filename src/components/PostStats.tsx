import { useEffect, useState } from 'react'
import { fetchPostStats, type PostStats as Stats } from '../lib/api'
import { tr } from '../lib/i18n'
import { REACTIONS } from './Posts'

const verdict = (s: number) => tr(s < 10 ? 'an.v0' : s < 40 ? 'an.v1' : s < 100 ? 'an.v2' : 'an.v3')

export default function PostStats({ id }: { id: number }) {
  const [s, setS] = useState<Stats | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    const load = () => fetchPostStats(id).then((r) => alive && setS(r))
    load()
    const t = setInterval(load, 10000)
    return () => { alive = false; clearInterval(t) }
  }, [id])
  if (s === undefined) return null
  if (s === null) return <p className="empty">{tr('an.unavailable')}</p>
  const max = Math.max(1, ...REACTIONS.map((r) => s.reactions[r.kind] ?? 0))
  return (
    <div className="stats-panel">
      <div className="big2">
        <span><b>{s.impressions}</b>{tr('an.impressions')}</span>
        <span><b>{s.unique_viewers}</b>{tr('an.unique')}</span>
        <span><b>{s.comments}</b>{tr('an.comments')}</span>
      </div>
      <div className="bars">
        {REACTIONS.map((r) => (
          <div key={r.kind} className="bar"><span>{r.emoji}</span><i style={{ width: `${((s.reactions[r.kind] ?? 0) / max) * 100}%` }} /><em>{s.reactions[r.kind] ?? 0}</em></div>
        ))}
      </div>
      <h4>{tr('an.top')}</h4>
      {s.top_viewers.length ? s.top_viewers.map((v, i) => <p key={i} className="tv">{v.emoji} {tr('an.top_line', { name: v.name, n: v.views })}</p>) : <p className="empty">{tr('an.none')}</p>}
      <p className="score"><b>{tr('an.score', { n: s.score })}</b><span>{verdict(s.score)}</span></p>
    </div>
  )
}
