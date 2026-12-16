import { useState } from 'react'
import styles from './CodeBlock.module.css'

import { useLanguage } from '../language.jsx'

export default function CodeBlock({ code, language }) {
  const ar = useLanguage().lang === "ar"
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Буфер обмена недоступен (например, не HTTPS) — просто ничего не делаем.
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.bar}>
        <span className={styles.lang}>{language || 'code'}</span>
        <button type="button" className={styles.copy} onClick={handleCopy}>
          {ar ? (copied ? 'تم النسخ' : 'نسخ') : (copied ? 'Скопировано' : 'Копировать')}
        </button>
      </div>
      <pre dir="ltr" className={styles.pre}>
        <code>{code}</code>
      </pre>
    </div>
  )
}
