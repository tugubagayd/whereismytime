import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { activityApi } from '../api/endpoints'
import { ActivityForm } from '../components/activities/ActivityForm'
import { TimerPanel } from '../components/activities/TimerPanel'
import { PageHeader } from '../components/layout/AppLayout'
import { CategoryPill } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Alert, EmptyState, Spinner } from '../components/ui/Feedback'
import { compactControlClass } from '../components/ui/styles'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { errorMessage, useApi } from '../hooks/useApi'
import { useCategories } from '../hooks/useCategories'
import { useConfirm } from '../hooks/useConfirm'
import { useNow } from '../hooks/useNow'
import type { Activity } from '../types'
import { formatDate, formatDuration, formatTime } from '../utils/format'

const PAGE_SIZE = 15

/** Filters can come from the URL (global search links), e.g. /activities?q=gym or ?categoryId=3. */
export function ActivitiesPage() {
  const { search } = useLocation()
  return <ActivitiesView key={search} params={new URLSearchParams(search)} />
}

function ActivitiesView({ params }: { params: URLSearchParams }) {
  const { confirm, dialog } = useConfirm()
  const categories = useCategories()
  const [filters, setFilters] = useState({ from: '', to: '', categoryId: params.get('categoryId') ?? '', q: params.get('q') ?? '' })
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Activity | 'new' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const timer = useApi(() => activityApi.currentTimer(), [])
  const list = useApi(
    () =>
      activityApi.list({
        from: filters.from || undefined,
        to: filters.to || undefined,
        categoryId: filters.categoryId ? Number(filters.categoryId) : undefined,
        q: filters.q || undefined,
        page,
        size: PAGE_SIZE,
      }),
    [filters, page],
  )
  const now = useNow(!!timer.data)

  const refresh = () => {
    void timer.reload()
    void list.reload()
  }

  const updateFilter = (key: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setPage(0)
    setFilters({ ...filters, [key]: e.target.value })
  }

  const remove = async (a: Activity) => {
    if (!(await confirm({ title: 'Delete activity', message: `Delete "${a.name}"? This cannot be undone.`, confirmLabel: 'Delete', danger: true }))) return
    setActionError(null)
    try {
      await activityApi.remove(a.id)
      refresh()
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  const data = list.data
  const hasFilters = Object.values(filters).some(Boolean)

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Activities"
        description="Everything you actually did — recorded with the timer or added manually."
        actions={
          <Button icon="add" onClick={() => setEditing('new')}>
            Add activity
          </Button>
        }
      />

      <TimerPanel running={timer.data} categories={categories.active} onChange={refresh} />

      <Card
        title="Activity History"
        subtitle={data ? `${data.totalElements} ${data.totalElements === 1 ? 'activity' : 'activities'}${hasFilters ? ' match your filters' : ''}` : undefined}
        action={
          hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              icon="filter_alt_off"
              onClick={() => {
                setPage(0)
                setFilters({ from: '', to: '', categoryId: '', q: '' })
              }}
            >
              Clear filters
            </Button>
          )
        }
      >
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-on-surface-variant" />
            <input aria-label="Search" placeholder="Search activities…" className={`${compactControlClass} w-full pl-9`} value={filters.q} onChange={updateFilter('q')} />
          </div>
          <select aria-label="Category" className={compactControlClass} value={filters.categoryId} onChange={updateFilter('categoryId')}>
            <option value="">All categories</option>
            {categories.all.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input aria-label="From" type="date" className={compactControlClass} value={filters.from} onChange={updateFilter('from')} />
          <span className="text-label-sm text-on-surface-variant">to</span>
          <input aria-label="To" type="date" className={compactControlClass} value={filters.to} onChange={updateFilter('to')} />
        </div>

        {actionError && (
          <div className="mb-3">
            <Alert>{actionError}</Alert>
          </div>
        )}
        {list.error && <Alert>{list.error}</Alert>}
        {list.loading && !data && <Spinner />}
        {data && data.content.length === 0 && (
          <EmptyState
            icon={hasFilters ? 'search_off' : 'checklist'}
            title={hasFilters ? 'No activities match these filters' : 'No activities yet'}
            description={hasFilters ? 'Try widening the date range or clearing the search.' : 'Start the timer or add an activity manually to begin.'}
          />
        )}
        {data && data.content.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-separate border-spacing-y-2 text-body-md">
              <thead>
                <tr className="text-left text-label-sm tracking-wider text-outline uppercase">
                  <th className="px-3 py-1 font-medium">Activity</th>
                  <th className="px-3 py-1 font-medium">Category</th>
                  <th className="px-3 py-1 font-medium">Date</th>
                  <th className="px-3 py-1 font-medium">Time</th>
                  <th className="px-3 py-1 text-right font-medium">Duration</th>
                  <th className="px-3 py-1">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.content.map((a) => (
                  <tr key={a.id} className="group bg-surface-container-low/50 transition-colors hover:bg-surface-container-low">
                    <td className="rounded-l-lg px-3 py-3">
                      <p className="text-title-md text-on-surface">{a.name}</p>
                      {a.plannedTaskTitle && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-label-sm text-primary">
                          <Icon name="link" size={14} /> {a.plannedTaskTitle}
                        </p>
                      )}
                      {a.description && <p className="max-w-xs truncate text-body-sm text-on-surface-variant">{a.description}</p>}
                    </td>
                    <td className="px-3 py-3">
                      <CategoryPill category={a.category} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-body-sm text-on-surface-variant">{formatDate(a.activityDate)}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-body-sm text-on-surface-variant tabular-nums">
                      {formatTime(a.startTime)} – {a.endTime ? formatTime(a.endTime) : 'now'}
                    </td>
                    <td className="px-3 py-3 text-right text-label-lg whitespace-nowrap text-on-surface tabular-nums">
                      {a.running ? (
                        <span className="inline-flex items-center gap-1.5 text-primary">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                          {formatDuration((now - new Date(a.startTime).getTime()) / 1000)}
                        </span>
                      ) : (
                        formatDuration(a.durationSeconds)
                      )}
                    </td>
                    <td className="rounded-r-lg px-3 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setEditing(a)}
                        className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                        aria-label={`Edit ${a.name}`}
                        title="Edit"
                      >
                        <Icon name="edit" size={18} />
                      </button>
                      <button
                        onClick={() => void remove(a)}
                        className="rounded-lg p-2 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                        aria-label={`Delete ${a.name}`}
                        title="Delete"
                      >
                        <Icon name="delete" size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-label-md text-on-surface-variant">
            <span>
              Page {data.page + 1} of {data.totalPages}
            </span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" icon="chevron_left" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button variant="secondary" size="sm" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>
                Next <Icon name="chevron_right" size={16} />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Modal open={editing !== null} title={editing === 'new' ? 'Add activity' : 'Edit activity'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <ActivityForm
            activity={editing === 'new' ? undefined : editing}
            categories={categories.all}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              refresh()
            }}
          />
        )}
      </Modal>
      {dialog}
    </div>
  )
}
