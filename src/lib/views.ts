import { hasBackend, supabase } from './supabase'

// Batched, deduped impression tracking (joined users only; the caller decides who is eligible).
const sent = new Set<number>()
const queue = new Set<number>()
let timer: ReturnType<typeof setInterval> | undefined
let disabled = false

export function flushViews() {
  if (disabled || !hasBackend) { queue.clear(); return }
  while (queue.size) {
    const ids = [...queue].slice(0, 20)
    ids.forEach((i) => { queue.delete(i); sent.add(i) })
    supabase.rpc('record_views', { p_posts: ids }).then((r) => { if (r.error) disabled = true }, () => { disabled = true })
  }
}

function start() {
  if (timer) return
  timer = setInterval(flushViews, 5000)
  addEventListener('pagehide', flushViews)
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushViews() })
}

/** Counts a view once the element is >=50% visible for >=1s. Returns cleanup. */
export function trackView(el: Element, id: number): () => void {
  if (sent.has(id) || disabled || typeof IntersectionObserver === 'undefined') return () => {}
  start()
  let t: ReturnType<typeof setTimeout> | undefined
  const io = new IntersectionObserver(([e]) => {
    clearTimeout(t)
    if (e.isIntersecting) t = setTimeout(() => { queue.add(id); io.disconnect() }, 1000)
  }, { threshold: 0.5 })
  io.observe(el)
  return () => { clearTimeout(t); io.disconnect() }
}
