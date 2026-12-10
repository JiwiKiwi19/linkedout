import { useEffect, useState } from 'react'

export const PROMO_UNTIL = Date.parse('2026-12-10T12:12:48Z')
export const PROMO_URL = 'https://supabase.com/builderday/city/seoul'
export const promoActive = () => Date.now() < PROMO_UNTIL

/** Re-evaluates on mount and every 30s so long-lived pages expire the promo. */
export function usePromoActive(): boolean {
  const [on, setOn] = useState(promoActive)
  useEffect(() => {
    setOn(promoActive())
    const i = setInterval(() => setOn(promoActive()), 30000)
    return () => clearInterval(i)
  }, [])
  return on
}

const NUDGE_EVENT = 'lo-promo-nudge'
const NUDGE_KEY = 'lo-promo-nudge-shown'
const sget = (k: string) => { try { return sessionStorage.getItem(k) } catch { return '1' } }
const sset = (k: string) => { try { sessionStorage.setItem(k, '1') } catch { /* blocked */ } }

/** Call after a successful endorsement or post. Fires at most once per session. */
export function promoNudge() {
  if (!promoActive() || sget(NUDGE_KEY)) return
  sset(NUDGE_KEY)
  window.dispatchEvent(new Event(NUDGE_EVENT))
}
export const onPromoNudge = (fn: () => void) => {
  window.addEventListener(NUDGE_EVENT, fn)
  return () => window.removeEventListener(NUDGE_EVENT, fn)
}

export const dismissedPromo = () => { try { return localStorage.getItem('lo-promo-post-dismissed') === '1' } catch { return false } }
export const dismissPromo = () => { try { localStorage.setItem('lo-promo-post-dismissed', '1') } catch { /* blocked */ } }
