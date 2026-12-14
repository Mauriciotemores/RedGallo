
'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Traba = {
  id: number
  nombre: string
}

type Gallo = {
  id: number
  nombre: string
  victorias: number
  derrotas: number
  empates: number
  peso: number
  fuerza: number
  velocidad: number
  agresividad: number
  traba_id: number | null
}

const emptyForm = {
  nombre: '',
  victorias: 0,
  derrotas: 0,
  empates: 0,
  peso: '',
  fuerza: 50,
  velocidad: 50,
  agresividad: 50,
  traba_id: '',
}

export default function GallosPage() {
  const supabase = createClient()

  const [gallos, setGallos] = useState<Gallo[]>([])
  const [trabas, setTrabas] = useState<Traba[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [filterTraba, setFilterTraba] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    const [gallosResult, trabasResult] = await Promise.all([
      supabase
        .from('gallos')
        .select('*')
        .order('id', { ascending: false }),
      supabase
        .from('trabas')
        .select('id, nombre')
        .order('nombre'),
    ])

    if (gallosResult.error) {
      setError(gallosResult.error.message)
    } else {
      setGallos((gallosResult.data ?? []) as Gallo[])
    }

    if (trabasResult.error) {
      setError(trabasResult.error.message)
    } else {
      setTrabas((trabasResult.data ?? []) as Traba[])
    }

    setLoading(false)
  }, [supabase])

  useEffect(() => {
    void loadData()
  }, [loadData])

  function updateField(
    field: keyof typeof emptyForm,
    value: string | number
  ) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function resetForm() {
    setForm(emptyForm)
    setEditingId(null)
  }

  async function saveGallo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const payload = {
      nombre: form.nombre.trim(),
      victorias: Number(form.victorias),
      derrotas: Number(form.derrotas),
      empates: Number(form.empates),
      peso: Number(form.peso),
      fuerza: Number(form.fuerza),
      velocidad: Number(form.velocidad),
      agresividad: Number(form.agresividad),
      traba_id: form.traba_id ? Number(form.traba_id) : null,
    }

    if (!payload.nombre || !Number.isFinite(payload.peso) || payload.peso <= 0) {
      setError('Enter a name and a valid weight.')
      setSaving(false)
      return
    }

    const result = editingId
      ? await supabase.from('gallos').update(payload).eq('id', editingId)
      : await supabase.from('gallos').insert(payload)

    if (result.error) {
      setError(result.error.message)
      setSaving(false)
      return
    }

    resetForm()
    await loadData()
    setSaving(false)
  }

  function editGallo(gallo: Gallo) {
    setEditingId(gallo.id)
    setForm({
      nombre: gallo.nombre,
      victorias: gallo.victorias,
      derrotas: gallo.derrotas,
      empates: gallo.empates,
      peso: String(gallo.peso),
      fuerza: gallo.fuerza,
      velocidad: gallo.velocidad,
      agresividad: gallo.agresividad,
      traba_id: gallo.traba_id === null ? '' : String(gallo.traba_id),
    })

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteGallo(id: number) {
    if (!window.confirm('Are you sure you want to delete this rooster?')) {
      return
    }

    setError('')

    const { error } = await supabase
      .from('gallos')
      .delete()
      .eq('id', id)

    if (error) {
      setError(error.message)
      return
    }

    if (editingId === id) resetForm()
    await loadData()
  }

  const filteredGallos = gallos.filter((gallo) => {
    const matchesSearch = gallo.nombre
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesTraba =
      filterTraba === 'all' ||
      String(gallo.traba_id ?? '') === filterTraba

    return matchesSearch && matchesTraba
  })

  return (
    <div className="space-y-8 text-white">
      <div>
        <h1 className="text-3xl font-bold">Roosters</h1>
        <p className="mt-2 text-sm text-gray-400">
          Manage registered roosters and their performance records.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-700 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-gray-800 bg-zinc-950 p-5">
        <h2 className="mb-5 text-xl font-semibold">
          {editingId ? 'Edit Rooster' : 'Register New Rooster'}
        </h2>

        <form onSubmit={saveGallo} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm text-gray-300">Rooster Name</span>
              <input
                required
                value={form.nombre}
                onChange={(e) => updateField('nombre', e.target.value)}
                className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
                placeholder="Enter rooster name"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Training Yard</span>
              <select
                value={form.traba_id}
                onChange={(e) => updateField('traba_id', e.target.value)}
                className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
              >
                <option value="">No training yard</option>
                {trabas.map((traba) => (
                  <option key={traba.id} value={traba.id}>
                    {traba.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Weight</span>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={form.peso}
                onChange={(e) => updateField('peso', e.target.value)}
                className="w-full rounded-lg border border-gray-700 bg-black p-3"
                placeholder="Weight"
              />
            </label>
          </div>

          <div>
            <h3 className="mb-3 font-semibold">Performance Record</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {([
                ['victorias', 'Wins'],
                ['derrotas', 'Losses'],
                ['empates', 'Draws'],
              ] as const).map(([field, label]) => (
                <label key={field} className="space-y-2">
                  <span className="text-sm text-gray-300">{label}</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form[field]}
                    onChange={(e) => updateField(field, Number(e.target.value))}
                    className="w-full rounded-lg border border-gray-700 bg-black p-3"
                  />
                </label>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-semibold">Attributes (0–100)</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {([
                ['fuerza', 'Strength'],
                ['velocidad', 'Speed'],
                ['agresividad', 'Aggressiveness'],
              ] as const).map(([field, label]) => (
                <label key={field} className="space-y-2">
                  <span className="flex justify-between text-sm text-gray-300">
                    {label}
                    <span>{form[field]}</span>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={form[field]}
                    onChange={(e) => updateField(field, Number(e.target.value))}
                    className="w-full accent-red-600"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-red-700 px-6 py-3 font-semibold hover:bg-red-600 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Rooster' : 'Save Rooster'}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-gray-600 px-6 py-3 hover:bg-zinc-800"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search roosters..."
            className="flex-1 rounded-lg border border-gray-700 bg-zinc-950 p-3"
          />

          <select
            value={filterTraba}
            onChange={(e) => setFilterTraba(e.target.value)}
            className="rounded-lg border border-gray-700 bg-zinc-950 p-3"
          >
            <option value="all">All training yards</option>
            {trabas.map((traba) => (
              <option key={traba.id} value={traba.id}>
                {traba.nombre}
              </option>
            ))}
            <option value="">No training yard</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-zinc-900 text-gray-300">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Training Yard</th>
                <th className="p-3">Weight</th>
                <th className="p-3">W</th>
                <th className="p-3">L</th>
                <th className="p-3">D</th>
                <th className="p-3">Strength</th>
                <th className="p-3">Speed</th>
                <th className="p-3">Aggressiveness</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-gray-400">
                    Loading roosters...
                  </td>
                </tr>
              ) : filteredGallos.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-gray-400">
                    No roosters found.
                  </td>
                </tr>
              ) : (
                filteredGallos.map((gallo) => (
                  <tr key={gallo.id} className="border-t border-gray-800">
                    <td className="p-3 font-semibold">{gallo.nombre}</td>
                    <td className="p-3">
                      {trabas.find((t) => t.id === gallo.traba_id)?.nombre ?? '—'}
                    </td>
                    <td className="p-3">{gallo.peso}</td>
                    <td className="p-3">{gallo.victorias}</td>
                    <td className="p-3">{gallo.derrotas}</td>
                    <td className="p-3">{gallo.empates}</td>
                    <td className="p-3">{gallo.fuerza}</td>
                    <td className="p-3">{gallo.velocidad}</td>
                    <td className="p-3">{gallo.agresividad}</td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => editGallo(gallo)}
                          className="rounded bg-zinc-800 px-3 py-2 hover:bg-zinc-700"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteGallo(gallo.id)}
                          className="rounded bg-red-900 px-3 py-2 hover:bg-red-800"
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
