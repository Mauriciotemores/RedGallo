
'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import { createClient } from '@/lib/supabase/client'

type EventType = 'casino' | 'live'

type CasinoEvent = {
  id: number
  fecha: string
  gallera: string
  tipo: 'casino'
}

type LiveEvent = {
  id: number
  fecha: string
  gallera: string
  tipo: 'live'
}

type EventItem = CasinoEvent | LiveEvent

type EventForm = {
  tipo: EventType
  fecha: string
  hora: string
  gallera: string
}

const emptyForm: EventForm = {
  tipo: 'casino',
  fecha: '',
  hora: '18:00',
  gallera: '',
}

function localDateString(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function localTimeString(date: Date) {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${hours}:${minutes}`
}

function toLocalDateTime(value: string) {
  const date = new Date(value)

  return {
    fecha: localDateString(date),
    hora: localTimeString(date),
  }
}

function getMonthKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')

  return `${year}-${month}`
}

function getDateFromKey(value: string) {
  const [year, month, day] = value.split('-').map(Number)

  return new Date(year, month - 1, day)
}

function getMonthLabel(value: string) {
  const [year, month] = value.split('-').map(Number)

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, 1))
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function EventsPage() {
  const supabase = useMemo(() => createClient(), [])

  const [events, setEvents] = useState<EventItem[]>([])
  const [form, setForm] = useState<EventForm>(emptyForm)

  const [today, setToday] = useState('')
  const [monthCursor, setMonthCursor] = useState('')

  const [editing, setEditing] = useState<{
    id: number
    tipo: EventType
  } | null>(null)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Read the current date only after the component mounts.
  useEffect(() => {
    const now = new Date()
    const currentDate = localDateString(now)

    setToday(currentDate)
    setMonthCursor(getMonthKey(now))

    setForm((current) => ({
      ...current,
      fecha: current.fecha || currentDate,
    }))
  }, [])

  const loadEvents = useCallback(async () => {
    setLoading(true)
    setError('')

    const [casinoResult, liveResult] = await Promise.all([
      supabase
        .from('eventos_casino')
        .select('id, fecha, gallera')
        .order('fecha', { ascending: true }),

      supabase
        .from('eventos_live')
        .select('id, fecha, gallera')
        .order('fecha', { ascending: true }),
    ])

    if (casinoResult.error || liveResult.error) {
      setError(
        casinoResult.error?.message ??
          liveResult.error?.message ??
          'Unable to load events.'
      )
      setLoading(false)
      return
    }

    const casinoEvents: CasinoEvent[] = (
      casinoResult.data ?? []
    ).map((event) => ({
      ...event,
      tipo: 'casino',
    }))

    const liveEvents: LiveEvent[] = (
      liveResult.data ?? []
    ).map((event) => ({
      ...event,
      tipo: 'live',
    }))

    setEvents(
      [...casinoEvents, ...liveEvents].sort(
        (a, b) =>
          new Date(a.fecha).getTime() -
          new Date(b.fecha).getTime()
      )
    )

    setLoading(false)
  }, [supabase])

  useEffect(() => {
    void loadEvents()
  }, [loadEvents])

  function resetForm() {
    setForm({
      ...emptyForm,
      fecha: today,
    })

    setEditing(null)
  }

  function changeMonth(amount: number) {
    if (!monthCursor) return

    const [year, month] = monthCursor.split('-').map(Number)
    const nextMonth = new Date(year, month - 1 + amount, 1)

    setMonthCursor(getMonthKey(nextMonth))
  }

  function selectCalendarDate(date: string) {
    setForm((current) => ({
      ...current,
      fecha: date,
    }))
  }

  async function saveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    setSaving(true)
    setError('')

    if (!form.gallera.trim() || !form.fecha || !form.hora) {
      setError('Complete all required fields.')
      setSaving(false)
      return
    }

    const localDateTime = new Date(
      `${form.fecha}T${form.hora}:00`
    )

    if (Number.isNaN(localDateTime.getTime())) {
      setError('Please enter a valid date and time.')
      setSaving(false)
      return
    }

    const payload = {
      fecha: localDateTime.toISOString(),
      gallera: form.gallera.trim(),
    }

    const table =
      form.tipo === 'casino'
        ? 'eventos_casino'
        : 'eventos_live'

    const result = editing
      ? await supabase
          .from(table)
          .update(payload)
          .eq('id', editing.id)
      : await supabase
          .from(table)
          .insert(payload)

    if (result.error) {
      setError(result.error.message)
      setSaving(false)
      return
    }

    resetForm()
    await loadEvents()

    setSaving(false)
  }

  function editEvent(event: EventItem) {
    const localDate = toLocalDateTime(event.fecha)

    setEditing({
      id: event.id,
      tipo: event.tipo,
    })

    setForm({
      tipo: event.tipo,
      fecha: localDate.fecha,
      hora: localDate.hora,
      gallera: event.gallera,
    })

    setMonthCursor(localDate.fecha.slice(0, 7))

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  async function deleteEvent(event: EventItem) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this event?'
    )

    if (!confirmed) return

    setError('')

    const table =
      event.tipo === 'casino'
        ? 'eventos_casino'
        : 'eventos_live'

    const { error } = await supabase
      .from(table)
      .delete()
      .eq('id', event.id)

    if (error) {
      setError(error.message)
      return
    }

    if (
      editing?.id === event.id &&
      editing.tipo === event.tipo
    ) {
      resetForm()
    }

    await loadEvents()
  }

  const filteredEvents = events.filter((event) => {
    const matchesSearch = event.gallera
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesType =
      filter === 'all' || event.tipo === filter

    return matchesSearch && matchesType
  })

  // Build a compact Monday-first calendar.
  const calendarDays = useMemo(() => {
    if (!monthCursor) return []

    const [year, month] = monthCursor.split('-').map(Number)

    const firstDay = new Date(year, month - 1, 1)
    const daysInMonth = new Date(year, month, 0).getDate()

    // Convert Sunday-first to Monday-first.
    const startingOffset = (firstDay.getDay() + 6) % 7

    return [
      ...Array.from({ length: startingOffset }, () => ''),
      ...Array.from(
        { length: daysInMonth },
        (_, index) =>
          `${monthCursor}-${String(index + 1).padStart(2, '0')}`
      ),
    ]
  }, [monthCursor])

  const selectedDateEvents = events.filter(
    (event) =>
      form.fecha &&
      localDateString(new Date(event.fecha)) === form.fecha
  )

  return (
    <div className="space-y-6 text-white">
      <div>
        <h1 className="text-3xl font-bold">Events</h1>
        <p className="mt-1 text-sm text-gray-400">
          Manage Casino and Live events.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-700 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-gray-800 bg-zinc-950 p-4 sm:p-5">
        <h2 className="mb-4 text-lg font-semibold">
          {editing ? 'Edit Event' : 'Create New Event'}
        </h2>

        <form onSubmit={saveEvent} className="space-y-4">
          <label className="block max-w-sm space-y-2">
            <span className="text-sm text-gray-300">
              Event Type
            </span>

            <select
              value={form.tipo}
              disabled={!!editing}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  tipo: e.target.value as EventType,
                }))
              }
              className="w-full rounded-lg border border-gray-700 bg-black px-3 py-2.5 text-sm disabled:opacity-60"
            >
              <option value="casino">Casino</option>
              <option value="live">Live</option>
            </select>

            {editing && (
              <span className="block text-xs text-gray-500">
                Event type cannot be changed while editing.
              </span>
            )}
          </label>

          {/* Compact monthly calendar */}
          <div className="w-full max-w-[340px] rounded-xl border border-gray-800 bg-black p-3">
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                disabled={!monthCursor}
                aria-label="Previous month"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-gray-800 text-gray-300 hover:bg-zinc-800 disabled:opacity-40"
              >
                ‹
              </button>

              <h3 className="text-sm font-semibold">
                {monthCursor
                  ? getMonthLabel(monthCursor)
                  : 'Loading calendar...'}
              </h3>

              <button
                type="button"
                onClick={() => changeMonth(1)}
                disabled={!monthCursor}
                aria-label="Next month"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-gray-800 text-gray-300 hover:bg-zinc-800 disabled:opacity-40"
              >
                ›
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(
                (day, index) => (
                  <div
                    key={`${day}-${index}`}
                    className="py-1 text-[10px] font-semibold text-gray-500"
                  >
                    {day}
                  </div>
                )
              )}

              {calendarDays.map((date, index) => {
                if (!date) {
                  return (
                    <div
                      key={`empty-${index}`}
                      className="h-8"
                    />
                  )
                }

                const dayNumber = Number(date.slice(-2))
                const isSelected = form.fecha === date
                const isToday = today === date

                const hasCasino = events.some(
                  (event) =>
                    event.tipo === 'casino' &&
                    localDateString(new Date(event.fecha)) === date
                )

                const hasLive = events.some(
                  (event) =>
                    event.tipo === 'live' &&
                    localDateString(new Date(event.fecha)) === date
                )

                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => selectCalendarDate(date)}
                    aria-label={`Select ${date}`}
                    aria-pressed={isSelected}
                    className={`relative flex h-8 flex-col items-center justify-center rounded-md text-xs transition ${
                      isSelected
                        ? 'bg-red-700 font-bold text-white'
                        : isToday
                          ? 'border border-red-700 text-red-300 hover:bg-zinc-800'
                          : 'text-gray-300 hover:bg-zinc-800'
                    }`}
                  >
                    <span>{dayNumber}</span>

                    {(hasCasino || hasLive) && (
                      <span className="absolute bottom-0.5 flex gap-0.5">
                        {hasCasino && (
                          <span className="h-1 w-1 rounded-full bg-red-400" />
                        )}
                        {hasLive && (
                          <span className="h-1 w-1 rounded-full bg-blue-400" />
                        )}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-gray-800 pt-2 text-[10px] text-gray-500">
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                Casino
              </span>

              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                Live
              </span>

              <span className="ml-auto">
                Select a date
              </span>
            </div>
          </div>

          {/* Time selector directly below calendar */}
          <div className="max-w-[340px] space-y-2">
            <label className="block space-y-2">
              <span className="text-sm text-gray-300">
                Event Time
              </span>

              <input
                required
                type="time"
                value={form.hora}
                onChange={(e) =>
                  setForm((current) => ({
                    ...current,
                    hora: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-gray-700 bg-black px-3 py-2.5 text-sm"
              />
            </label>

            <p className="text-xs text-gray-500">
              Selected date:{' '}
              {form.fecha || 'Choose a date from the calendar'}
            </p>
          </div>

          <label className="block max-w-md space-y-2">
            <span className="text-sm text-gray-300">
              Venue / Gallera
            </span>

            <input
              required
              value={form.gallera}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  gallera: e.target.value,
                }))
              }
              placeholder="Enter venue name"
              className="w-full rounded-lg border border-gray-700 bg-black px-3 py-2.5 text-sm"
            />
          </label>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={saving || !form.fecha}
              className="rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold hover:bg-red-600 disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : editing
                  ? 'Update Event'
                  : 'Save Event'}
            </button>

            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-gray-700 px-5 py-2.5 text-sm hover:bg-zinc-800"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Events on selected date */}
      {form.fecha && (
        <section className="rounded-xl border border-gray-800 bg-zinc-950 p-4">
          <h2 className="text-sm font-semibold">
            Events on {form.fecha}
          </h2>

          {selectedDateEvents.length === 0 ? (
            <p className="mt-2 text-xs text-gray-500">
              No events scheduled for this date.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {selectedDateEvents.map((event) => (
                <div
                  key={`${event.tipo}-${event.id}`}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-gray-300">
                    {event.gallera}
                  </span>

                  <span
                    className={
                      event.tipo === 'casino'
                        ? 'text-red-400'
                        : 'text-blue-400'
                    }
                  >
                    {event.tipo === 'casino' ? 'Casino' : 'Live'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Registered events */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">
            Registered Events
          </h2>

          <p className="mt-1 text-sm text-gray-400">
            {events.length} events registered
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by venue..."
            className="flex-1 rounded-lg border border-gray-700 bg-zinc-950 p-3 text-sm"
          />

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border border-gray-700 bg-zinc-950 p-3 text-sm"
          >
            <option value="all">All Events</option>
            <option value="casino">Casino Events</option>
            <option value="live">Live Events</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-zinc-900 text-gray-300">
              <tr>
                <th className="p-3">Type</th>
                <th className="p-3">Date and Time</th>
                <th className="p-3">Venue</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={4}
                    className="p-6 text-center text-gray-400"
                  >
                    Loading events...
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="p-6 text-center text-gray-400"
                  >
                    No events found.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((event) => (
                  <tr
                    key={`${event.tipo}-${event.id}`}
                    className="border-t border-gray-800"
                  >
                    <td className="p-3">
                      <span
                        className={
                          event.tipo === 'casino'
                            ? 'rounded-full bg-red-950 px-2.5 py-1 text-xs text-red-300'
                            : 'rounded-full bg-blue-950 px-2.5 py-1 text-xs text-blue-300'
                        }
                      >
                        {event.tipo === 'casino' ? 'Casino' : 'Live'}
                      </span>
                    </td>

                    <td className="p-3">
                      {formatDate(event.fecha)}
                    </td>

                    <td className="p-3 font-medium">
                      {event.gallera}
                    </td>

                    <td className="p-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editEvent(event)}
                          className="rounded bg-zinc-800 px-3 py-2 text-xs hover:bg-zinc-700"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteEvent(event)}
                          className="rounded bg-red-900 px-3 py-2 text-xs hover:bg-red-800"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
