import { useCallback, useEffect, useState } from 'react'
import Av from './Av'
import Sheet from './Sheet'
import TopVoices from './TopVoices'
import { acceptConnection, ago, connect, fetchNotifs, friendlyError, type Notif, type Profile } from '../lib/api'
import { useAv } from '../lib/avatars'
import { useApp } from '../lib/app'
import { tr } from '../lib/i18n'
import { PLink } from '../lib/nav'
import { useProfiles, useSkills, useTop } from '../lib/useData'

function Row({ p, me, state, onConnect, onOpen }: { p: Profile; me: Profile | null; state?: string; onConnect: () => void; onOpen: () => void }) {
  const av = useAv(p.id)
  return (
    <li onClick={onOpen}>
      <PLink id={p.id} className="av-l"><Av id={p.id} emoji={p.emoji} /></PLink>
      <span className="who"><PLink id={p.id}><b>{p.name}{me?.id === p.id && tr('app.you')}</b></PLink>
        <small>{p.headline}</small>
        {av.open_to_work && <span className="otw-badge sm">{tr('pf.otw')}</span>}</span>
      {me && me.id !== p.id && (state === 'connected' ? <span className="conn sm">{tr('pf.connected')}</span>
        : state === 'pending' ? <span className="conn sm">{tr('pf.sent')}</span>
        : <button className="cta small sm" onClick={(e) => { e.stopPropagation(); onConnect() }}>{tr('pf.connect')}</button>)}
    </li>
  )
}

export default function Network() {
  const { me, q, setQ, toast, tick, refreshCounts } = useApp()
  const skills = useSkills()
  const { profiles } = useProfiles()
  const { top, refresh: refreshTop } = useTop(5)
  const [sel, setSel] = useState<Profile | null>(null)
  const [invites, setInvites] = useState<Notif[]>([])
  const [conn, setConn] = useState<Record<string, string>>({})
  const myId = me?.id
  const loadInvites = useCallback(async () => { if (myId) setInvites((await fetchNotifs()).filter((n) => n.kind === 'connect_request')) }, [myId])
  useEffect(() => { loadInvites() }, [loadInvites, tick])

  const list = profiles.filter((p) => (p.name + p.headline).toLowerCase().includes(q.toLowerCase()))
  const doConnect = async (id: string) => {
    try { const r = await connect(id); setConn((c) => ({ ...c, [id]: r })); toast(r === 'connected' ? tr('pf.toast_connected') : tr('pf.toast_sent')) } catch (e) { toast(friendlyError(e)) }
  }
  const accept = async (id: string) => {
    try { await acceptConnection(id); toast(tr('bell.connected_toast')); loadInvites(); refreshCounts() } catch (e) { toast(friendlyError(e)) }
  }

  return (
    <>
      <h2>{tr('app.top_voices')}</h2>
      <TopVoices top={top} />

      {me && (
        <>
          <h2>{tr('net.invites')} {invites.length > 0 && <small>{invites.length}</small>}</h2>
          {!invites.length && <p className="empty">{tr('net.no_invites')}</p>}
          <div className="nlist">
            {invites.map((n) => (
              <div key={n.actor_id} className="nt">
                <Av id={n.actor_id} emoji={n.actor_emoji} />
                <p><PLink id={n.actor_id}><b>{n.actor_name}</b></PLink> <small>{ago(n.created_at)}</small></p>
                <button className="cta small" onClick={() => accept(n.actor_id)}>{tr('bell.accept')}</button>
              </div>
            ))}
          </div>
        </>
      )}

      <h2>{tr('app.people')} <small>{profiles.length}</small></h2>
      <input className="search" placeholder={tr('app.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="people">
        {list.map((p) => <Row key={p.id} p={p} me={me} state={conn[p.id]} onConnect={() => doConnect(p.id)} onOpen={() => setSel(p)} />)}
        {!list.length && <p className="empty">{tr('app.no_people')}</p>}
      </ul>
      {sel && <Sheet person={sel} skills={skills} canEndorse={!!me} isMe={me?.id === sel.id} onClose={() => setSel(null)} toast={toast} onChanged={refreshTop} />}
    </>
  )
}
