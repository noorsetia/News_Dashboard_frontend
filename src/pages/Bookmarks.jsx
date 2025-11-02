import React, { useEffect, useState } from 'react'
import Flashcards from '../components/Flashcards'
import bookmarkService from '../services/bookmarkService'

export default function Bookmarks() {
  const [bookmarks, setBookmarks] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    bookmarkService.getAll().then((list) => {
      if (!mounted) return
      setBookmarks(list)
      setLoading(false)
    })
    return () => {
      mounted = false
    }
  }, [])

  const handleRemove = async (b) => {
    await bookmarkService.remove(b)
    const list = await bookmarkService.getAll()
    setBookmarks(list)
  }

  return (
    <div>
      <section className="controls">
        <h2>Bookmarks</h2>
        <p className="muted">Your saved articles</p>
      </section>

      {loading && <div className="muted">Loading...</div>}

      {!loading && bookmarks.length === 0 && (
        <div className="empty">No bookmarks yet — save articles from the Home tab.</div>
      )}

      {!loading && bookmarks.length > 0 && (
        <Flashcards items={bookmarks} onRemove={handleRemove} />
      )}
    </div>
  )
}
