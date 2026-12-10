import { useEffect, useState, type ReactNode } from 'react'
import Av from './Av'
import Logo from './Logo'
import TopVoices from './TopVoices'
import { useApp } from '../lib/app'
import { LangToggle, useLang } from '../lib/i18n'
import { go } from '../lib/nav'
import { useTop } from '../lib/useData'
import { PromoNudge } from './Promo'

export type Tab = 'home' | 'network' | 'notifications' | 'messages' | 'me'
const NAV: { k: Tab; path: string; icon: string }[] = [
  { k: 'home', path: '/', icon: '🏠' },
  { k: 'network', path: '/network', icon: '👥' },
  { k: 'notifications', path: '/notifications', icon: '🔔' },
  { k: 'messages', path: '/messages', icon: '💬' },
  { k: 'me', path: '/me', icon: '🙂' },
]

function useWide() {
  const [w, setW] = useState(() => matchMedia('(min-width:1200px)').matches)
  useEffect(() => {
    const m = matchMedia('(min-width:1200px)')
    const f = () => setW(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return w
}

function RightCol() {
  const { t } = useLang()
  const { top } = useTop(5, 15000)
  return <aside className="rightcol"><section className="card"><h2>{t('app.top_voices')}</h2><TopVoices top={top} /></section></aside>
}

export default function Shell({ tab, path, children }: { tab: Tab; path: string; children: ReactNode }) {
  const { t } = useLang()
  const { me, ready, q, setQ, notifUnread, dmUnread } = useApp()
  const wide = useWide()
  const badge = (k: Tab) => (k === 'notifications' ? notifUnread : k === 'messages' ? dmUnread : 0)
  const link = (n: (typeof NAV)[number], cls: string) => {
    const b = badge(n.k)
    return (
      <a key={n.k} href={n.path} className={`${cls}${tab === n.k ? ' on' : ''}`} aria-current={tab === n.k ? 'page' : undefined}
        onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go(n.path) }}>
        <span className="ic">{n.icon}{b > 0 && <i className="dot">{b > 9 ? '9+' : b}</i>}</span>
        <span className="lb">{t(`nav.${n.k}`)}</span>
      </a>
    )
  }
  const items = (cls: string) => NAV.map((n) => link(n, cls))

  return (
    <div className="shell">
      <div className="banner">
        <a href="/" className="logo-a" aria-label="LinkedOut" onClick={(e) => { e.preventDefault(); go('/') }}><Logo /></a>
        <form className="b-search" onSubmit={(e) => { e.preventDefault(); if (path !== '/network') go('/network') }}>
          <input value={q} placeholder={t('nav.search')} aria-label={t('nav.search')}
            onChange={(e) => { setQ(e.target.value); if (path !== '/network') go('/network') }} />
        </form>
        <LangToggle />
        {me ? <a className="b-me" href="/me" onClick={(e) => { e.preventDefault(); go('/me') }} title={me.name}><Av id={me.id} emoji={me.emoji} /></a>
          : ready && <button className="cta small b-join" onClick={() => go('/me')}>{t('nav.join')}</button>}
      </div>
      <div className="shell-body">
        <nav className="side">
          {me ? (
            <a className="side-card" href="/me" onClick={(e) => { e.preventDefault(); go('/me') }}>
              <Av id={me.id} emoji={me.emoji} cls="lg" /><b>{me.name}</b><small>{me.headline}</small>
            </a>
          ) : ready && <button className="cta" onClick={() => go('/me')}>{t('app.join_cta')}</button>}
          {items('nv')}
        </nav>
        <main className="main">{children}</main>
        {wide && path !== '/network' && <RightCol />}
      </div>
      <PromoNudge />
      <nav className="tabbar">{items('tb')}</nav>
    </div>
  )
}
