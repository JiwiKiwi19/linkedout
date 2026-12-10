import Av from './Av'
import { useCallback, useEffect, useState } from 'react'
import { go } from '../lib/nav'
import { endorse, fetchProfileSkills, friendlyError, type Profile, type Skill, type SkillCount } from '../lib/api'

export function SkillsPanel({ person, skills, canEndorse, isMe, toast, onChanged, onJoin }: {
  person: { id: string }; skills: Skill[]; canEndorse: boolean; isMe: boolean
  toast: (m: string) => void; onChanged: () => void; onJoin?: () => void
}) {
  const [counts, setCounts] = useState<SkillCount[]>([])
  const load = useCallback(() => fetchProfileSkills(person.id).then(setCounts), [person.id])
  useEffect(() => { load() }, [load])

  const bump = (s: Skill) =>
    setCounts((prev) => {
      const has = prev.find((c) => c.skill_id === s.id)
      if (has) return prev.map((c) => (c.skill_id === s.id ? { ...c, cnt: c.cnt + 1, endorsed_by_me: true } : c))
      return [...prev, { skill_id: s.id, label: s.label, cnt: 1, endorsed_by_me: true }]
    })

  const doEndorse = async (s: Skill) => {
    const mine = counts.find((c) => c.skill_id === s.id)?.endorsed_by_me
    if (mine) return toast('You already endorsed that. Once is thought leadership, twice is spam.')
    bump(s)
    try {
      const r = await endorse(person.id, s.id)
      if (r.duplicate) toast('Already endorsed. Your enthusiasm is noted.')
      else toast('Endorsed! 🎉')
      onChanged()
    } catch (e) {
      toast(friendlyError(e))
    }
    load()
  }

  return (
    <>
      <h4>Endorsed skills</h4>
      {counts.length ? (
        <div className="chips">{counts.map((c) => <span key={c.skill_id} className="chip got">{c.label} <i>{c.cnt}</i></span>)}</div>
      ) : <p className="empty">No skills yet. Suspiciously unvalidated.</p>}
      {isMe ? <p className="empty">This is you. Self-endorsement is not allowed (we checked).</p>
        : canEndorse ? (
          <>
            <h4>Endorse for…</h4>
            <div className="chips">{skills.map((s) => <button key={s.id} className="chip act" onClick={() => doEndorse(s)}>+ {s.label}</button>)}</div>
          </>
        ) : (
          <a className="cta block" href="/#join" onClick={onJoin}>Join the network to endorse</a>
        )}
    </>
  )
}

export default function Sheet({ person, skills, canEndorse, isMe, onClose, toast, onChanged }: {
  person: Profile; skills: Skill[]; canEndorse: boolean; isMe: boolean
  onClose: () => void; toast: (m: string) => void; onChanged: () => void
}) {
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="x" onClick={onClose} aria-label="Close">×</button>
        <div className="sh-head">
          <Av id={person.id} emoji={person.emoji} cls="lg" />
          <div><h3>{person.name}</h3><p>{person.headline}</p></div>
        </div>
        <p><a className="plink" href={`/p/${person.id}`} onClick={(e) => { e.preventDefault(); onClose(); go(`/p/${person.id}`) }}>View full profile ›</a></p>
        <SkillsPanel person={person} skills={skills} canEndorse={canEndorse} isMe={isMe} toast={toast} onChanged={onChanged} onJoin={onClose} />
      </div>
    </div>
  )
}
