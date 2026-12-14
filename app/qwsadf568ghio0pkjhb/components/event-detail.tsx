'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type EventType = 'casino' | 'live'
type FightResult = 'azul' | 'rojo' | 'empate'

type EventItem = {
  id: number
  fecha: string
  gallera: string
}

type Gallo = {
  id: number
  nombre: string
}

type Fight = {
  id: number
  gallo_azul_id: number
  gallo_rojo_id: number
  resultado: FightResult | null
  fecha: string
}

type Props = {
  eventType: EventType
  eventId: string
}

function toLocalInput(date: string) {
  const value = new Date(date)
  const offset = value.getTimezoneOffset() * 60000

  return new Date(value.getTime() - offset)
    .toISOString()
    .slice(0, 16)
}

function formatDate(date: string) {
  return new Date(date).toLocaleString('en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
  })
}

function resultLabel(result: FightResult | null) {
  if (result === 'azul') return 'Blue Corner Wins'
  if (result === 'rojo') return 'Red Corner Wins'
  if (result === 'empate') return 'Draw'
  return 'Pending'
}

export default function EventDetail({ eventType, eventId }: Props) {
  const supabase = useMemo(() => createClient(), [])

  const eventTable =
    eventType === 'casino' ? 'eventos_casino' : 'eventos_live'

  const eventForeignKey =
    eventType === 'casino'
      ? 'evento_casino_id'
      : 'evento_live_id'

  const [event, setEvent] = useState<EventItem | null>(null)
  const [gallos, setGallos] = useState<Gallo[]>([])
  const [fights, setFights] = useState<Fight[]>([])

  const [gallera, setGallera] = useState('')
  const [fecha, setFecha] = useState('')

  const [blueId, setBlueId] = useState('')
  const [redId, setRedId] = useState('')

  const [editingFightId, setEditingFightId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingEvent, setSavingEvent] = useState(false)
  const [savingFight, setSavingFight] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    const [
      eventResult,
      gallosResult,
      fightsResult,
    ] = await Promise.all([
      supabase
        .from(eventTable)
        .select('id, fecha, gallera')
        .eq('id', Number(eventId))
        .single(),

      supabase
        .from('gallos')
        .select('id, nombre')
        .order('nombre'),

      supabase
        .from('peleas')
        .select(
          'id, gallo_azul_id, gallo_rojo_id, resultado, fecha'
        )
        .eq(eventForeignKey, Number(eventId))
        .order('id', { ascending: true }),
    ])

    if (eventResult.error) {
      setError(eventResult.error.message)
      setLoading(false)
      return
    }

    if (gallosResult.error) {
      setError(gallosResult.error.message)
      setLoading(false)
      return
    }

    if (fightsResult.error) {
      setError(fightsResult.error.message)
      setLoading(false)
      return
    }

    const currentEvent = eventResult.data as EventItem

    setEvent(currentEvent)
    setGallera(currentEvent.gallera)
    setFecha(toLocalInput(currentEvent.fecha))
    setGallos(gallosResult.data ?? [])
    setFights((fightsResult.data ?? []) as Fight[])

    setLoading(false)
  }, [supabase, eventTable, eventForeignKey, eventId])

  useEffect(() => {
    loadData()
  }, [loadData])

  function resetFightForm() {
    setBlueId('')
    setRedId('')
    setEditingFightId(null)
  }

  async function saveEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!gallera.trim() || !fecha) {
      setError('Please complete the event name and date.')
      return
    }

    const parsedDate = new Date(fecha)

    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid date and time.')
      return
    }

    setSavingEvent(true)

    const newDate = parsedDate.toISOString()

    const { error: updateError } = await supabase
      .from(eventTable)
      .update({
        gallera: gallera.trim(),
        fecha: newDate,
      })
      .eq('id', Number(eventId))

    if (updateError) {
      setError(updateError.message)
      setSavingEvent(false)
      return
    }

    // Keep all fights associated with this event synchronized.
    const { error: fightsUpdateError } = await supabase
      .from('peleas')
      .update({ fecha: newDate })
      .eq(eventForeignKey, Number(eventId))

    if (fightsUpdateError) {
      setError(
        `The event was updated, but its fights could not be synchronized: ${fightsUpdateError.message}`
      )
      await loadData()
      setSavingEvent(false)
      return
    }

    setSuccess('Event updated successfully.')
    await loadData()
    setSavingEvent(false)
  }

  async function saveFight(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!event) return

    if (!blueId || !redId) {
      setError('Please select both roosters.')
      return
    }

    if (blueId === redId) {
      setError('A rooster cannot fight against itself.')
      return
    }

    setSavingFight(true)

    const payload = {
      gallo_azul_id: Number(blueId),
      gallo_rojo_id: Number(redId),
      fecha: event.fecha,
      tipo: eventType,
      evento_casino_id:
        eventType === 'casino' ? Number(eventId) : null,
      evento_live_id:
        eventType === 'live' ? Number(eventId) : null,
    }

    const result = editingFightId
      ? await supabase
          .from('peleas')
          .update(payload)
          .eq('id', editingFightId)
      : await supabase
          .from('peleas')
          .insert({
            ...payload,
            resultado: null,
          })

    if (result.error) {
      setError(result.error.message)
      setSavingFight(false)
      return
    }

    setSuccess(
      editingFightId
        ? 'Fight updated successfully.'
        : 'Fight added successfully.'
    )

    resetFightForm()
    await loadData()
    setSavingFight(false)
  }

  function editFight(fight: Fight) {
    setBlueId(fight.gallo_azul_id.toString())
    setRedId(fight.gallo_rojo_id.toString())
    setEditingFightId(fight.id)

    setError('')
    setSuccess('')
  }

  async function deleteFight(id: number) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this fight?'
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    const { error: deleteError } = await supabase
      .from('peleas')
      .delete()
      .eq('id', id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    setSuccess('Fight deleted successfully.')
    await loadData()
  }

  function getGalloName(id: number) {
    return gallos.find((gallo) => gallo.id === id)?.nombre ?? 'Unknown'
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-gray-400">
        Loading event...
      </div>
    )
  }

  if (!event) {
    return (
      <div className="rounded-xl border border-red-900 bg-red-950/30 p-6">
        <h1 className="text-xl font-bold text-red-400">
          Event not found
        </h1>
        <p className="mt-2 text-sm text-gray-400">
          This event may have been deleted or is unavailable.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8 text-white">
      {/* STREAM PLAYER - AHORA ARRIBA DE TODO */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.25em] text-red-600">
              LIVE TRANSMISSION
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">
              STREAM PLAYER
            </h2>
          </div>

          <span className="rounded-full border border-red-900 bg-red-950/40 px-3 py-1 text-xs font-bold text-red-500">
            OFFLINE
          </span>
        </div>

        <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-zinc-800 bg-black">
          <div className="mb-3 text-5xl text-zinc-700">
            ▶
          </div>

          <p className="font-bold tracking-widest text-zinc-400">
            STREAM PLAYER
          </p>

          <p className="mt-2 text-sm text-zinc-600">
            Waiting for transmission
          </p>
        </div>

        <div className="mt-4 flex flex-col justify-between gap-2 text-xs text-zinc-500 sm:flex-row">
          <span>Transmission source: Not connected</span>
          <span>API READY</span>
        </div>
      </section>

      {/* HEADER DEL EVENTO */}
      <div>
        <p className="text-sm font-bold tracking-[0.25em] text-red-600">
          {eventType === 'casino' ? 'CASINO EVENT' : 'LIVE EVENT'}
        </p>

        <h1 className="mt-2 text-3xl font-bold">
          {event.gallera}
        </h1>

        <p className="mt-2 text-sm text-gray-400">
          Event ID: {event.id}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-300">
          {success}
        </div>
      )}

      <section className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-4 text-xl font-semibold">
          Event Details
        </h2>

        <div className="mb-5 rounded-lg bg-white/5 p-4">
          <p className="text-xs font-bold tracking-wider text-gray-500">
            CURRENT EVENT DATE AND TIME
          </p>
          <p className="mt-2 text-lg font-semibold">
            {formatDate(event.fecha)}
          </p>
        </div>

        <form onSubmit={saveEvent} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Venue / Gallera
            </label>
            <input
              value={gallera}
              onChange={(e) => setGallera(e.target.value)}
              required
              className="w-full rounded-lg border border-white/10 bg-black px-3 py-3 text-white outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Event Date and Time
            </label>
            <input
              type="datetime-local"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
              className="w-full rounded-lg border border-white/10 bg-black px-3 py-3 text-white outline-none focus:border-red-500"
            />
          </div>

          <button
            type="submit"
            disabled={savingEvent}
            className="rounded-lg bg-red-600 px-5 py-3 font-semibold hover:bg-red-700 disabled:opacity-50"
          >
            {savingEvent ? 'Saving...' : 'Save Event Changes'}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-5">
          <h2 className="text-xl font-semibold">
            {editingFightId ? 'Edit Fight' : 'Add Fight to Event'}
          </h2>
          <p className="mt-1 text-sm text-gray-400">
            All fights use this event's date and time.
          </p>
        </div>

        <form onSubmit={saveFight} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Blue Corner
              </label>
              <select
                value={blueId}
                onChange={(e) => setBlueId(e.target.value)}
                required
                className="w-full rounded-lg border border-white/10 bg-black px-3 py-3 text-white outline-none focus:border-blue-500"
              >
                <option value="">Select blue rooster</option>
                {gallos.map((gallo) => (
                  <option key={gallo.id} value={gallo.id}>
                    {gallo.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Red Corner
              </label>
              <select
                value={redId}
                onChange={(e) => setRedId(e.target.value)}
                required
                className="w-full rounded-lg border border-white/10 bg-black px-3 py-3 text-white outline-none focus:border-red-500"
              >
                <option value="">Select red rooster</option>
                {gallos.map((gallo) => (
                  <option key={gallo.id} value={gallo.id}>
                    {gallo.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-black/40 p-3">
            <p className="text-xs text-gray-500">FIGHT DATE AND TIME</p>
            <p className="mt-1 font-semibold">
              {formatDate(event.fecha)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={savingFight}
              className="rounded-lg bg-red-600 px-5 py-3 font-semibold hover:bg-red-700 disabled:opacity-50"
            >
              {savingFight
                ? 'Saving...'
                : editingFightId
                  ? 'Update Fight'
                  : 'Add Fight'}
            </button>

            {editingFightId && (
              <button
                type="button"
                onClick={resetFightForm}
                className="rounded-lg border border-white/20 px-5 py-3 hover:bg-white/10"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">
            Event Fights
          </h2>
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm text-gray-300">
            {fights.length} fights
          </span>
        </div>

        {fights.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/20 p-8 text-center text-gray-400">
            No fights registered for this event.
          </div>
        ) : (
          <div className="space-y-3">
            {fights.map((fight) => (
              <div
                key={fight.id}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-gray-500">
                      FIGHT #{fight.id}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2 font-semibold">
                      <span className="text-blue-400">
                        {getGalloName(fight.gallo_azul_id)}
                      </span>
                      <span className="text-gray-500">VS</span>
                      <span className="text-red-400">
                        {getGalloName(fight.gallo_rojo_id)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-gray-400">
                      Result:{' '}
                      <span className="font-medium text-white">
                        {resultLabel(fight.resultado)}
                      </span>
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editFight(fight)}
                      className="rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteFight(fight.id)}
                      className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium hover:bg-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}