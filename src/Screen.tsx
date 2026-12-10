import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import Feed from './components/Feed'
import TopVoices from './components/TopVoices'
import { useFeed, useProfiles, useSkills, useTop } from './lib/useData'

export default function Screen() {
  const skills = useSkills()
  const { profiles, refresh } = useProfiles(5000)
  const { top } = useTop(5, 3000)
  const feed = useFeed(8, profiles, refresh, skills)
  const [qr, setQr] = useState('')
  useEffect(() => {
    QRCode.toDataURL('https://linkedout.vercel.app/', { margin: 1, width: 480, color: { dark: '#0f766e', light: '#fdf8f0' } }).then(setQr).catch(() => {})
  }, [])

  return (
    <div className="screen">
      <div className="s-left">
        <h1 className="wordmark">Linked<span>Out</span></h1>
        <p className="s-count"><b>{profiles.length}</b> people in the network</p>
        <h2>Live Feed</h2>
        <Feed items={feed} big />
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
