import { useState } from 'react'
import { createPost, friendlyError, type Skill } from '../lib/api'
import { randomBrag, randomOf } from '../lib/gen'
import { useLang } from '../lib/i18n'

export default function Composer({ name, skills, onPosted }: { name: string; skills: Skill[]; onPosted: () => void }) {
  const { t } = useLang()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const brag = () => setText(randomBrag(name, skills.length ? randomOf(skills).label : 'Synergy').slice(0, 280))
  const send = async () => {
    if (!text.trim()) return
    setBusy(true)
    setErr('')
    try {
      await createPost(text)
      setText('')
      onPosted()
    } catch (e) {
      setErr(friendlyError(e))
    }
    setBusy(false)
  }

  return (
    <section className="card composer">
      <textarea value={text} maxLength={280} rows={3} placeholder={t('comp.ph')} onChange={(e) => setText(e.target.value)} />
      <div className="c-row">
        <button className="ghost" onClick={brag}>{t('comp.brag')}</button>
        <span className="counter">{text.length}/280</span>
        <button className="cta small" disabled={busy || !text.trim()} onClick={send}>{busy ? t('comp.posting') : t('comp.post')}</button>
      </div>
      {err && <p className="err">{err}</p>}
    </section>
  )
}
