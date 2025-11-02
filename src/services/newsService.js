// Unified news service: prefer server-side proxy (API_ROOT) to avoid exposing API keys or CORS issues.

const API_ROOT = import.meta.env.VITE_API_ROOT || ''
const NEWSDATA_KEY = import.meta.env.VITE_NEWSDATA_API_KEY || ''
const NEWSAPI_KEY = import.meta.env.VITE_NEWS_API_KEY || ''
const MEDIASTACK_KEY = import.meta.env.VITE_MEDIASTACK_KEY || ''
const GNEWS_KEY = import.meta.env.VITE_GNEWS_KEY || ''

// map common country codes to friendly names — used as fallback when provider doesn't support country param
const COUNTRY_NAMES = {
  us: 'United States',
  in: 'India',
  gb: 'United Kingdom',
  ca: 'Canada',
  au: 'Australia',
}

async function fetchFromHackerNews({ q = '', page = 0, pageSize = 20 } = {}) {
  const qParam = q ? `&query=${encodeURIComponent(q)}` : ''
  const API = `https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=${pageSize}&page=${page}${qParam}`
  const res = await fetch(API)
  if (!res.ok) throw new Error('Failed to fetch news from Hacker News')
  const data = await res.json()
  return (data.hits || []).map((h) => ({
    id: h.objectID,
    title: h.title || h.story_title || 'Untitled',
    url: h.url || h.story_url || '',
    source: h.author || 'Hacker News',
    provider: 'hackernews',
    time: h.created_at,
    description: h.story_text || h.comment_text || '',
    image: '',
    original: h,
  }))
}

async function fetchFromNewsDataClient({ q = '', category = '', country = '', page = 0 } = {}) {
  const params = new URLSearchParams()
  params.set('apikey', NEWSDATA_KEY)
  if (q) params.set('q', q)
  if (category) params.set('category', category)
  if (country) params.set('country', country)
  params.set('page', String(page + 1))
  const url = `https://newsdata.io/api/1/news?${params.toString()}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('NewsData client fetch failed')
  const data = await res.json()
  return (data.results || []).map((a, i) => ({
    id: a.link || `${Date.now()}-${i}`,
    title: a.title,
    url: a.link,
    source: a.source_id || (a.source && a.source.name) || 'NewsData',
    provider: 'newsdata',
    time: a.pubDate,
    description: a.description || a.content || '',
    image: a.image_url || '',
    original: a,
  }))
}

async function fetchFromNewsAPIClient({ q = '', category = '', country = '', page = 0, pageSize = 20 } = {}) {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (category) params.set('category', category)
  if (country) params.set('country', country)
  params.set('page', String(page + 1))
  params.set('pageSize', String(pageSize))
  params.set('apiKey', NEWSAPI_KEY)
  const url = `https://newsapi.org/v2/top-headlines?${params.toString()}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('NewsAPI client fetch failed')
  const data = await res.json()
  return (data.articles || []).map((a, i) => ({
    id: a.url || `${Date.now()}-${i}`,
    title: a.title,
    url: a.url,
    source: a.source && a.source.name,
    provider: 'newsapi',
    time: a.publishedAt,
    description: a.description || a.content || '',
    image: a.urlToImage || '',
    original: a,
  }))
}

async function fetchFromMediastack({ q = '', category = '', country = '', page = 0, pageSize = 20 } = {}) {
  // Mediastack API: https://mediastack.com/
  const params = new URLSearchParams()
  params.set('access_key', MEDIASTACK_KEY)
  if (q) params.set('keywords', q)
  if (category) params.set('categories', category)
  if (country) params.set('countries', country)
  params.set('limit', String(pageSize))
  params.set('offset', String(page * pageSize))
  const url = `http://api.mediastack.com/v1/news?${params.toString()}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Mediastack fetch failed')
  const data = await res.json()
  return (data.data || []).map((a, i) => ({
    id: a.url || `${Date.now()}-${i}`,
    title: a.title,
    url: a.url,
    source: (a.source || a.author) || 'Mediastack',
    provider: 'mediastack',
    time: a.published_at,
    description: a.description || '',
    image: a.image || '',
    original: a,
  }))
}

async function fetchFromGNews({ q = '', category = '', country = '', page = 0, pageSize = 20 } = {}) {
  // GNews API: https://gnews.io/
  const params = new URLSearchParams()
  params.set('token', GNEWS_KEY)
  if (q) params.set('q', q)
  if (country) params.set('country', country)
  // GNews supports topic param but not category param exactly; use q fallback
  params.set('max', String(pageSize))
  params.set('page', String(page + 1))
  const url = `https://gnews.io/api/v4/top-headlines?${params.toString()}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('GNews fetch failed')
  const data = await res.json()
  return (data.articles || []).map((a, i) => ({
    id: a.url || `${Date.now()}-${i}`,
    title: a.title,
    url: a.url,
    source: (a.source && a.source.name) || 'GNews',
    provider: 'gnews',
    time: a.publishedAt || a.published_at || '',
    description: a.description || '',
    image: a.image || '',
    original: a,
  }))
}

