import Av from './components/Av'
import { useCallback, useState } from 'react'
import Composer from './components/Composer'
import Feed from './components/Feed'
import Posts from './components/Posts'
import JoinCard from './components/JoinCard'
import Sheet from './components/Sheet'
import TopVoices from './components/TopVoices'
import Bell from './components/Bell'
import Chat from './components/Chat'
import DmButton from './components/DmButton'
import ProfilePage from './components/ProfilePage'
import Screen from './Screen'
import { LangToggle, tr } from './lib/i18n'
import { PLink, usePath } from './lib/nav'
import { friendlyError, type Profile } from './lib/api'
import { useAuth } from './lib/useAuth'
import { useFeed, usePosts, useProfiles, useSkills, useTop } from './lib/useData'

export default function App() {
  const path = usePath()
  if (path.startsWith('/screen')) return <Screen />
  const m = path.match(/^\/p\/([0-9a-fA-F-]{36})\/?$/)
  const c = path.match(/^\/chat\/([0-9a-fA-F-]{36})\/?$/)
  if (c) return <Chat key={c[1]} id={c[1]} />
  if (m) return <ProfilePage key={m[1]} id={m[1]} />
  return <Home />
}

function Home() {
  const { me, ready, join } = useAuth()
  const skills = useSkills()
  const { profiles, refresh } = useProfiles()
  const { top, refresh: refreshTop } = useTop(5)
  const feed = useFeed(15, profiles, refresh, skills)
  const { posts, reload, toggle } = usePosts(30)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Profile | null>(null)
  const [msg, setMsg] = useState('')
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg((c) => (c === m ? '' : c)), 2600) }, [])

  const list = profiles.filter((p) => (p.name + p.headline).toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="app">
      <header>
        <h1 className="wordmark sm">Linked<span>Out</span></h1>
        <span className="hd-r">
          <LangToggle />
          {me && <DmButton myId={me.id} />}
          {me && <Bell toast={toast} />}
          {me && <PLink id={me.id} className="me">{me.emoji} {me.name}</PLink>}
        </span>
      </header>
      <p className="tagline">{tr('app.tagline')}</p>
      {ready && !me && <a className="cta block" href="#join">{tr('app.join_cta')}</a>}

      {posts && (
        <>
          {me && <Composer name={me.name} skills={skills} onPosted={reload} />}
          <h2>{tr('app.posts')}</h2>
          <Posts posts={posts} canReact={!!me} onCommented={reload} toast={toast} onReact={(id, k) => toggle(id, k).catch((e) => toast(friendlyError(e)))} />
        </>
      )}

      <h2>{tr('app.live_feed')}</h2>
      <Feed items={feed} />

      <h2>{tr('app.top_voices')}</h2>
      <TopVoices top={top} />

      <h2>{tr('app.people')} <small>{profiles.length}</small></h2>
      <input className="search" placeholder={tr('app.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="people">
        {list.map((p) => (
          <li key={p.id} onClick={() => setSel(p)}>
            <PLink id={p.id} className="av-l"><Av id={p.id} emoji={p.emoji} /></PLink>
            <span className="who"><PLink id={p.id}><b>{p.name}{me?.id === p.id && tr('app.you')}</b></PLink><small>{p.headline}</small></span>
            <span className="go">›</span>
          </li>
        ))}
        {!list.length && <p className="empty">{tr('app.no_people')}</p>}
      </ul>

      {ready && !me && <JoinCard onJoin={join} />}

      {sel && <Sheet person={sel} skills={skills} canEndorse={!!me} isMe={me?.id === sel.id} onClose={() => setSel(null)} toast={toast} onChanged={refreshTop} />}
      {msg && <div className="toast">{msg}</div>}
    </div>
  )
}
