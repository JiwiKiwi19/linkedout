import Av from './Av'
import { useCallback, useEffect, useState } from 'react'
import Bell from './Bell'
import DmButton from './DmButton'
import Posts from './Posts'
import { SkillsPanel } from './Sheet'
import { patchProfile, useAv } from '../lib/avatars'
import { supabase } from '../lib/supabase'
import { setAvatar, setOpenToWork, connect, fetchOverview, friendlyError, acceptConnection, updateAbout, type Overview } from '../lib/api'
import { go } from '../lib/nav'
import { useAuth } from '../lib/useAuth'
import { usePosts, useSkills } from '../lib/useData'

export default function ProfilePage({ id }: { id: string }) {
  const { me, ready } = useAuth()
  const skills = useSkills()
  const [ov, setOv] = useState<Overview | null | undefined>(undefined)
  const [msg, setMsg] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const { posts, reload, toggle } = usePosts(20, 15000, id)
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg((c) => (c === m ? '' : c)), 2600) }, [])
  const load = useCallback(() => fetchOverview(id).then(setOv), [id])
  useEffect(() => { load() }, [load, me?.id])

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    try { await fn(); if (ok) toast(ok) } catch (e) { toast(friendlyError(e)) }
    await load()
    setBusy(false)
  }
  const av = useAv(id)
  const photo = async (f: File | undefined) => {
    if (!f || !me) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('That is not a photo. JPEG, PNG or WebP only.')
    if (f.size > 1048576 * 4) return toast('Photo too large. Even your ego fits in 1MB.')
    setBusy(true)
    try {
      const bmp = await createImageBitmap(f)
      const sz = Math.min(256, bmp.width, bmp.height)
      const cv = document.createElement('canvas'); cv.width = cv.height = sz
      const sw = Math.min(bmp.width, bmp.height)
      cv.getContext('2d')!.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sw) / 2, sw, sw, 0, 0, sz, sz)
      const blob: Blob = await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('x'))), 'image/jpeg', 0.85))
      if (blob.size > 1048576) return toast('Photo too large. Even your ego fits in 1MB.')
      const path = `${me.id}/avatar-${Date.now()}.jpg`
      const up = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      await setAvatar(path)
      patchProfile(me.id, { avatar_url: path })
      toast('Headshot updated. Very professional.')
    } catch (e) { toast(friendlyError(e)) }
    setBusy(false)
  }
  const toggleOtw = async () => {
    const on = !av.open_to_work
    patchProfile(id, { open_to_work: on })
    try { await setOpenToWork(on) } catch (e) { patchProfile(id, { open_to_work: !on }); toast(friendlyError(e)) }
  }
  const saveAbout = () => act(async () => { await updateAbout(draft); setEditing(false) }, 'About updated. Very authentic.')

  let btn = null
  if (ov && me && !ov.is_me) {
    const s = ov.connection_state
    if (s === 'connected') btn = <span className="conn ok">Connected ✓</span>
    else if (s === 'pending_out') btn = <span className="conn">Request sent</span>
    else if (s === 'pending_in') btn = <button className="cta small" disabled={busy} onClick={() => act(() => acceptConnection(ov.id), 'Connected!')}>Accept</button>
    else btn = <button className="cta small" disabled={busy} onClick={() => act(() => connect(ov.id).then((r) => toast(r === 'connected' ? 'Connected!' : 'Request sent. Now we wait, awkwardly.')))}>Connect</button>
  }

  return (
    <div className="app">
      <header>
        <a className="wordmark sm" href="/" onClick={(e) => { e.preventDefault(); go('/') }}>Linked<span>Out</span></a>
        <span className="hd-r">{me && <DmButton myId={me.id} />}{me && <Bell toast={toast} />}</span>
      </header>
      <p><a className="plink back" href="/" onClick={(e) => { e.preventDefault(); go('/') }}>‹ Back to the room</a></p>
      {ov === undefined && <p className="empty">Loading résumé…</p>}
      {ov === null && <p className="empty">Profile not found. Possibly laid off.</p>}
      {ov && (
        <>
          <section className="card pf">
            <Av id={ov.id} emoji={ov.emoji} cls="xl" />
            <h1>{ov.name}</h1>
            {av.open_to_work && <span className="otw-badge">#OpenToWork</span>}
            <p className="pf-h">{ov.headline}</p>
            {editing ? (
              <div className="about-edit">
                <textarea rows={3} maxLength={160} value={draft} autoFocus onChange={(e) => setDraft(e.target.value)} />
                <div className="c-row"><span className="counter">{draft.length}/160</span>
                  <button className="ghost" onClick={() => setEditing(false)}>Cancel</button>
                  <button className="cta small" disabled={busy} onClick={saveAbout}>Save</button></div>
              </div>
            ) : (
              <p className="about">{ov.about || (ov.is_me ? 'Add an About line. Humility is optional.' : 'This person prefers mystery. And no About section.')}
                {ov.is_me && <button className="edit" onClick={() => { setDraft(ov.about); setEditing(true) }}>✎ Edit</button>}
              </p>
            )}
            {ov.is_me && (
              <div className="pf-tools">
                <label className="file">📷 Change photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { photo(e.target.files?.[0]); e.target.value = '' }} /></label>
                <label><input type="checkbox" checked={!!av.open_to_work} onChange={toggleOtw} /> Open to work</label>
              </div>
            )}
            <div className="stats">
              <span><b>{ov.connection_count}</b> connections</span>
              <span><b>{ov.endorsements_received}</b> endorsements</span>
              <span><b>{ov.endorsements_given}</b> given</span>
              <span><b>{ov.posts_count}</b> posts</span>
            </div>
            <div className="pf-btns">{btn}{me && ov.connection_state === 'connected' && <a className="cta small alt" href={`/chat/${ov.id}`} onClick={(e) => { e.preventDefault(); go(`/chat/${ov.id}`) }}>Message</a>}</div>
            {ready && !me && <a className="cta block" href="/#join">Join the network to connect</a>}
          </section>
          <SkillsPanel person={ov} skills={skills} canEndorse={!!me} isMe={ov.is_me} toast={toast} onChanged={load} onJoin={() => go('/')} />
          <h2>Posts</h2>
          {posts ? <Posts posts={posts} canReact={!!me} onCommented={reload} toast={toast} onReact={(pid, k) => toggle(pid, k).catch((e) => toast(friendlyError(e)))} />
            : <p className="empty">Posts are unavailable right now.</p>}
        </>
      )}
      {msg && <div className="toast">{msg}</div>}
    </div>
  )
}