// options: { provider: 'auto'|'newsdata'|'newsapi'|'hackernews'|'mediastack'|'gnews', fetchMode: 'auto'|'server'|'client' }
async function fetchTrending({ q = '', category = '', country = '', page = 0, pageSize = 20, provider = 'auto', fetchMode = 'auto' } = {}) {
  // If fetchMode is 'server' we only try server proxy
  const tryServer = fetchMode === 'server' || (fetchMode === 'auto' && API_ROOT)
  const tryClient = fetchMode === 'client' || (fetchMode === 'auto' && !API_ROOT)

  // helper to build an effective query for providers that only support textual queries (eg. HackerNews)
  const countryName = country ? (COUNTRY_NAMES[country.toLowerCase()] || country) : ''
  const buildQueryWithCountry = (baseQ) => {
    if (!countryName) return baseQ
    return baseQ ? `${baseQ} ${countryName}` : countryName
  }

  // If provider preference is explicit and fetchMode allows client, try the selected client provider directly
  if (tryClient && provider !== 'auto') {
    if (provider === 'newsdata' && NEWSDATA_KEY) {
      try {
        return await fetchFromNewsDataClient({ q, category, country, page })
      } catch (e) {
        console.warn('Preferred NewsData client fetch failed', e.message)
      }
    }
    if (provider === 'newsapi' && NEWSAPI_KEY) {
      try {
        return await fetchFromNewsAPIClient({ q, category, country, page, pageSize })
      } catch (e) {
        console.warn('Preferred NewsAPI client fetch failed', e.message)
      }
    }
    if (provider === 'mediastack' && MEDIASTACK_KEY) {
      try {
        return await fetchFromMediastack({ q, category, country, page, pageSize })
      } catch (e) {
        console.warn('Preferred Mediastack client fetch failed', e.message)
      }
    }
    if (provider === 'gnews' && GNEWS_KEY) {
      try {
        return await fetchFromGNews({ q, category, country, page, pageSize })
      } catch (e) {
        console.warn('Preferred GNews client fetch failed', e.message)
      }
    }
    if (provider === 'hackernews') {
      try {
        // HackerNews doesn't support country param; include country name in text query
        const qWithCountry = buildQueryWithCountry(q)
        return await fetchFromHackerNews({ q: qWithCountry, page, pageSize })
      } catch (e) {
        console.warn('Preferred Hacker News fetch failed', e.message)
      }
    }
    // fallthrough to other attempts
  }

  // Try server proxy first when allowed
  if (tryServer) {
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (category) params.set('category', category)
      if (country) params.set('country', country)
      if (provider) params.set('provider', provider)
      params.set('page', String(page))
      params.set('pageSize', String(pageSize))
      const url = `${API_ROOT.replace(/\/+$/,'')}/api/news?${params.toString()}`
      const res = await fetch(url)
      if (res.ok) {
        const data = await res.json()
        const prov = data.provider || 'server'
        return (data.articles || []).map((a, i) => ({
          id: a.id || `${Date.now()}-${i}`,
          title: a.title,
          url: a.url,
          source: a.source,
          provider: a.provider || prov,
          time: a.time,
          description: a.description || '',
          image: a.image || '',
          original: a.original || {},
        }))
      }
      const txt = await res.text().catch(() => '')
      console.warn('Server proxy returned non-OK', res.status, txt)
    } catch (err) {
      console.warn('Server proxy fetch failed', err.message)
    }
    // If server tried and failed and fetchMode was 'server' we should throw
    if (fetchMode === 'server') throw new Error('Server proxy unavailable')
  }

  // Client-side providers (fallback or explicit)
  // If provider preference is explicit, we tried above; now try all in order
  if (tryClient) {
    // Try NewsData client
    if (NEWSDATA_KEY) {
      try {
        return await fetchFromNewsDataClient({ q, category, country, page })
      } catch (e) {
        console.warn('NewsData client fetch error', e.message)
      }
    }
    // Try Mediastack
    if (MEDIASTACK_KEY) {
      try {
        return await fetchFromMediastack({ q, category, country, page, pageSize })
      } catch (e) {
        console.warn('Mediastack client fetch error', e.message)
      }
    }
    // Try NewsAPI client
    if (NEWSAPI_KEY) {
      try {
        return await fetchFromNewsAPIClient({ q, category, country, page, pageSize })
      } catch (e) {
        console.warn('NewsAPI client fetch error', e.message)
      }
    }
    // Try GNews
    if (GNEWS_KEY) {
      try {
        return await fetchFromGNews({ q, category, country, page, pageSize })
      } catch (e) {
        console.warn('GNews client fetch error', e.message)
      }
    }
    // Fallback to Hacker News — include country name in query so selection influences results
    try {
      const qWithCountry = buildQueryWithCountry(q)
      return await fetchFromHackerNews({ q: qWithCountry, page, pageSize })
    } catch (e) {
      console.warn('Hacker News fetch error', e.message)
      throw new Error('No news provider available')
    }
  }

  throw new Error('No news provider available')
}

export default { fetchTrending }
