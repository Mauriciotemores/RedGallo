
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'

type EventType = 'casino' | 'live'
type FightResult = 'azul' | 'rojo' | 'empate'

type Gallo = {
  id: number
  nombre: string
  traba_id: number | null
}

type EventItem = {
  id: number
  fecha: string
  gallera: string
  tipo: EventType
}

type Fight = {
  id: number
  gallo_azul_id: number
  gallo_rojo_id: number
  resultado: FightResult | null
  fecha: string
  tipo: EventType
  evento_casino_id: number | null
  evento_live_id: number | null
}

type FightForm = {
  tipo: EventType
  eventoId: string
  galloAzulId: string
  galloRojoId: string
}

const emptyForm: FightForm = {
  tipo: 'casino',
  eventoId: '',
  galloAzulId: '',
  galloRojoId: '',
}

export default function FightsPage() {
  const supabase = useMemo(() => createClient(), [])

  const [gallos, setGallos] = useState<Gallo[]>([])
  const [events, setEvents] = useState<EventItem[]>([])
  const [fights, setFights] = useState<Fight[]>([])

  const [form, setForm] = useState<FightForm>(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | EventType>('all')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    const [
      gallosResult,
      casinoResult,
      liveResult,
      fightsResult,
    ] = await Promise.all([
      supabase
        .from('gallos')
        .select('id, nombre, traba_id')
        .order('nombre'),

      supabase
        .from('eventos_casino')
        .select('id, fecha, gallera')
        .order('fecha', { ascending: false }),

      supabase
        .from('eventos_live')
        .select('id, fecha, gallera')
        .order('fecha', { ascending: false }),

      supabase
        .from('peleas')
        .select(
          'id, gallo_azul_id, gallo_rojo_id, resultado, fecha, tipo, evento_casino_id, evento_live_id'
        )
        .order('fecha', { ascending: false }),
    ])

    const loadError =
      gallosResult.error ||
      casinoResult.error ||
      liveResult.error ||
      fightsResult.error

    if (loadError) {
      setError(loadError.message)
      setLoading(false)
      return
    }

    setGallos(gallosResult.data ?? [])

    setEvents([
      ...(casinoResult.data ?? []).map((event) => ({
        ...event,
        tipo: 'casino' as const,
      })),
      ...(liveResult.data ?? []).map((event) => ({
        ...event,
        tipo: 'live' as const,
      })),
    ])

    setFights((fightsResult.data ?? []) as Fight[])
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    loadData()
  }, [loadData])

  const availableEvents = useMemo(() => {
    return events.filter((event) => event.tipo === form.tipo)
  }, [events, form.tipo])

  const selectedEvent = useMemo(() => {
    return availableEvents.find(
      (event) => event.id.toString() === form.eventoId
    )
  }, [availableEvents, form.eventoId])

  const filteredFights = useMemo(() => {
    const normalizedSearch = search.toLowerCase().trim()

    return fights.filter((fight) => {
      const blue = gallos.find(
        (gallo) => gallo.id === fight.gallo_azul_id
      )

      const red = gallos.find(
        (gallo) => gallo.id === fight.gallo_rojo_id
      )

      const matchesSearch =
        !normalizedSearch ||
        blue?.nombre.toLowerCase().includes(normalizedSearch) ||
        red?.nombre.toLowerCase().includes(normalizedSearch)

      const matchesFilter =
        filter === 'all' || fight.tipo === filter

      return matchesSearch && matchesFilter
    })
  }, [fights, gallos, search, filter])

  function updateForm<K extends keyof FightForm>(
    field: K,
    value: FightForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  function resetForm() {
    setForm(emptyForm)
    setEditingId(null)
    setError('')
    setSuccess('')
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  function getGalloName(id: number) {
    return (
      gallos.find((gallo) => gallo.id === id)?.nombre ?? 'Unknown'
    )
  }

  function getEventName(fight: Fight) {
    const eventId =
      fight.tipo === 'casino'
        ? fight.evento_casino_id
        : fight.evento_live_id

    return (
      events.find(
        (event) =>
          event.id === eventId && event.tipo === fight.tipo
      )?.gallera ?? 'Event unavailable'
    )
  }

  function getResultLabel(result: FightResult | null) {
    if (!result) return 'Pending'

    if (result === 'azul') return 'Blue Corner Wins'
    if (result === 'rojo') return 'Red Corner Wins'

    return 'Draw'
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!form.eventoId) {
      setError('Please select an event.')
      return
    }

    if (!form.galloAzulId || !form.galloRojoId) {
      setError('Please select both roosters.')
      return
    }

    if (form.galloAzulId === form.galloRojoId) {
      setError('A rooster cannot fight against itself.')
      return
    }

    if (!selectedEvent) {
      setError('The selected event is not available.')
      return
    }

    setSaving(true)

    const payload = {
      gallo_azul_id: Number(form.galloAzulId),
      gallo_rojo_id: Number(form.galloRojoId),

      // Date and time are inherited from the selected event.
      fecha: selectedEvent.fecha,

      tipo: form.tipo,

      evento_casino_id:
        form.tipo === 'casino' ? selectedEvent.id : null,

      evento_live_id:
        form.tipo === 'live' ? selectedEvent.id : null,
    }

    const result = editingId
      ? await supabase
          .from('peleas')
          .update(payload)
          .eq('id', editingId)
      : await supabase
          .from('peleas')
          .insert(payload)

    if (result.error) {
      setError(result.error.message)
      setSaving(false)
      return
    }

    setSuccess(
      editingId
        ? 'Fight updated successfully.'
        : 'Fight created successfully.'
    )

    resetForm()
    await loadData()
    setSaving(false)
  }

  function handleEdit(fight: Fight) {
    const eventId =
      fight.tipo === 'casino'
        ? fight.evento_casino_id
        : fight.evento_live_id

    setForm({
      tipo: fight.tipo,
      eventoId: eventId?.toString() ?? '',
      galloAzulId: fight.gallo_azul_id.toString(),
      galloRojoId: fight.gallo_rojo_id.toString(),
    })

    setEditingId(fight.id)
    setError('')
    setSuccess('')

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleDelete(id: number) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this fight?'
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    const { error } = await supabase
      .from('peleas')
      .delete()
      .eq('id', id)

    if (error) {
      setError(error.message)
      return
    }

    setSuccess('Fight deleted successfully.')
    await loadData()
  }

  return (
    <div className="space-y-8 text-white">
      <div>
        <h1 className="text-3xl font-bold">Fights</h1>
        <p className="mt-2 text-sm text-gray-400">
          Register and manage fights linked to available events.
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
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">
              {editingId ? 'Edit Fight' : 'Register Fight'}
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              The fight date and time are inherited from its event.
            </p>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10"
            >
              Cancel
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Event Type
              </label>

              <select
                value={form.tipo}
                onChange={(e) => {
                  const tipo = e.target.value as EventType

                  setForm((previous) => ({
                    ...previous,
                    tipo,
                    eventoId: '',
                  }))
                }}
                className="w-full rounded-lg border border-white/10 bg-black px-3 py-3 text-white outline-none focus:border-red-500"
              >
                <option value="casino">Casino</option>
                <option value="live">Live</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Available Event
              </label>

              <select
                value={form.eventoId}
                onChange={(e) =>
                  updateForm('eventoId', e.target.value)
                }
                required
                className="w-full rounded-lg border border-white/10 bg-black px-3 py-3 text-white outline-none focus:border-red-500"
              >
                <option value="">Select an event</option>

                {availableEvents.map((event) => (
                  <option
                    key={`${event.tipo}-${event.id}`}
                    value={event.id}
                  >
                    {event.gallera} — {formatDate(event.fecha)}
                  </option>
                ))}
              </select>

              {availableEvents.length === 0 && (
                <p className="mt-2 text-xs text-yellow-400">
                  No events available for this type.
                </p>
              )}
            </div>
          </div>

          {selectedEvent && (
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold tracking-wider text-gray-400">
                EVENT DATE AND TIME
              </p>

              <p className="mt-2 text-lg font-semibold">
                {formatDate(selectedEvent.fecha)}
              </p>

              <p className="mt-1 text-sm text-gray-400">
                {selectedEvent.gallera}
              </p>

              <p className="mt-2 text-xs text-gray-500">
                This date and time are taken directly from the selected event.
              </p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Blue Corner
              </label>

              <select
                value={form.galloAzulId}
                onChange={(e) =>
                  updateForm('galloAzulId', e.target.value)
                }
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
                value={form.galloRojoId}
                onChange={(e) =>
                  updateForm('galloRojoId', e.target.value)
                }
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

          <button
            type="submit"
            disabled={saving || !selectedEvent}
            className="w-full rounded-lg bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {saving
              ? 'Saving...'
              : editingId
                ? 'Update Fight'
                : 'Save Fight'}
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl font-semibold">
            Registered Fights
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rooster..."
              className="rounded-lg border border-white/10 bg-black px-3 py-2 text-sm text-white outline-none focus:border-red-500"
            />

            <select
              value={filter}
              onChange={(e) =>
                setFilter(e.target.value as 'all' | EventType)
              }
              className="rounded-lg border border-white/10 bg-black px-3 py-2 text-sm text-white outline-none focus:border-red-500"
            >
              <option value="all">All Events</option>
              <option value="casino">Casino</option>
              <option value="live">Live</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-gray-400">
            Loading fights...
          </p>
        ) : filteredFights.length === 0 ? (
          <div className="rounded-xl border border-white/10 p-8 text-center text-gray-400">
            No fights found.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredFights.map((fight) => (
              <div
                key={fight.id}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white/10 px-2 py-1 text-xs uppercase text-gray-300">
                        {fight.tipo}
                      </span>

                      <span className="text-xs text-gray-500">
                        {formatDate(fight.fecha)}
                      </span>
                    </div>

                    <p className="text-sm text-gray-400">
                      {getEventName(fight)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 font-semibold">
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
                        {getResultLabel(fight.resultado)}
                      </span>
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleEdit(fight)}
                      className="rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(fight.id)}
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
