import React, { useEffect, useState, useRef } from 'react'
import ArticleCard from '../components/ArticleCard'
import newsService from '../services/newsService'
import bookmarkService from '../services/bookmarkService'

export default function Home() {
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [savedIds, setSavedIds] = useState(new Set())

  // search & filters
  const [q, setQ] = useState('')
  const [inputQ, setInputQ] = useState('')
  const [category, setCategory] = useState('')
  const [country, setCountry] = useState('')
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const debounceRef = useRef(null)

  // settings: preferred provider and fetch mode
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [preferredProvider, setPreferredProvider] = useState(localStorage.getItem('pref_provider') || 'auto')
  const [fetchMode, setFetchMode] = useState(localStorage.getItem('pref_fetchMode') || 'auto')

  useEffect(() => {
    // initial load and when filters change
    setPage(0)
    setArticles([])
    setHasMore(true)
    fetchArticles({ reset: true, page: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, category, country, preferredProvider, fetchMode])

  useEffect(() => {
    // load saved ids from bookmark service
    let mounted = true
    bookmarkService.getAll().then((saved) => {
      if (!mounted) return
      const ids = new Set(saved.map((s) => s.url || s.title))
      setSavedIds(ids)
    })
    return () => {
      mounted = false
    }
  }, [])

  // Client-side filtering fallback when provider doesn't support category/country
  function filterArticles(list, categoryVal, countryVal) {
    if ((!categoryVal || categoryVal === '') && (!countryVal || countryVal === '')) return list
    const c = (categoryVal || '').toLowerCase()
    const ct = (countryVal || '').toLowerCase()
    return list.filter((a) => {
      const title = (a.title || '').toLowerCase()
      const desc = (a.description || '').toLowerCase()
      const src = (a.source || '').toLowerCase()
      // attempt to read provider-specific fields
      const orig = a.original || {}
      const origCategory = (orig.category || orig.categories || '').toString().toLowerCase()
      const origCountry = (orig.country || '').toString().toLowerCase()
      let keep = true
      if (c) {
        // match category against known fields or fallback to text matching
        keep = (origCategory && origCategory.includes(c)) || src.includes(c) || title.includes(c) || desc.includes(c)
      }
      if (keep && ct) {
        keep = (origCountry && origCountry.includes(ct)) || src.includes(ct) || title.includes(ct) || desc.includes(ct)
      }
      return keep
    })
  }

  async function fetchArticles({ reset = false, page: p = 0 } = {}) {
    try {
      setLoading(true)
      const list = await newsService.fetchTrending({ q, category, country, page: p, pageSize: 20, provider: preferredProvider, fetchMode })
      // apply client-side fallback filtering so selections always affect results
      const filtered = filterArticles(list, category, country)
      setArticles((prev) => (reset ? filtered : [...prev, ...filtered]))
      setHasMore(filtered.length > 0)
      setLoading(false)
    } catch (err) {
      setError(err.message || 'Failed to load')
      setLoading(false)
    }
  }

  const handleSearchChange = (v) => {
    setInputQ(v)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => setQ(v.trim()), 400)
  }

  const clearSearch = () => {
    setInputQ('')
    setQ('')
  }

  const loadMore = async () => {
    const next = page + 1
    setPage(next)
    setLoading(true)
    try {
      const list = await newsService.fetchTrending({ q, category, country, page: next, pageSize: 20, provider: preferredProvider, fetchMode })
      const filtered = filterArticles(list, category, country)
      setArticles((prev) => [...prev, ...filtered])
      setHasMore(filtered.length > 0)
    } catch (err) {
      setError(err.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  const onSave = async (article) => {
    try {
      const saved = await bookmarkService.save({
        title: article.title || 'Untitled',
        url: article.url || '',
        source: article.source || 'Unknown',
        savedAt: new Date().toISOString(),
      })
      setSavedIds((prev) => new Set(prev).add(saved.url || saved.title))
    } catch (e) {
      console.error('Save failed', e)
      alert('Could not save bookmark')
    }
  }

  const onRemove = async (bookmark) => {
    try {
      await bookmarkService.remove(bookmark)
      setSavedIds((prev) => {
        const s = new Set(prev)
        s.delete(bookmark.url || bookmark.title)
        return s
      })
    } catch (e) {
      console.error('Remove failed', e)
      alert('Could not remove bookmark')
    }
  }

  // settings helpers
  const applyProvider = (p) => {
    setPreferredProvider(p)
    localStorage.setItem('pref_provider', p)
    // notify other components (App header) in same window
    window.dispatchEvent(new CustomEvent('prefs-changed', { detail: { provider: p } }))
  }

  const applyFetchMode = (m) => {
    setFetchMode(m)
    localStorage.setItem('pref_fetchMode', m)
    window.dispatchEvent(new CustomEvent('prefs-changed', { detail: { fetchMode: m } }))
  }

  // respond to header toggle and external prefs changes
  useEffect(() => {
    const onToggle = () => setSettingsOpen((s) => !s)
    const onPrefs = (e) => {
      try {
        const d = e && e.detail ? e.detail : {}
        if (d.provider) setPreferredProvider(d.provider)
        if (d.fetchMode) setFetchMode(d.fetchMode)
      } catch (err) {
        // ignore
      }
    }
    window.addEventListener('toggle-settings', onToggle)
    window.addEventListener('prefs-changed', onPrefs)
    return () => {
      window.removeEventListener('toggle-settings', onToggle)
      window.removeEventListener('prefs-changed', onPrefs)
    }
  }, [])

  return (
    <div>
      <section className="controls search-row">
        <div className="search-group">
          <input
            className="search-input"
            placeholder="Search news, e.g. AI, sports, politics"
            value={inputQ}
            onChange={(e) => handleSearchChange(e.target.value)}
            aria-label="Search"
          />
          {inputQ && <button className="btn btn-secondary" onClick={clearSearch}>Clear</button>}

          <select className="filter" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            <option value="business">Business</option>
            <option value="entertainment">Entertainment</option>
            <option value="general">General</option>
            <option value="health">Health</option>
            <option value="science">Science</option>
            <option value="sports">Sports</option>
            <option value="technology">Technology</option>
          </select>

          <select className="filter" value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">All countries</option>
            <option value="us">United States</option>
            <option value="in">India</option>
            <option value="gb">United Kingdom</option>
            <option value="ca">Canada</option>
            <option value="au">Australia</option>
          </select>

          {/* Settings is available in the header; remove duplicate button here */}
        </div>
      </section>

      {/* Active filter chips */}
      {(category || country) && (
        <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {category && (
            <div className="badge provider" style={{ cursor: 'pointer' }} onClick={() => setCategory('')}>Category: {category} ✕</div>
          )}
          {country && (
            <div className="badge provider" style={{ cursor: 'pointer' }} onClick={() => setCountry('')}>Country: {country} ✕</div>
          )}
        </div>
      )}

      {settingsOpen && (
        <section className="controls settings-panel" style={{ marginTop: 10, marginBottom: 8 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="small muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              Provider:
              <select value={preferredProvider} onChange={(e) => applyProvider(e.target.value)} className="filter">
                <option value="auto">Auto (server → client)</option>
                <option value="newsdata">NewsData</option>
                <option value="newsapi">NewsAPI</option>
                <option value="mediastack">Mediastack</option>
                <option value="gnews">GNews</option>
                <option value="hackernews">HackerNews</option>
              </select>
            </label>
            <label className="small muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              Fetch mode:
              <select value={fetchMode} onChange={(e) => applyFetchMode(e.target.value)} className="filter">
                <option value="auto">Auto</option>
                <option value="server">Server-only</option>
                <option value="client">Client-only</option>
              </select>
            </label>
            <div className="small muted">Current: provider={preferredProvider}, fetchMode={fetchMode}</div>
          </div>
        </section>
      )}

      {loading && articles.length === 0 && (
        <div className="grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div className="card skeleton" key={i} />
          ))}
        </div>
      )}

      {error && <div className="error">{error}</div>}

      {!loading && !error && articles.length === 0 && <div className="empty">No articles found for your query.</div>}

      {!error && (
        <div className="grid">
          {articles.map((a) => (
            <ArticleCard
              key={a.id || a.url || a.title}
              article={{
                title: a.title,
                url: a.url,
                source: a.source,
                provider: a.provider,
                time: a.time,
                description: a.description,
                image: a.image,
                original: a.original,
              }}
              isSaved={savedIds.has(a.url || a.id || a.title)}
              onSave={() => onSave(a)}
              onRemove={() => onRemove({ url: a.url || a.id, title: a.title })}
            />
          ))}
        </div>
      )}

      {!loading && hasMore && (
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <button className="btn" onClick={loadMore}>Load more</button>
        </div>
      )}
    </div>
  )
}
