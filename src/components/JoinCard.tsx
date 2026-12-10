import { useState } from 'react'
import { EMOJIS, randomHeadline, randomName } from '../lib/gen'
import { friendlyError } from '../lib/api'

export default function JoinCard({ onJoin }: { onJoin: (n: string, h: string, e: string) => Promise<unknown> }) {
  const [name, setName] = useState(randomName)
  const [headline, setHeadline] = useState(randomHeadline)
  const [emoji, setEmoji] = useState(EMOJIS[0])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const go = async () => {
    setBusy(true)
    setErr('')
    try {
      await onJoin(name.trim() || randomName(), headline.trim() || randomHeadline(), emoji)
    } catch (e) {
      setErr(friendlyError(e))
    }
    setBusy(false)
  }

  return (
    <section className="card join" id="join">
      <h2>Build your personal brand</h2>
      <label>Name
        <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>Headline
        <input value={headline} maxLength={80} onChange={(e) => setHeadline(e.target.value)} />
      </label>
      <div className="emojis">
        {EMOJIS.map((e) => (
          <button key={e} className={e === emoji ? 'emo on' : 'emo'} onClick={() => setEmoji(e)} aria-label={`Pick ${e}`}>{e}</button>
        ))}
      </div>
      <button className="ghost" onClick={() => { setName(randomName()); setHeadline(randomHeadline()) }}>🎲 Shuffle my brand</button>
      <button className="cta" disabled={busy} onClick={go}>{busy ? 'Onboarding…' : 'Join LinkedOut'}</button>
      {err && <p className="err">{err}</p>}
    </section>
  )
}
