import { useEffect, useState } from 'react'
import { dismissedPromo, dismissPromo, onPromoNudge, PROMO_URL, usePromoActive } from '../lib/promo'
import { tr } from '../lib/i18n'

export function PromotedPost() {
  const active = usePromoActive()
  const [gone, setGone] = useState(dismissedPromo)
  const [joke, setJoke] = useState(false)
  useEffect(() => {
    if (!joke) return
    const i = setTimeout(() => setJoke(false), 3000)
    return () => clearTimeout(i)
  }, [joke])
  if (!active) return null
  if (joke) return <p className="promo-joke">{tr('promo.joke')}</p>
  if (gone) return null
  return (
    <article className="post promo-post">
      <div className="promo-head">
        <span className="promo-av" aria-hidden="true">Out</span>
        <div><b>{tr('promo.name')}</b><small>{tr('promo.headline')}</small><small className="promo-tag">{tr('promo.label')}</small></div>
      </div>
      <p className="p-body">{tr('promo.body')}</p>
      <p className="promo-close">{tr('promo.close')}</p>
      <div className="promo-actions">
        <a className="cta small" href={PROMO_URL} target="_blank" rel="noopener noreferrer">{tr('promo.apply')}</a>
        <button className="promo-no" onClick={() => { dismissPromo(); setGone(true); setJoke(true) }}>{tr('promo.no')}</button>
      </div>
    </article>
  )
}

export function PromoNudge() {
  const active = usePromoActive()
  const [show, setShow] = useState(false)
  useEffect(() => onPromoNudge(() => setShow(true)), [])
  if (!active || !show) return null
  return (
    <div className="promo-nudge" role="status">
      <span>{tr('promo.nudge')}</span>
      <a className="cta small" href={PROMO_URL} target="_blank" rel="noopener noreferrer">{tr('promo.vote')}</a>
      <button aria-label={tr('promo.dismiss')} onClick={() => setShow(false)}>x</button>
    </div>
  )
}

export function PromoTicker() {
  const active = usePromoActive()
  const [i, setI] = useState(0)
  const [vis, setVis] = useState(true)
  useEffect(() => {
    const t = setInterval(() => {
      setVis(false)
      setTimeout(() => { setI((n) => (n + 1) % 5); setVis(true) }, 400)
    }, 6000)
    return () => clearInterval(t)
  }, [])
  if (!active) return null
  return (
    <div className="promo-ticker">
      <span className={`pt-line${vis ? '' : ' off'}`}>{tr(`promo.t${i}` as 'promo.t0')}</span>
      <b>supabase.com/builderday/city/seoul</b>
    </div>
  )
}
