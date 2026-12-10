import { avatarSrc, useAv } from '../lib/avatars'
import { tr } from '../lib/i18n'

export default function Av({ id, emoji, cls = '' }: { id: string; emoji: string; cls?: string }) {
  const a = useAv(id)
  const src = avatarSrc(a.avatar_url)
  return (
    <span className={`av ${cls}${a.open_to_work ? ' otw' : ''}`} title={a.open_to_work ? tr('pf.otw') : undefined}>
      {src ? <img src={src} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : emoji}
    </span>
  )
}
