import { go } from '../lib/nav'
import { useLang } from '../lib/i18n'

export default function JoinPrompt() {
  const { t } = useLang()
  return (
    <section className="card need">
      <p>{t('need.join')}</p>
      <a className="cta" href="/me" onClick={(e) => { e.preventDefault(); go('/me') }}>{t('join.btn')}</a>
    </section>
  )
}
