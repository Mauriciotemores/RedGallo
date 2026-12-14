
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Traba = {
  id: number
  nombre: string
  total_gallos: number
  victorias: number
  derrotas: number
  empates: number
}

export default function TrabasPage() {
  const [trabas, setTrabas] = useState<Traba[]>([])
  const [nombre, setNombre] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function loadTrabas() {
    const supabase = createClient()

    const { data, error } = await supabase
      .from('trabas_record')
      .select('*')
      .order('nombre')

    if (error) {
      setError(error.message)
    } else {
      setTrabas((data ?? []) as Traba[])
    }

    setLoading(false)
  }

  useEffect(() => {
    loadTrabas()
  }, [])

  async function saveTraba(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!nombre.trim()) return

    setSaving(true)
    setError('')

    const supabase = createClient()

    const result = editingId
      ? await supabase
          .from('trabas')
          .update({ nombre: nombre.trim() })
          .eq('id', editingId)
      : await supabase
          .from('trabas')
          .insert({ nombre: nombre.trim() })

    if (result.error) {
      setError(result.error.message)
    } else {
      setNombre('')
      setEditingId(null)
      await loadTrabas()
    }

    setSaving(false)
  }

  function editTraba(traba: Traba) {
    setEditingId(traba.id)
    setNombre(traba.nombre)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteTraba(id: number) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this traba?'
    )

    if (!confirmed) return

    const supabase = createClient()

    const { error } = await supabase
      .from('trabas')
      .delete()
      .eq('id', id)

    if (error) {
      setError(error.message)
    } else {
      await loadTrabas()
    }
  }

  function cancelEdit() {
    setEditingId(null)
    setNombre('')
  }

  return (
    <section className="space-y-8">

      <div>
        <h1 className="text-3xl font-black">Trabas</h1>
        <p className="mt-2 text-zinc-400">
          Manage registered trabas and their records.
        </p>
      </div>

      <form
        onSubmit={saveTraba}
        className="rounded-xl border border-zinc-800 bg-zinc-950 p-5"
      >
        <h2 className="mb-4 text-lg font-bold">
          {editingId ? 'Edit Traba' : 'Add New Traba'}
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Traba name"
            required
            className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-black px-4 py-3 text-white outline-none focus:border-red-600"
          />

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-red-600 px-6 py-3 font-bold hover:bg-red-700 disabled:opacity-50"
          >
            {saving
              ? 'Saving...'
              : editingId
                ? 'Update Traba'
                : 'Add Traba'}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-lg bg-zinc-800 px-6 py-3 font-bold hover:bg-zinc-700"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {error && (
        <p role="alert" className="rounded-lg bg-red-950 p-3 text-red-300">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full min-w-[700px] text-left">
          <thead className="bg-zinc-900 text-sm text-zinc-300">
            <tr>
              <th className="p-4">Traba</th>
              <th className="p-4">Roosters</th>
              <th className="p-4">Wins</th>
              <th className="p-4">Losses</th>
              <th className="p-4">Draws</th>
              <th className="p-4">Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="p-5 text-zinc-400">
                  Loading...
                </td>
              </tr>
            ) : trabas.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-5 text-zinc-400">
                  No trabas registered.
                </td>
              </tr>
            ) : (
              trabas.map((traba) => (
                <tr key={traba.id} className="border-t border-zinc-800">
                  <td className="p-4 font-semibold">{traba.nombre}</td>
                  <td className="p-4">{traba.total_gallos}</td>
                  <td className="p-4">{traba.victorias}</td>
                  <td className="p-4">{traba.derrotas}</td>
                  <td className="p-4">{traba.empates}</td>

                  <td className="p-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => editTraba(traba)}
                        className="rounded bg-zinc-800 px-3 py-2 text-sm hover:bg-zinc-700"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deleteTraba(traba.id)}
                        className="rounded bg-red-700 px-3 py-2 text-sm hover:bg-red-800"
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
  )
}
