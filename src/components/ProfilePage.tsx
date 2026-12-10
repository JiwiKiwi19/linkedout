import Av from './Av'
import { useCallback, useEffect, useState } from 'react'
import Posts from './Posts'
import { SkillsPanel } from './Sheet'
import { patchProfile, useAv, cacheProfiles } from '../lib/avatars'
import { supabase } from '../lib/supabase'
import { setAvatar, setOpenToWork, connect, fetchOverview, friendlyError, acceptConnection, updateAbout, type Overview } from '../lib/api'
import { go } from '../lib/nav'
import { useApp } from '../lib/app'
import { usePosts, useSkills } from '../lib/useData'
import { tr, tx } from '../lib/i18n'
import { endorse, fetchProfileSkills, updateProfile, type Exp, type SkillCount } from '../lib/api'
import './../profile.css'

const hash = (id: string) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
function Banner({ id }: { id: string }) {
  const h = hash(id), a = 18 + (h % 30), o = (h >> 3) % 40, o2 = (h >> 7) % 50
  return (
    <svg className="pf2-bg" viewBox="0 0 800 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="800" height="200" fill="#0f766e" />
      <g transform={`rotate(${-a} 400 100)`}>
        <rect x={-200} y={20 + o} width="1200" height="46" fill="#0b5f58" />
        <rect x={-200} y={110 + o2} width="1200" height="70" fill="#0a524c" />
        <rect x={-200} y={80 + o} width="1200" height="8" fill="#f97316" />
        <rect x={-200} y={190 + (o2 % 20)} width="1200" height="14" fill="#f97316" />
      </g>
    </svg>
  )
}

