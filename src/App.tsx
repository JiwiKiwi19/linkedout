import { AppProvider, useApp } from './lib/app'
import Chat from './components/Chat'
import Home from './components/Home'
import JoinCard from './components/JoinCard'
import Messages from './components/Messages'
import Network from './components/Network'
import Notifications from './components/Notifications'
import ProfilePage from './components/ProfilePage'
import Shell, { type Tab } from './components/Shell'
import Screen from './Screen'
import { usePath } from './lib/nav'

function Me() {
  const { me, ready, join } = useApp()
  if (me) return <ProfilePage key={me.id} id={me.id} embedded />
  return ready ? <JoinCard onJoin={join} /> : null
}

function Routes({ path }: { path: string }) {
  const c = path.match(/^\/chat\/([0-9a-fA-F-]{36})\/?$/)
  if (c) return <Chat key={c[1]} id={c[1]} />
  const m = path.match(/^\/p\/([0-9a-fA-F-]{36})\/?$/)
  let tab: Tab = 'home'
  let page = <Home />
  if (m) { tab = 'network'; page = <ProfilePage key={m[1]} id={m[1]} /> }
  else if (path.startsWith('/network')) { tab = 'network'; page = <Network /> }
  else if (path.startsWith('/notifications')) { tab = 'notifications'; page = <Notifications /> }
  else if (path.startsWith('/messages')) { tab = 'messages'; page = <Messages /> }
  else if (path.startsWith('/me')) { tab = 'me'; page = <Me /> }
  return <Shell tab={tab} path={path}>{page}</Shell>
}

export default function App() {
  const path = usePath()
  if (path.startsWith('/screen')) return <Screen />
  return <AppProvider><Routes path={path} /></AppProvider>
}
