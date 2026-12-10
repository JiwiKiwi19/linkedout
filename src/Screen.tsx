import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import Feed from './components/Feed'
import Posts from './components/Posts'
import TopVoices from './components/TopVoices'
import { usePosts, useFeed, useProfiles, useSkills, useTop } from './lib/useData'

export default function Screen() {
  const skills = useSkills()
  const { profiles, refresh } = useProfiles(5000)
  const { top } = useTop(5, 3000)
  const feed = useFeed(8, profiles, refresh, skills)
  const { posts } = usePosts(5, 6000)
  const [qr, setQr] = useState('')
  useEffect(() => {
    QRCode.toDataURL(window.location.origin + '/', { margin: 1, width: 480, color: { dark: '#0f766e', light: '#fdf8f0' } }).then(setQr).catch(() => {})
  }, [])

  return (
    <div className="screen">
      <div className="s-left">
        <h1 className="wordmark">Linked<span>Out</span></h1>
        <p className="s-count"><b>{profiles.length}</b> people in the network</p>
        {posts && (
          <>
            <h2>Latest Posts</h2>
            <Posts posts={posts.slice(0, 5)} canReact={false} onReact={() => {}} big />
          </>
        )}
        <h2>Live Feed</h2>
        <Feed items={feed.slice(0, posts ? 4 : 8)} big />
      </div>
      <div className="s-right">
        <h2>Top Voices</h2>
        <TopVoices top={top} big />
        <div className="qr">
          {qr && <img src={qr} alt="QR code to join" />}
          <p>Scan. Join. Endorse.</p>
        </div>
      </div>
    </div>
  )
}
