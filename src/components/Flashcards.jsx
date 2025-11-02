import React, { useState } from 'react'

export default function Flashcards({ items = [], onRemove }) {
  const [flipped, setFlipped] = useState({})

  const toggle = (id) => {
    setFlipped((s) => ({ ...s, [id]: !s[id] }))
  }

  return (
    <div className="flashcards-grid">
      {items.map((it) => {
        const id = it.id || it.url || it.title
        const front = it.title || 'Untitled'
        const back = it.notes || it.description || it.url || 'No details.'
        return (
          <div
            className={`flashcard ${flipped[id] ? 'is-flipped' : ''}`}
            key={id}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(id) } }}
          >
            <div className="flashcard-inner">
              <div className="flashcard-face flashcard-front" onClick={() => toggle(id)}>
                <div className="flashcard-title">{front}</div>
                <div className="flashcard-meta">{it.source || ''} <span className="dot">•</span> {it.time ? new Date(it.time).toLocaleString() : ''}</div>
              </div>
              <div className="flashcard-face flashcard-back" onClick={() => toggle(id)}>
                <div className="flashcard-back-content">{back}</div>
                <div className="flashcard-actions">
                  {onRemove ? <button className="btn btn-secondary" onClick={(e) => { e.stopPropagation(); onRemove(it) }}>Delete</button> : null}
                  {it.url ? <a className="btn" onClick={(e) => e.stopPropagation()} href={it.url} target="_blank" rel="noreferrer noopener">Open</a> : null}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
