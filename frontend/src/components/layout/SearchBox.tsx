import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchApi } from '../../api/endpoints'
import type { SearchResults } from '../../types'
import { formatDate } from '../../utils/format'
import { compactControlClass } from '../ui/styles'
import { Icon } from '../ui/Icon'

interface Hit {
  key: string
  icon: string
  label: string
  detail: string
  color: string
  to: string
}

function hits(r: SearchResults): { title: string; items: Hit[] }[] {
  return [
    {
      title: 'Activities',
      items: r.activities.map((a) => ({ key: `a${a.id}`, icon: 'checklist', label: a.name, detail: `${a.categoryName} · ${formatDate(a.date)}`, color: a.categoryColor, to: `/activities?q=${encodeURIComponent(a.name)}` })),
    },
    {
      title: 'Planned tasks',
      items: r.tasks.map((t) => ({ key: `t${t.id}`, icon: 'calendar_today', label: t.title, detail: `${t.categoryName} · ${formatDate(t.date)}`, color: t.categoryColor, to: `/planner?date=${t.date}` })),
    },
    {
      title: 'Categories',
      items: r.categories.map((c) => ({ key: `c${c.id}`, icon: 'label', label: c.name, detail: c.archived ? 'Archived category' : 'Show its activities', color: c.color, to: `/activities?categoryId=${c.id}` })),
    },
  ].filter((g) => g.items.length > 0)
}

/** Global search (design header): searches activities, planned tasks and categories by name. */
export function SearchBox({ onNavigate, className = '' }: { onNavigate?: () => void; className?: string }) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<SearchResults | null>(null)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const query = q.trim()

  // Debounced request while typing (2+ characters).
  useEffect(() => {
    if (query.length < 2) return
    let cancelled = false
    const id = window.setTimeout(() => {
      searchApi
        .search(query)
        .then((r) => !cancelled && setResults(r))
        .catch(() => !cancelled && setResults(null))
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
  }, [query])

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const go = (to: string) => {
    setOpen(false)
    setQ('')
    setResults(null)
    onNavigate?.()
    navigate(to)
  }

  const groups = query.length >= 2 && results?.query === query ? hits(results) : null

  return (
    <div className={`relative ${className}`} ref={ref}>
      <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-on-surface-variant" />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        placeholder="Search activities, tasks…"
        aria-label="Search activities, tasks and categories"
        className={`${compactControlClass} w-full bg-surface-container-low pl-9`}
      />
      {open && query.length >= 2 && (
        <div className="absolute right-0 left-0 z-50 mt-2 max-h-96 min-w-72 overflow-y-auto rounded-xl bg-surface-container-lowest p-2 shadow-lg ring-1 ring-outline-variant/60">
          {!groups ? (
            <p className="px-3 py-4 text-body-sm text-on-surface-variant">Searching…</p>
          ) : groups.length === 0 ? (
            <p className="px-3 py-4 text-body-sm text-on-surface-variant">No matches for “{query}”.</p>
          ) : (
            groups.map((g) => (
              <div key={g.title} className="mb-1">
                <p className="px-3 pt-2 pb-1 text-label-sm tracking-wider text-outline uppercase">{g.title}</p>
                {g.items.map((h) => (
                  <button key={h.key} onClick={() => go(h.to)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-surface-container-low">
                    <Icon name={h.icon} size={18} className="text-on-surface-variant" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-title-md text-on-surface">{h.label}</span>
                      <span className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: h.color }} />
                        {h.detail}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
