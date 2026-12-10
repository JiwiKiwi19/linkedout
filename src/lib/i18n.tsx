import { createContext, Fragment, useContext, useState, type ReactNode } from 'react'
import { en, ko, type Key } from './dict'
import { KO_DATA } from './koData'

export type Lang = 'en' | 'ko'
const STORE = 'lo-lang'
const dicts: Record<Lang, Record<Key, string>> = { en, ko }

function initial(): Lang {
  try {
    const q = new URLSearchParams(location.search).get('lang')
    if (q === 'ko' || q === 'en') { localStorage.setItem(STORE, q); return q }
    const s = localStorage.getItem(STORE)
    if (s === 'ko' || s === 'en') return s
  } catch { /* storage blocked */ }
  return (navigator.language || '').toLowerCase().startsWith('ko') ? 'ko' : 'en'
}

let cur: Lang = initial()
if (typeof document !== 'undefined') document.documentElement.lang = cur

export const getLang = () => cur

/** Non-hook translate (uses current language). */
export function tr(key: Key, vars?: Record<string, string | number>): string {
  const s = dicts[cur][key] ?? en[key]
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')) : s
}

/** Translate DB-provided English seed content; unknown strings pass through. */
export const tx = (s: string): string => (cur === 'ko' ? KO_DATA[s] ?? s : s)

/** Template with React-node placeholders, e.g. rich(tr('n.endorse'), { who: <b/>, skill: <em/> }). */
export function rich(tpl: string, nodes: Record<string, ReactNode>): ReactNode {
  return tpl.split(/(\{\w+\})/).map((p, i) => {
    const m = p.match(/^\{(\w+)\}$/)
    return <Fragment key={i}>{m ? nodes[m[1]] : p}</Fragment>
  })
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: typeof tr }
const C = createContext<Ctx>({ lang: cur, setLang: () => {}, t: tr })
export const useLang = () => useContext(C)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(cur)
  const setLang = (l: Lang) => {
    cur = l
    try { localStorage.setItem(STORE, l) } catch { /* ignore */ }
    document.documentElement.lang = l
    set(l)
  }
  // keyed so the tree remounts and refetches/re-renders in the new language
  return <C.Provider key={lang} value={{ lang, setLang, t: tr }}>{children}</C.Provider>
}

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang } = useLang()
  return (
    <span className={`lang-toggle ${className}`} role="group" aria-label={tr('lang.label')}>
      <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
      <span aria-hidden>|</span>
      <button className={lang === 'ko' ? 'on' : ''} onClick={() => setLang('ko')}>한국어</button>
    </span>
  )
}
