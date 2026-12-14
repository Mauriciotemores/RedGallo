
'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'

type EventItem = {
  id: number
  fecha: string
  gallera: string
}

type CalendarProps = {
  casinoEvents: EventItem[]
  liveEvents: EventItem[]
}

type CalendarEvent = EventItem & {
  type: 'CASINO' | 'LIVE'
}

const WEEKDAYS = [
  'LUN',
  'MAR',
  'MIÉ',
  'JUE',
  'VIE',
  'SÁB',
  'DOM',
]

function dateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export default function Calendar({
  casinoEvents,
  liveEvents,
}: CalendarProps) {
  const router = useRouter()

  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })

  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const events: CalendarEvent[] = useMemo(
    () => [
      ...casinoEvents.map((event) => ({
        ...event,
        type: 'CASINO' as const,
      })),
      ...liveEvents.map((event) => ({
        ...event,
        type: 'LIVE' as const,
      })),
    ],
    [casinoEvents, liveEvents]
  )

  const eventsByDate = useMemo(() => {
    const grouped: Record<string, CalendarEvent[]> = {}

    events.forEach((event) => {
      const key = dateKey(new Date(event.fecha))

      if (!grouped[key]) {
        grouped[key] = []
      }

      grouped[key].push(event)
    })

    return grouped
  }, [events])

  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()

  const firstDay = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  // Monday is the first day of the week.
  const startingDay = (firstDay.getDay() + 6) % 7

  const calendarDays = [
    ...Array(startingDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]

  const monthName = currentMonth.toLocaleDateString('es', {
    month: 'long',
    year: 'numeric',
  })

  const selectedEvents = selectedDate
    ? eventsByDate[selectedDate] ?? []
    : []

  function changeMonth(direction: number) {
    setCurrentMonth(
      new Date(year, month + direction, 1)
    )
    setSelectedDate(null)
  }

  function openEvent(event: CalendarEvent) {
    const route =
      event.type === 'CASINO'
        ? 'eventos-casino'
        : 'eventos-live'

    router.push(`/qwsadf568ghio0pkjhb/${route}/${event.id}`)
  }

  return (
    <section className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            EVENTS CALENDAR
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            PICK A DAY TO CHECK THEIR EVENTS.
          </p>
        </div>

        <div className="flex gap-4 text-xs font-bold">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            CASINO
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
            LIVE
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#292929] bg-[#111111] p-4 shadow-2xl sm:p-7">
        {/* Month navigation */}
        <div className="mb-7 flex items-center justify-between">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            className="rounded-lg border border-[#333] px-4 py-2 text-xl text-gray-300 transition hover:border-red-600 hover:text-white"
            aria-label="Mes anterior"
          >
            ‹
          </button>

          <h3 className="text-xl font-bold capitalize sm:text-2xl">
            {monthName}
          </h3>

          <button
            type="button"
            onClick={() => changeMonth(1)}
            className="rounded-lg border border-[#333] px-4 py-2 text-xl text-gray-300 transition hover:border-red-600 hover:text-white"
            aria-label="Mes siguiente"
          >
            ›
          </button>
        </div>

        {/* Weekdays */}
        <div className="mb-2 grid grid-cols-7 gap-1 sm:gap-2">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-3 text-center text-[10px] font-bold tracking-wider text-gray-500 sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar days */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {calendarDays.map((day, index) => {
            if (day === null) {
              return (
                <div
                  key={`empty-${index}`}
                  className="min-h-[76px] rounded-lg sm:min-h-[105px]"
                />
              )
            }

            const date = new Date(year, month, day)
            const key = dateKey(date)
            const dayEvents = eventsByDate[key] ?? []
            const casinoCount = dayEvents.filter(
              (event) => event.type === 'CASINO'
            ).length
            const liveCount = dayEvents.filter(
              (event) => event.type === 'LIVE'
            ).length

            const today = dateKey(new Date()) === key
            const selected = selectedDate === key

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDate(key)}
                className={`flex min-h-[76px] flex-col items-center rounded-lg border p-1 transition sm:min-h-[105px] sm:p-3 ${
                  selected
                    ? 'border-red-600 bg-red-950/30'
                    : today
                      ? 'border-red-900 bg-[#1b1111]'
                      : 'border-[#292929] bg-[#171717] hover:border-gray-500'
                }`}
              >
                <span
                  className={`text-sm font-bold sm:text-base ${
                    today ? 'text-red-500' : 'text-gray-200'
                  }`}
                >
                  {day}
                </span>

                {dayEvents.length > 0 && (
                  <div className="mt-2 flex flex-col items-center gap-1">
                    <span className="rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white sm:text-[10px]">
                      {dayEvents.length} EVENT
                      {dayEvents.length !== 1 ? 'S' : ''}
                    </span>

                    <div className="flex gap-1">
                      {casinoCount > 0 && (
                        <span className="h-1.5 w-3 rounded-full bg-red-500" />
                      )}
                      {liveCount > 0 && (
                        <span className="h-1.5 w-3 rounded-full bg-blue-500" />
                      )}
                    </div>
                  </div>
                )}
              </button>
            )
          })}
        </div>

        <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-[#292929] pt-5 text-xs text-gray-500">
          <span>
            TOTAL EVENTS OF THE MONTH: {' '}
            <strong className="text-white">
              {events.filter((event) => {
                const date = new Date(event.fecha)
                return (
                  date.getFullYear() === year &&
                  date.getMonth() === month
                )
              }).length}
            </strong>
          </span>

          <span>
            {events.length} RECORDED EVENTS
          </span>
        </div>
      </div>

      {/* Selected day modal */}
      {selectedDate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setSelectedDate(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="events-modal-title"
            className="w-full max-w-lg rounded-2xl border border-[#333] bg-[#151515] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-widest text-red-600">
                  TODAY'S EVENTS
                </p>
                <h3
                  id="events-modal-title"
                  className="mt-2 text-xl font-bold capitalize"
                >
                  {new Date(
                    `${selectedDate}T12:00:00`
                  ).toLocaleDateString('es', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="rounded-lg px-3 py-1 text-2xl text-gray-400 hover:bg-[#292929] hover:text-white"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            {selectedEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#444] p-8 text-center">
                <p className="font-semibold text-gray-300">
                  NO EVENTS
                </p>
                <p className="mt-2 text-sm text-gray-500">
                  There are no events scheduled for today.
                </p>
              </div>
            ) : (
              <div className="max-h-[55vh] space-y-3 overflow-y-auto">
                {selectedEvents.map((event) => (
                  <button
                    key={`${event.type}-${event.id}`}
                    type="button"
                    onClick={() => openEvent(event)}
                    className="flex w-full items-center justify-between gap-4 rounded-xl border border-[#333] bg-[#1d1d1d] p-4 text-left transition hover:border-red-600 hover:bg-[#242020]"
                  >
                    <div className="min-w-0">
                      <div className="mb-2 flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-1 text-[10px] font-black ${
                            event.type === 'CASINO'
                              ? 'bg-red-600/20 text-red-500'
                              : 'bg-blue-600/20 text-blue-400'
                          }`}
                        >
                          {event.type}
                        </span>

                        <span className="text-xs text-gray-500">
                          ID: {event.id}
                        </span>
                      </div>

                      <p className="truncate font-bold text-white">
                        {event.gallera}
                      </p>

                      <p className="mt-1 text-xs text-gray-400">
                        {new Date(event.fecha).toLocaleTimeString(
                          'es',
                          {
                            hour: '2-digit',
                            minute: '2-digit',
                          }
                        )}
                      </p>
                    </div>

                    <span className="shrink-0 text-xl text-red-500">
                      ›
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="mt-6 w-full rounded-lg bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700"
            >
              CERRAR
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
