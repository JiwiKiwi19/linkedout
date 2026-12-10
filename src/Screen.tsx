import { memo, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import Feed from './components/Feed'
import Posts from './components/Posts'
import { PromoTicker } from './components/Promo'
import TopVoices from './components/TopVoices'
import { LangToggle, rich, tr } from './lib/i18n'
import { usePosts, useFeed, useProfiles, useSkills, useTop } from './lib/useData'

const QR_URL = window.location.origin + '/'
let qrCache: Promise<string> | null = null
const makeQr = () => (qrCache ??= QRCode.toDataURL(QR_URL, { margin: 1, width: 480, color: { dark: '#0f766e', light: '#fdf8f0' } }))

const ScreenQr = memo(function ScreenQr() {
  const [qr, setQr] = useState('')
  useEffect(() => { makeQr().then(setQr).catch(() => {}) }, [])
  return (
    <div className="qr" data-qr-url={QR_URL}>
      {qr && <img src={qr} alt={tr('screen.qr_alt')} />}
      <p>{tr('screen.scan')}</p>
    </div>
  )
})

export default function Screen() {
  const skills = useSkills()
  const { profiles, refresh } = useProfiles(5000)
  const { top } = useTop(5, 3000)
  const feed = useFeed(8, profiles, refresh, skills)
  const { posts } = usePosts(5, 6000)

  return (
    <div className="screen">
      <LangToggle className="fixed" />
      <div className="s-left">
        <h1 className="wordmark">Linked<span>Out</span></h1>
        <p className="s-count">{rich(tr('screen.count'), { n: <b>{profiles.length}</b> })}</p>
        {posts && (
          <>
            <h2>{tr('screen.latest')}</h2>
            <Posts posts={posts.slice(0, 5)} canReact={false} onReact={() => {}} big />
          </>
        )}
      </div>
      <div className="s-right">
        <h2>{tr('screen.top')}</h2>
        <TopVoices top={top} big />
        <h2>{tr('screen.feed')}</h2>
        <Feed items={feed.slice(0, 4)} big />
      </div>
      <ScreenQr />
      <PromoTicker />
    </div>
  )
}
