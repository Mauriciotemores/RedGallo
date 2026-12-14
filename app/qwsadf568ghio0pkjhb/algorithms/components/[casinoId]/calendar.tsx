
'use client'

import { useMemo, useState } from 'react'

type Event = {
  id: string | number
  fecha: string
  gallera: string | null
}

type CalendarProps = {
  casinoEvents: Event[]
  liveEvents: Event[]
}

type CalendarEvent = Event & {
  type: 'casino' | 'live'
}

const weekdays = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB']

const monthNames = [
  'ENERO', 'FEBRERO', 'MARZO', 'ABRIL',
  'MAYO', 'JUNIO', 'JULIO', 'AGOSTO',
  'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE',
]

function getDateKey(value: string) {
  // Evita cambios de día por diferencias de zona horaria.
  return value.slice(0, 10)
}

export default function Calendar({
  casinoEvents,
  liveEvents,
}: CalendarProps) {
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'casino' | 'live'>('all')

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const events = useMemo<CalendarEvent[]>(() => [
    ...casinoEvents.map(event => ({ ...event, type: 'casino' as const })),
    ...liveEvents.map(event => ({ ...event, type: 'live' as const })),
  ], [casinoEvents, liveEvents])

  const filteredEvents = events.filter(event =>
    filter === 'all' || event.type === filter
  )

  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const calendarDays = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]

  const eventsByDate = useMemo(() => {
    const grouped: Record<string, CalendarEvent[]> = {}

    filteredEvents.forEach(event => {
      const key = getDateKey(event.fecha)
      if (!grouped[key]) grouped[key] = []
      grouped[key].push(event)
    })

    return grouped
  }, [filteredEvents])

  const selectedEvents = selectedDate
    ? eventsByDate[selectedDate] ?? []
    : []

  function changeMonth(amount: number) {
    setCurrentDate(new Date(year, month + amount, 1))
    setSelectedDate(null)
  }

  function formatDate(date: string) {
    // Construye la fecha local sin desplazarla por zona horaria.
    const [y, m, d] = date.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  }

  return (
    <section className="space-y-6">

      {/* Encabezado */}
      <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.3em] text-red-600">
            EVENT MANAGEMENT
          </p>
          <h2 className="mt-2 text-2xl font-black text-white">
            CALENDARIO DE EVENTOS
          </h2>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => changeMonth(-1)}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-white hover:bg-zinc-800"
            aria-label="Mes anterior"
          >
            ←
          </button>

          <button
            onClick={() => setCurrentDate(new Date())}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-white hover:bg-zinc-800"
          >
            HOY
          </button>

          <button
            onClick={() => changeMonth(1)}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-white hover:bg-zinc-800"
            aria-label="Mes siguiente"
          >
            →
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setFilter('all')}
          className={`rounded-full px-4 py-2 text-xs font-bold ${
            filter === 'all'
              ? 'bg-white text-black'
              : 'border border-zinc-700 text-zinc-300'
          }`}
        >
          TODOS ({events.length})
        </button>

        <button
          onClick={() => setFilter('casino')}
          className={`rounded-full px-4 py-2 text-xs font-bold ${
            filter === 'casino'
              ? 'bg-red-700 text-white'
              : 'border border-zinc-700 text-zinc-300'
          }`}
        >
          CASINO ({casinoEvents.length})
        </button>

        <button
          onClick={() => setFilter('live')}
          className={`rounded-full px-4 py-2 text-xs font-bold ${
            filter === 'live'
              ? 'bg-emerald-700 text-white'
              : 'border border-zinc-700 text-zinc-300'
          }`}
        >
          LIVE ({liveEvents.length})
        </button>
      </div>

      {/* Calendario */}
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
        <div className="border-b border-zinc-800 px-5 py-5 text-center">
          <h3 className="text-xl font-black tracking-widest text-white">
            {monthNames[month]} {year}
          </h3>
        </div>

        <div className="grid grid-cols-7 border-b border-zinc-800">
          {weekdays.map(day => (
            <div
              key={day}
              className="py-3 text-center text-[10px] font-black tracking-wider text-zinc-500 sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {calendarDays.map((day, index) => {
            if (!day) {
              return (
                <div
                  key={`empty-${index}`}
                  className="min-h-20 border-b border-r border-zinc-800/70 bg-black/20 sm:min-h-28"
                />
              )
            }

            const dateKey = [
              year,
              String(month + 1).padStart(2, '0'),
              String(day).padStart(2, '0'),
            ].join('-')

            const dayEvents = eventsByDate[dateKey] ?? []
            const isToday =
              dateKey === getDateKey(new Date().toLocaleDateString('en-CA'))
            const isSelected = selectedDate === dateKey

            return (
              <button
                key={dateKey}
                onClick={() => setSelectedDate(dateKey)}
                className={`min-h-20 border-b border-r border-zinc-800/70 p-1 text-left transition hover:bg-zinc-900 sm:min-h-28 sm:p-2 ${
                  isSelected ? 'bg-zinc-800' : ''
                }`}
              >
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    isToday
                      ? 'bg-red-700 text-white'
                      : 'text-zinc-300'
                  }`}
                >
                  {day}
                </span>

                <div className="mt-1 space-y-1">
                  {dayEvents.slice(0, 2).map((event, eventIndex) => (
                    <div
                      key={`${event.type}-${event.id}-${eventIndex}`}
                      className={`truncate rounded px-1 py-1 text-[9px] font-bold sm:text-[10px] ${
                        event.type === 'casino'
                          ? 'bg-red-950 text-red-300'
                          : 'bg-emerald-950 text-emerald-300'
                      }`}
                    >
                      {event.type === 'casino' ? '● ' : '● '}
                      {event.gallera || 'Evento'}
                    </div>
                  ))}

                  {dayEvents.length > 2 && (
                    <p className="text-[9px] text-zinc-500">
                      +{dayEvents.length - 2} más
                    </p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Detalle del día */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
        <h3 className="mb-4 text-sm font-black tracking-widest text-white">
          {selectedDate
            ? formatDate(selectedDate).toUpperCase()
            : 'SELECCIONA UN DÍA'}
        </h3>

        {!selectedDate ? (
          <p className="text-sm text-zinc-500">
            Selecciona un día del calendario para consultar sus eventos.
          </p>
        ) : selectedEvents.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No hay eventos programados para este día.
          </p>
        ) : (
          <div className="space-y-3">
            {selectedEvents.map((event, index) => (
              <div
                key={`${event.type}-${event.id}-${index}`}
                className={`rounded-xl border p-4 ${
                  event.type === 'casino'
                    ? 'border-red-900/70 bg-red-950/20'
                    : 'border-emerald-900/70 bg-emerald-950/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`text-xs font-black tracking-widest ${
                      event.type === 'casino'
                        ? 'text-red-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {event.type === 'casino' ? 'EVENTO CASINO' : 'EVENTO LIVE'}
                  </span>

                  <span className="text-xs text-zinc-500">
                    ID: {event.id}
                  </span>
                </div>

                <p className="mt-2 text-lg font-bold text-white">
                  {event.gallera || 'Gallera sin nombre'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-5">
          <p className="text-xs font-bold text-red-400">EVENTOS CASINO</p>
          <p className="mt-2 text-3xl font-black text-white">
            {casinoEvents.length}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-5">
          <p className="text-xs font-bold text-emerald-400">EVENTOS LIVE</p>
          <p className="mt-2 text-3xl font-black text-white">
            {liveEvents.length}
          </p>
        </div>
      </div>

    </section>
  )
}
