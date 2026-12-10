import { useState } from 'react'
import { emojis, randomHeadline, randomName } from '../lib/gen'
import { useLang } from '../lib/i18n'
import Logo from './Logo'
import { friendlyError } from '../lib/api'

export default function JoinCard({ onJoin }: { onJoin: (n: string, h: string, e: string) => Promise<unknown> }) {
  const { t } = useLang()
  const EMOJIS = emojis()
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
      <div className="join-logo"><Logo /></div>
      <h2>{t('join.title')}</h2>
      <label>{t('join.name')}
        <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>{t('join.headline')}
        <input value={headline} maxLength={80} onChange={(e) => setHeadline(e.target.value)} />
      </label>
      <div className="emojis">
        {EMOJIS.map((e) => (
          <button key={e} className={e === emoji ? 'emo on' : 'emo'} onClick={() => setEmoji(e)} aria-label={t('join.pick', { e })}>{e}</button>
        ))}
      </div>
      <button className="ghost" onClick={() => { setName(randomName()); setHeadline(randomHeadline()) }}>{t('join.shuffle')}</button>
      <button className="cta" disabled={busy} onClick={go}>{busy ? t('join.busy') : t('join.btn')}</button>
      {err && <p className="err">{err}</p>}
    </section>
  )
}
