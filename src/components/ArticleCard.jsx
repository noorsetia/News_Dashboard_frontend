import React, { useState } from 'react'

const API_ROOT = import.meta.env.VITE_API_ROOT || ''

function timeAgo(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const diff = Math.floor((Date.now() - d.getTime()) / 1000)
  if (diff < 60) return `${diff}s`
  if (diff < 3600) return `${Math.floor(diff / 60)}m`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`
  return `${Math.floor(diff / 86400)}d`
}

function truncate(text, n = 220) {
  if (!text) return ''
  return text.length > n ? text.slice(0, n).trim() + '…' : text
}

// Simple extractive summarizer: split into sentences, score by word frequency, return top N sentences
function extractiveSummary(text, maxSentences = 4) {
  if (!text) return ''
  // split into sentences (simple regex)
  const sentences = text
    .replace(/\n/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (sentences.length === 0) return ''
  if (sentences.length <= maxSentences) return sentences.join(' ')

  // build word frequency
  const stopwords = new Set(['the','is','in','and','to','of','a','for','on','that','this','it','as','with','are','was','be','by','an','or','from','at','which','but','has','have'])
  const freq = {}
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  for (const w of words) {
    if (stopwords.has(w) || w.length < 3) continue
    freq[w] = (freq[w] || 0) + 1
  }

  // score sentences
  const scored = sentences.map((s, idx) => {
    const ws = s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
    let score = 0
    for (const w of ws) {
      if (freq[w]) score += freq[w]
    }
    // boost shorter sentences slightly
    score = score / Math.sqrt(ws.length || 1)
    return { idx, sentence: s, score }
  })

  scored.sort((a, b) => b.score - a.score)
  const top = scored.slice(0, maxSentences).sort((a, b) => a.idx - b.idx)
  return top.map((t) => t.sentence).join(' ')
}

export default function ArticleCard({ article, isSaved, onSave, onRemove }) {
  const { title, url, source, provider, time, description, image, original } = article
  const [showSummary, setShowSummary] = useState(false)
  const [summaryText, setSummaryText] = useState('')
  const [summarizing, setSummarizing] = useState(false)

  const handleSummarize = async () => {
    if (showSummary) {
      setShowSummary(false)
      return
    }
    if (summaryText) {
      setShowSummary(true)
      return
    }

    setSummarizing(true)
    try {
      // prefer available content fields
      let text = ''
      if (original && original.content) text = original.content
      else if (description && description.length > 40) text = description
      else if (original && original.description) text = original.description
      else if (original && original.story_text) text = original.story_text
      else if (title) text = title

      // If no text available, try to fetch plain text from the article URL (best-effort, may be blocked by CORS)
      if (!text && url) {
        try {
          const res = await fetch(url)
          const html = await res.text()
          // naive extraction: strip tags
          text = html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ')
          // trim to reasonable size (increase to 4000 chars for better summaries)
          text = text.slice(0, 4000)
        } catch (e) {
          // ignore fetch errors due to CORS
        }
      }

      // Prefer server-side summarization if available and URL is present
      if (url && API_ROOT) {
        try {
          const srv = await fetch(`${API_ROOT.replace(/\/+$/,'')}/api/summarize?url=${encodeURIComponent(url)}`)
          if (srv.ok) {
            const js = await srv.json()
            if (js && js.summary) {
              setSummaryText(js.summary)
              setShowSummary(true)
              setSummarizing(false)
              return
            }
          }
        } catch (e) {
          // ignore server errors and fallback to client-side summarizer
        }
      }

      if (!text) {
        setSummaryText('No content available to summarize.')
        setShowSummary(true)
        setSummarizing(false)
        return
      }

      // determine summary length from user preference (concise/normal/verbose)
      const verbosity = localStorage.getItem('pref_summary_verbosity') || 'normal'
      const map = { concise: 2, normal: 4, verbose: 6 }
      const maxSent = map[verbosity] || 4

      // create extractive summary
      const s = extractiveSummary(text, maxSent)
      setSummaryText(s || 'Could not generate summary.')
      setShowSummary(true)
    } catch (e) {
      setSummaryText('Error generating summary.')
      setShowSummary(true)
    } finally {
      setSummarizing(false)
    }
  }

  // normalize provider name for css class
  const provClass = `provider-${(provider || 'auto').toString().toLowerCase().replace(/[^a-z0-9_-]/g, '')}`

  return (
    <article className="card article-card fade-in">
      <div className="card-top">
        {image ? (
          <div className="card-media">
            <img src={image} alt={title} loading="lazy" className="media-img" />
          </div>
        ) : (
          <div className="card-media placeholder">
            <div className="placeholder-text">{(source || 'News').slice(0,1)}</div>
          </div>
        )}

        <div className="card-body">
          <div className="meta-row top-meta">
            <span className={`badge provider ${provClass}`}>{(provider || 'auto').toLowerCase()}</span>
            <span className="muted small">{source || ''}</span>
          </div>
          <a className="card-title" href={url || '#'} target="_blank" rel="noreferrer noopener">
            {title}
          </a>

          <div className="meta-row">
            <span className="dot">•</span>
            <span className="time muted">{timeAgo(time)}</span>
          </div>

          {description ? <p className="desc">{truncate(description, 200)}</p> : null}

          {/* Collapsible summary panel — keep limited height and scroll to avoid layout shift */}
          <div className={`summary-panel ${showSummary ? 'open' : ''}`} aria-hidden={!showSummary}>
            <div className="summary-header">
              <strong>Summary</strong>
              <span className="muted small" style={{ marginLeft: 8 }}>{provider ? provider.toUpperCase() : ''}</span>
            </div>
            <div className="summary-content">
              {summarizing ? (
                <div className="summary-loading">Summarizing…</div>
              ) : (
                <p>{summaryText}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card-actions article-actions">
        {isSaved ? (
          <button className="btn btn-secondary" onClick={onRemove} aria-label="Remove bookmark">
            ★ Saved
          </button>
        ) : (
          <button className="btn" onClick={onSave} aria-label="Save bookmark">
            ☆ Save
          </button>
        )}

        {url ? (
          <a className="btn btn-link" href={url} target="_blank" rel="noreferrer noopener" aria-label="Open article">
            Open
          </a>
        ) : null}

        <button className="btn btn-secondary" onClick={handleSummarize} aria-label="Summarize">
          {showSummary ? 'Hide' : summarizing ? 'Summarizing…' : 'Summarize'}
        </button>
      </div>
    </article>
  )
}