export default function ProfilePage({ id, embedded }: { id: string; embedded?: boolean }) {
  const { me, ready, toast } = useApp()
  const skills = useSkills()
  const [ov, setOv] = useState<Overview | null | undefined>(undefined)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const { posts, reload, toggle } = usePosts(20, 15000, id)
  const [counts, setCounts] = useState<SkillCount[]>([])
  const [byId, setById] = useState<Record<string, { name: string; emoji: string }>>({})
  const [endr, setEndr] = useState<{ from_id: string; skill_id: number }[]>([])
  const [more, setMore] = useState(false)
  const [pe, setPe] = useState<{ name: string; headline: string; location: string; about: string; exp: Exp[] } | null>(null)
  const [menu, setMenu] = useState(false)
  const loadSk = useCallback(async () => {
    setCounts(await fetchProfileSkills(id))
    const r = await supabase.from('endorsements').select('from_id, skill_id').eq('to_id', id)
    const rows = (r.data ?? []) as { from_id: string; skill_id: number }[]
    setEndr(rows)
    const ids = [...new Set(rows.map((x) => x.from_id))]
    if (ids.length) {
      const p = await supabase.from('profiles').select('id,name,emoji,avatar_url,open_to_work').in('id', ids)
      const ps = (p.data ?? []) as { id: string; name: string; emoji: string; avatar_url?: string | null; open_to_work?: boolean }[]
      cacheProfiles(ps)
      setById(Object.fromEntries(ps.map((x) => [x.id, { name: tx(x.name), emoji: x.emoji }])))
    }
  }, [id])
  useEffect(() => { loadSk() }, [loadSk])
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
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast(tr('pf.not_photo'))
    if (f.size > 1048576 * 4) return toast(tr('pf.too_big'))
    setBusy(true)
    try {
      const bmp = await createImageBitmap(f)
      const sz = Math.min(256, bmp.width, bmp.height)
      const cv = document.createElement('canvas'); cv.width = cv.height = sz
      const sw = Math.min(bmp.width, bmp.height)
      cv.getContext('2d')!.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sw) / 2, sw, sw, 0, 0, sz, sz)
      const blob: Blob = await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('x'))), 'image/jpeg', 0.85))
      if (blob.size > 1048576) return toast(tr('pf.too_big'))
      const path = `${me.id}/avatar-${Date.now()}.jpg`
      const up = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      await setAvatar(path)
      patchProfile(me.id, { avatar_url: path })
      toast(tr('pf.photo_ok'))
    } catch (e) { toast(friendlyError(e)) }
    setBusy(false)
  }
  const toggleOtw = async () => {
    const on = !av.open_to_work
    patchProfile(id, { open_to_work: on })
    try { await setOpenToWork(on) } catch (e) { patchProfile(id, { open_to_work: !on }); toast(friendlyError(e)) }
  }
  const saveAbout = () => act(async () => { await updateAbout(draft); setEditing(false) }, tr('pf.about_saved'))

  const openEdit = () => {
    if (!ov) return
    if (ov.location === undefined) return toast(tr('pe.unavailable'))
    setPe({ name: ov.name, headline: ov.headline, location: ov.location, about: ov.about, exp: (ov.experience ?? []).map((e) => ({ ...e })) })
  }
  const savePe = () => pe && act(async () => { await updateProfile(pe.name, pe.headline, pe.location, pe.about, pe.exp); setPe(null) }, tr('pe.saved'))
  const doEndorse = async (sid: number, label: string) => {
    if (counts.find((c) => c.skill_id === sid)?.endorsed_by_me) return toast(tr('sk.already'))
    setCounts((p) => p.map((c) => (c.skill_id === sid ? { ...c, cnt: c.cnt + 1, endorsed_by_me: true } : c)))
    try { const r = await endorse(id, sid); toast(r.duplicate ? tr('sk.dup') : tr('sk.done')); load() } catch (e) { toast(friendlyError(e)) }
    loadSk()
    void label
  }
  const copyLink = async () => {
    setMenu(false)
    try { await navigator.clipboard.writeText(`${location.origin}/p/${id}`) } catch { /* ignore */ }
    toast(tr('pf2.copied'))
  }
  let btn = null
  if (ov && me && !ov.is_me) {
    const s = ov.connection_state
    if (s === 'connected') btn = <a className="cta small" href={`/chat/${ov.id}`} onClick={(e) => { e.preventDefault(); go(`/chat/${ov.id}`) }}>{tr('pf.message')}</a>
    else if (s === 'pending_out') btn = <span className="conn">{tr('pf.sent')}</span>
    else if (s === 'pending_in') btn = <button className="cta small" disabled={busy} onClick={() => act(() => acceptConnection(ov.id), tr('pf.toast_connected'))}>{tr('pf.accept')}</button>
    else btn = <button className="cta small" disabled={busy} onClick={() => act(() => connect(ov.id).then((r) => toast(r === 'connected' ? tr('pf.toast_connected') : tr('pf.toast_sent'))))}>{tr('pf.connect')}</button>
  }

  const feat = posts && posts.length ? [...posts].filter((p) => p.kind === 'post').sort((x, y) => (y.congrats + y.insightful + y.love + y.laugh) - (x.congrats + x.insightful + x.love + x.laugh))[0] : null
  return (
    <div className="pf2">
      {!embedded && <p><a className="plink back" href="/network" onClick={(e) => { e.preventDefault(); go('/network') }}>{tr('pf.back')}</a></p>}
      {ov === undefined && <p className="empty">{tr('pf.loading')}</p>}
      {ov === null && <p className="empty">{tr('pf.notfound')}</p>}
      {ov && (
        <>
          <section className="pf2-card pf2-head">
            <div className="pf2-banner">
              <Banner id={ov.id} />
              <span className="pf2-out">{tr('pf2.out')}</span>
              <p className="pf2-bh">{ov.headline}</p>
            </div>
            <div className="pf2-av"><Av id={ov.id} emoji={ov.emoji} cls="xl" /></div>
            <div className="pf2-body">
              <h1>{ov.name}{ov.connection_state === 'connected' && <span className="pf2-1st">{tr('pf2.first')}</span>}
                {av.open_to_work && <span className="otw-badge">{tr('pf.otw')}</span>}</h1>
              <p className="pf2-hl">{ov.headline}</p>
              <p className="pf2-meta">{ov.location || tr('pf2.loc')} · {tr('pf2.event')}</p>
              <p className="pf2-meta"><b>{(ov.connection_count === 1 ? tr('pf2.conn1') : tr('pf2.conns', { n: ov.connection_count }))}</b></p>
              {ov.is_me && <div className="pf2-btns"><button className="pf2-out-btn" onClick={openEdit}>{tr('pe.edit')}</button></div>}
              {!ov.is_me && (
                <div className="pf2-btns">
                  {btn}
                  <button className="pf2-out-btn" onClick={() => document.getElementById('pf2-skills')?.scrollIntoView({ behavior: 'smooth' })}>{tr('pf2.endorse')}</button>
                  <span className="pf2-morew">
                    <button className="pf2-round" aria-label={tr('pf2.more')} title={tr('pf2.more')} onClick={() => setMenu(!menu)}>⋯</button>
                    {menu && <button className="pf2-menu" onClick={copyLink}>{tr('pf2.copy')}</button>}
                  </span>
                </div>
              )}
              {ready && !me && <a className="cta block" href="/me" onClick={(e) => { e.preventDefault(); go('/me') }}>{tr('pf.join')}</a>}
            </div>
          </section>
          {ov.is_me && (
            <section className="pf2-card pf2-pad">
              <h2 className="pf2-h">{tr('pf2.tools')}</h2>
              <div className="pf-tools">
                <button className="ghost" onClick={() => { setDraft(ov.about); setEditing(true) }}>{tr('pf.edit')}</button>
                <label className="file">{tr('pf.photo')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { photo(e.target.files?.[0]); e.target.value = '' }} /></label>
                <label><input type="checkbox" checked={!!av.open_to_work} onChange={toggleOtw} /> {tr('pf.open_to_work')}</label>
                <button className="ghost" onClick={copyLink}>{tr('pf2.copy')}</button>
              </div>
            </section>
          )}
          {pe && (
            <section className="pf2-card pf2-pad pf2-form">
              <h2 className="pf2-h">{tr('pe.title')}</h2>
              <label>{tr('pe.name')} <span className="counter">{pe.name.length}/24</span><input maxLength={24} value={pe.name} onChange={(e) => setPe({ ...pe, name: e.target.value })} /></label>
              <label>{tr('pe.headline')} <span className="counter">{pe.headline.length}/80</span><input maxLength={80} value={pe.headline} onChange={(e) => setPe({ ...pe, headline: e.target.value })} /></label>
              <label>{tr('pe.location')} <span className="counter">{pe.location.length}/40</span><input maxLength={40} value={pe.location} placeholder={tr('pf2.loc')} onChange={(e) => setPe({ ...pe, location: e.target.value })} /></label>
              <label>{tr('pe.about')} <span className="counter">{pe.about.length}/160</span><textarea rows={3} maxLength={160} value={pe.about} onChange={(e) => setPe({ ...pe, about: e.target.value })} /></label>
              <h3>{tr('pe.exp')}</h3>
              {pe.exp.map((x, i) => {
                const set = (k: keyof Exp, v: string) => setPe({ ...pe, exp: pe.exp.map((y, j) => (j === i ? { ...y, [k]: v } : y)) })
                return (
                  <div className="pf2-xe" key={i}>
                    <label>{tr('pe.role')} <span className="counter">{x.role.length}/60</span><input maxLength={60} value={x.role} onChange={(e) => set('role', e.target.value)} /></label>
                    <label>{tr('pe.company')} <span className="counter">{x.company.length}/60</span><input maxLength={60} value={x.company} onChange={(e) => set('company', e.target.value)} /></label>
                    <label>{tr('pe.dates')} <span className="counter">{x.dates.length}/40</span><input maxLength={40} value={x.dates} onChange={(e) => set('dates', e.target.value)} /></label>
                    <label>{tr('pe.desc')} <span className="counter">{x.desc.length}/120</span><input maxLength={120} value={x.desc} onChange={(e) => set('desc', e.target.value)} /></label>
                    <button className="ghost" onClick={() => setPe({ ...pe, exp: pe.exp.filter((_, j) => j !== i) })}>{tr('pe.remove')}</button>
                  </div>
                )
              })}
              {pe.exp.length < 3 && <button className="ghost" onClick={() => setPe({ ...pe, exp: [...pe.exp, { role: '', company: '', dates: '', desc: '' }] })}>{tr('pe.add')}</button>}
              <div className="c-row"><button className="ghost" onClick={() => setPe(null)}>{tr('pf.cancel')}</button>
                <button className="cta small" disabled={busy || !pe.name.trim() || !pe.headline.trim() || pe.exp.some((x) => !x.role.trim())} onClick={savePe}>{tr('pf.save')}</button></div>
            </section>
          )}
          <section className="pf2-card pf2-pad">
            <h2 className="pf2-h">{tr('pf2.about')}</h2>
            {editing ? (
              <div className="about-edit">
                <textarea rows={3} maxLength={160} value={draft} autoFocus onChange={(e) => setDraft(e.target.value)} />
                <div className="c-row"><span className="counter">{draft.length}/160</span>
                  <button className="ghost" onClick={() => setEditing(false)}>{tr('pf.cancel')}</button>
                  <button className="cta small" disabled={busy} onClick={saveAbout}>{tr('pf.save')}</button></div>
              </div>
            ) : (
              <p className={`pf2-about${more ? '' : ' clamp'}`}>{ov.about || (ov.is_me ? tr('pf.about_me') : tr('pf2.about_def'))}
                {' '}<button className="pf2-link" onClick={() => setMore(!more)}>{more ? tr('pf2.see_less') : tr('pf2.see_more')}</button></p>
            )}
            {counts.length > 0 && (
              <div className="pf2-top"><span className="pf2-dia">◆</span><span><b>{tr('pf2.top_skills')}</b><br />{[...counts].sort((x, y) => y.cnt - x.cnt).slice(0, 2).map((c) => c.label).join(' · ')}</span></div>
            )}
          </section>
          {feat && (
            <section className="pf2-card pf2-pad">
              <h2 className="pf2-h">{tr('pf2.featured')}</h2>
              <div className="pf2-feat"><p>{feat.body}</p><small>{tr('pf2.react', { n: feat.congrats + feat.insightful + feat.love + feat.laugh })} · 👏 {feat.congrats} 💡 {feat.insightful} ❤️ {feat.love} 😂 {feat.laugh}</small></div>
            </section>
          )}
          <section className="pf2-card pf2-pad">
            <h2 className="pf2-h">{tr('pf2.exp')}</h2>
            {(ov.experience ?? []).length > 0 ? (ov.experience ?? []).map((x, i) => (
              <div className="pf2-exp" key={i}>
                <span className="pf2-logo">{(x.company || x.role).slice(0, 1).toUpperCase()}</span>
                <div><b>{x.role}</b>{x.company && <p>{x.company}</p>}{x.dates && <p className="pf2-meta">{x.dates}</p>}{x.desc && <p>{x.desc}</p>}</div>
              </div>
            )) : (
              <div className="pf2-exp">
                <span className="pf2-logo">{tr('pf2.out')}</span>
                <div><b>{ov.headline.split(' | ')[0]}</b><p>{tr('pf2.exp_co')}</p><p className="pf2-meta">{tr('pf2.exp_dates')}</p><p>{tr('pf2.exp_line')}</p>
                  {ov.is_me && <button className="pf2-link" onClick={openEdit}>{tr('pe.add_prompt')}</button>}</div>
              </div>
            )}
          </section>
          <section className="pf2-card pf2-pad" id="pf2-skills">
            <h2 className="pf2-h">{tr('pf2.skills')}</h2>
            {counts.length === 0 ? (
              <>
                <p className="empty">{tr('pf2.no_skills')}</p>
                <SkillsPanel person={ov} skills={skills} canEndorse={!!me} isMe={ov.is_me} toast={toast} onChanged={() => { load(); loadSk() }} onJoin={() => go('/')} />
              </>
            ) : [...counts].sort((x, y) => y.cnt - x.cnt).map((c) => {
              const who = [...new Set(endr.filter((e) => e.skill_id === c.skill_id).map((e) => e.from_id))]
              const first = byId[who[0]]?.name ?? ''
              return (
                <div className="pf2-sk" key={c.skill_id}>
                  <div>
                    <b>{c.label}</b>
                    {first && <p className="pf2-meta">{c.cnt > 1 ? tr('pf2.by_n', { a: first, n: c.cnt - 1 }) : tr('pf2.by', { a: first })}</p>}
                    <div className="pf2-avs">{who.slice(0, 3).map((w) => <Av key={w} id={w} emoji={byId[w]?.emoji ?? '🙂'} cls="sm" />)}</div>
                    <p className="pf2-meta">👥 {(c.cnt === 1 ? tr('pf2.n_end1') : tr('pf2.n_end', { n: c.cnt }))}</p>
                  </div>
                  {!ov.is_me && <button className="pf2-out-btn" disabled={c.endorsed_by_me || !me} onClick={() => doEndorse(c.skill_id, c.label)}>{c.endorsed_by_me ? tr('pf2.endorsed') : tr('pf2.endorse')}</button>}
                </div>
              )
            })}
          </section>
          <section className="pf2-card pf2-pad">
            <h2 className="pf2-h">{tr('pf2.activity')}</h2>
            {posts ? <Posts myId={me?.id} posts={posts} canReact={!!me} onCommented={reload} toast={toast} onReact={(pid, k) => toggle(pid, k).catch((e) => toast(friendlyError(e)))} />
              : <p className="empty">{tr('pf.posts_down')}</p>}
          </section>
        </>
      )}
    </div>
  )
}
