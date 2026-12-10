import { useEffect, useState, type ReactNode } from 'react'

export function go(path: string) {
  if (location.pathname === path) return
  history.pushState({}, '', path)
  window.dispatchEvent(new Event('lo-nav'))
  window.scrollTo(0, 0)
}

export function usePath() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const f = () => setPath(location.pathname)
    window.addEventListener('lo-nav', f)
    window.addEventListener('popstate', f)
    return () => { window.removeEventListener('lo-nav', f); window.removeEventListener('popstate', f) }
  }, [])
  return path
}

export function PLink({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const href = `/p/${id}`
  return (
    <a className={className ? `plink ${className}` : 'plink'} href={href}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); e.stopPropagation(); go(href) }}>
      {children}
    </a>
  )
}
