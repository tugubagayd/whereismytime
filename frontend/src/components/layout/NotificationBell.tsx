import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { notificationApi } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import type { AppNotification } from '../../types'
import { LOCALE } from '../../utils/format'
import { Icon } from '../ui/Icon'

const typeIcon: Record<string, { icon: string; tone: string }> = {
  FOCUS_COMPLETED: { icon: 'verified', tone: 'bg-tertiary-fixed/70 text-tertiary' },
  OPEN_TASKS: { icon: 'assignment_late', tone: 'bg-warning-container text-on-warning-container' },
  RECOMMENDATION: { icon: 'lightbulb', tone: 'bg-primary-fixed text-primary' },
}

/** Header bell: unread badge and a dropdown of the latest notifications (refreshed on page change and when opened). */
export function NotificationBell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const list = useApi(() => notificationApi.list(), [pathname])
  const ref = useRef<HTMLDivElement>(null)
  const { reload } = list

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const toggle = () => {
    if (!open) void reload()
    setOpen((o) => !o)
  }

  const openItem = async (n: AppNotification) => {
    setOpen(false)
    if (!n.read) await notificationApi.markRead(n.id).catch(() => undefined)
    void reload()
    if (n.link) navigate(n.link)
  }

  const markAll = async () => {
    await notificationApi.markAllRead().catch(() => undefined)
    void reload()
  }

  const unread = list.data?.unreadCount ?? 0
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative rounded-lg p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
      >
        <Icon name="notifications" size={22} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-on-primary tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl bg-surface-container-lowest shadow-lg ring-1 ring-outline-variant/60">
          <div className="flex items-center justify-between border-b border-outline-variant/40 px-4 py-3">
            <span className="text-title-md text-on-surface">Notifications</span>
            {unread > 0 && (
              <button onClick={() => void markAll()} className="text-label-md text-primary hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto p-2">
            {list.data?.items.length === 0 && <li className="px-3 py-6 text-center text-body-sm text-on-surface-variant">You are all caught up.</li>}
            {list.data?.items.map((n) => {
              const t = typeIcon[n.type] ?? { icon: 'notifications', tone: 'bg-surface-container-high text-on-surface-variant' }
              return (
                <li key={n.id}>
                  <button onClick={() => void openItem(n)} className="flex w-full gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-surface-container-low">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.tone}`}>
                      <Icon name={t.icon} size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={`truncate text-title-md ${n.read ? 'text-on-surface-variant' : 'text-on-surface'}`}>{n.title}</span>
                        {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                      </span>
                      <span className="block text-body-sm text-on-surface-variant">{n.message}</span>
                      <span className="block text-label-sm text-outline">
                        {new Date(n.createdAt).toLocaleString(LOCALE, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
