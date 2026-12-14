'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Casino = {
  id: number
  cliente_id: number
  nombre: string
  direccion: string | null
  zona_horaria: string
  activo: boolean
  created_at: string
  clientes?: { nombre: string } | null
}

type Client = {
  id: number
  nombre: string
  zona_horaria: string
  activo: boolean
  created_at: string
  clientes_casinos?: Casino[]
}

const emptyClientForm = {
  nombre: '',
  zona_horaria: 'UTC',
  activo: true,
}

const emptyCasinoForm = {
  cliente_id: '', // string para el <select>
  nombre: '',
  direccion: '',
  zona_horaria: 'UTC',
  activo: true,
}

const timeZones = [
  'UTC',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Mexico_City',
  'America/Cancun',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/Sao_Paulo',
  'Europe/Madrid',
]

export default function ClientsPage() {
  const router = useRouter()
  const supabase = createClient()

  // ----- Clients state -----
  const [clients, setClients] = useState<Client[]>([])
  const [clientForm, setClientForm] = useState(emptyClientForm)
  const [clientEditingId, setClientEditingId] = useState<number | null>(null)
  const [loadingClients, setLoadingClients] = useState(true)
  const [savingClient, setSavingClient] = useState(false)

  // ----- Casinos state -----
  const [casinos, setCasinos] = useState<Casino[]>([])
  const [casinoForm, setCasinoForm] = useState(emptyCasinoForm)
  const [casinoEditingId, setCasinoEditingId] = useState<number | null>(null)
  const [loadingCasinos, setLoadingCasinos] = useState(true)
  const [savingCasino, setSavingCasino] = useState(false)
  const [casinoSearch, setCasinoSearch] = useState('')
  const [casinoFilter, setCasinoFilter] = useState('all')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')

  // ----- Loaders -----
  const loadClients = useCallback(async () => {
    setLoadingClients(true)
    setError('')

    const { data, error } = await supabase
      .from('clientes')
      .select('*, clientes_casinos(*)')
      .order('id', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setClients((data ?? []) as Client[])
    }

    setLoadingClients(false)
  }, [supabase])

  const loadCasinos = useCallback(async () => {
    setLoadingCasinos(true)

    const { data, error } = await supabase
      .from('clientes_casinos')
      .select('*, clientes(nombre)')
      .order('id', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setCasinos((data ?? []) as Casino[])
    }

    setLoadingCasinos(false)
  }, [supabase])

  useEffect(() => {
    void loadClients()
    void loadCasinos()
  }, [loadClients, loadCasinos])

  // ============================================================
  // CLIENT CRUD
  // ============================================================
  function resetClientForm() {
    setClientForm(emptyClientForm)
    setClientEditingId(null)
  }

  async function saveClient(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSavingClient(true)
    setError('')

    const payload = {
      nombre: clientForm.nombre.trim(),
      zona_horaria: clientForm.zona_horaria,
      activo: clientForm.activo,
    }

    if (!payload.nombre) {
      setError('Enter a client name.')
      setSavingClient(false)
      return
    }

    const result = clientEditingId
      ? await supabase.from('clientes').update(payload).eq('id', clientEditingId)
      : await supabase.from('clientes').insert(payload)

    if (result.error) {
      setError(result.error.message)
      setSavingClient(false)
      return
    }

    resetClientForm()
    await loadClients()
    await loadCasinos()
    setSavingClient(false)
  }

  function editClient(client: Client) {
    setClientEditingId(client.id)
    setClientForm({
      nombre: client.nombre,
      zona_horaria: client.zona_horaria,
      activo: client.activo,
    })
    document
      .getElementById('client-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function toggleClientStatus(client: Client) {
    setError('')

    const { error } = await supabase
      .from('clientes')
      .update({ activo: !client.activo })
      .eq('id', client.id)

    if (error) {
      setError(error.message)
      return
    }

    await loadClients()
  }

  async function deleteClient(id: number) {
    if (!window.confirm('Are you sure you want to delete this client? Its casinos will also be removed.')) {
      return
    }

    setError('')

    const { error } = await supabase.from('clientes').delete().eq('id', id)

    if (error) {
      setError(error.message)
      return
    }

    if (clientEditingId === id) resetClientForm()
    if (casinoForm.cliente_id === String(id)) resetCasinoForm()

    await loadClients()
    await loadCasinos()
  }

  // ============================================================
  // CASINO CRUD
  // ============================================================
  function resetCasinoForm() {
    setCasinoForm(emptyCasinoForm)
    setCasinoEditingId(null)
  }

  async function saveCasino(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSavingCasino(true)
    setError('')

    const nombre = casinoForm.nombre.trim()
    const clienteIdNum = Number(casinoForm.cliente_id)

    if (!clienteIdNum || Number.isNaN(clienteIdNum)) {
      setError('Select a client for this casino.')
      setSavingCasino(false)
      return
    }

    if (!nombre) {
      setError('Enter a casino name.')
      setSavingCasino(false)
      return
    }

    const payload = {
      cliente_id: clienteIdNum,
      nombre,
      direccion: casinoForm.direccion.trim() || null,
      zona_horaria: casinoForm.zona_horaria,
      activo: casinoForm.activo,
    }

    const result = casinoEditingId
      ? await supabase
          .from('clientes_casinos')
          .update(payload)
          .eq('id', casinoEditingId)
      : await supabase.from('clientes_casinos').insert(payload)

    if (result.error) {
      setError(result.error.message)
      setSavingCasino(false)
      return
    }

    resetCasinoForm()
    await loadCasinos()
    await loadClients()
    setSavingCasino(false)
  }

  function editCasino(casino: Casino) {
    setCasinoEditingId(casino.id)
    setCasinoForm({
      cliente_id: String(casino.cliente_id),
      nombre: casino.nombre,
      direccion: casino.direccion ?? '',
      zona_horaria: casino.zona_horaria,
      activo: casino.activo,
    })
    document
      .getElementById('casino-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function toggleCasinoStatus(casino: Casino) {
    setError('')

    const { error } = await supabase
      .from('clientes_casinos')
      .update({ activo: !casino.activo })
      .eq('id', casino.id)

    if (error) {
      setError(error.message)
      return
    }

    await loadCasinos()
    await loadClients()
  }

  async function deleteCasino(id: number) {
    if (!window.confirm('Are you sure you want to delete this casino?')) {
      return
    }

    setError('')

    const { error } = await supabase
      .from('clientes_casinos')
      .delete()
      .eq('id', id)

    if (error) {
      setError(error.message)
      return
    }

    if (casinoEditingId === id) resetCasinoForm()

    await loadCasinos()
    await loadClients()
  }

  // Auto-ajustar la zona horaria del casino al cambiar de cliente (solo en creación)
  function handleCasinoClientChange(value: string) {
    const client = clients.find((c) => String(c.id) === value)
    setCasinoForm((current) => ({
      ...current,
      cliente_id: value,
      ...(casinoEditingId === null && client
        ? { zona_horaria: client.zona_horaria }
        : {}),
    }))
  }

  // ============================================================
  // FILTERS
  // ============================================================
  const filteredClients = clients.filter((client) => {
    const matchesSearch = client.nombre
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesStatus =
      filter === 'all' ||
      (filter === 'active' && client.activo) ||
      (filter === 'inactive' && !client.activo)

    return matchesSearch && matchesStatus
  })

  const filteredCasinos = casinos.filter((casino) => {
    const term = casinoSearch.toLowerCase()
    const matchesSearch =
      !term ||
      casino.nombre.toLowerCase().includes(term) ||
      (casino.clientes?.nombre ?? '').toLowerCase().includes(term)

    const matchesFilter =
      casinoFilter === 'all' || String(casino.cliente_id) === casinoFilter

    return matchesSearch && matchesFilter
  })

  const noClients = clients.length === 0

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="space-y-8 text-white">
      <div>
        <h1 className="text-3xl font-bold">Clients</h1>
        <p className="mt-2 text-sm text-gray-400">
          Manage clients and the casinos associated with each one.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-700 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* ============================ CLIENT FORM ============================ */}
      <section
        id="client-form"
        className="rounded-xl border border-gray-800 bg-zinc-950 p-5"
      >
        <h2 className="mb-5 text-xl font-semibold">
          {clientEditingId ? 'Edit Client' : 'Register New Client'}
        </h2>

        <form onSubmit={saveClient} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm text-gray-300">Client Name</span>
              <input
                required
                value={clientForm.nombre}
                onChange={(e) =>
                  setClientForm((current) => ({
                    ...current,
                    nombre: e.target.value,
                  }))
                }
                placeholder="Enter client name"
                className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Time Zone</span>
              <select
                value={clientForm.zona_horaria}
                onChange={(e) =>
                  setClientForm((current) => ({
                    ...current,
                    zona_horaria: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
              >
                {timeZones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={clientForm.activo}
              onChange={(e) =>
                setClientForm((current) => ({
                  ...current,
                  activo: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-red-600"
            />
            <span className="text-sm text-gray-300">Active Client</span>
          </label>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={savingClient}
              className="rounded-lg bg-red-700 px-6 py-3 font-semibold hover:bg-red-600 disabled:opacity-50"
            >
              {savingClient
                ? 'Saving...'
                : clientEditingId
                  ? 'Update Client'
                  : 'Save Client'}
            </button>

            {clientEditingId && (
              <button
                type="button"
                onClick={resetClientForm}
                className="rounded-lg border border-gray-600 px-6 py-3 hover:bg-zinc-800"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* ============================ CLIENTS TABLE ============================ */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients..."
            className="flex-1 rounded-lg border border-gray-700 bg-zinc-950 p-3"
          />

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border border-gray-700 bg-zinc-950 p-3"
          >
            <option value="all">All clients</option>
            <option value="active">Active clients</option>
            <option value="inactive">Inactive clients</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-zinc-900 text-gray-300">
              <tr>
                <th className="p-4">Client</th>
                <th className="p-4">Time Zone</th>
                <th className="p-4">Status</th>
                <th className="p-4">Casinos</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loadingClients ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-gray-400">
                    Loading clients...
                  </td>
                </tr>
              ) : filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-gray-400">
                    No clients found.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => (
                  <tr key={client.id} className="border-t border-gray-800">
                    <td className="p-4 font-semibold">{client.nombre}</td>
                    <td className="p-4">{client.zona_horaria}</td>
                    <td className="p-4">
                      <span
                        className={
                          client.activo
                            ? 'rounded-full bg-green-950 px-3 py-1 text-green-400'
                            : 'rounded-full bg-zinc-800 px-3 py-1 text-gray-400'
                        }
                      >
                        {client.activo ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-4">
                      {client.clientes_casinos &&
                      client.clientes_casinos.length > 0 ? (
                        <ul className="space-y-1">
                          {client.clientes_casinos.map((casino) => (
                            <li
                              key={casino.id}
                              className={
                                casino.activo
                                  ? ''
                                  : 'text-gray-500 line-through'
                              }
                            >
                              {casino.nombre}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-gray-500">None</span>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() =>
                            router.push(
                              `/qwsadf568ghio0pkjhb/clients/${client.id}/activity`
                            )
                          }
                          className="rounded bg-red-800 px-3 py-2 font-semibold hover:bg-red-700"
                        >
                          View Activity
                        </button>

                        <button
                          onClick={() => editClient(client)}
                          className="rounded bg-zinc-800 px-3 py-2 hover:bg-zinc-700"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => toggleClientStatus(client)}
                          className="rounded bg-zinc-800 px-3 py-2 hover:bg-zinc-700"
                        >
                          {client.activo ? 'Deactivate' : 'Activate'}
                        </button>

                        <button
                          onClick={() => deleteClient(client.id)}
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

      {/* ============================ CASINO FORM ============================ */}
      <section
        id="casino-form"
        className="rounded-xl border border-gray-800 bg-zinc-950 p-5"
      >
        <h2 className="mb-2 text-xl font-semibold">
          {casinoEditingId ? 'Edit Casino' : 'Register New Casino'}
        </h2>
        <p className="mb-5 text-sm text-gray-400">
          Select the client this casino belongs to, then fill the casino details.
        </p>

        {noClients ? (
          <div className="rounded-lg border border-yellow-700 bg-yellow-950 p-3 text-sm text-yellow-200">
            You must create a client first before adding casinos.
          </div>
        ) : (
          <form onSubmit={saveCasino} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2 md:col-span-2">
                <span className="text-sm text-gray-300">Client</span>
                <select
                  required
                  value={casinoForm.cliente_id}
                  onChange={(e) => handleCasinoClientChange(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
                >
                  <option value="">— Select a client —</option>
                  {clients.map((client) => (
                    <option key={client.id} value={String(client.id)}>
                      {client.nombre}
                      {client.activo ? '' : ' (inactive)'}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2">
                <span className="text-sm text-gray-300">Casino Name</span>
                <input
                  required
                  value={casinoForm.nombre}
                  onChange={(e) =>
                    setCasinoForm((current) => ({
                      ...current,
                      nombre: e.target.value,
                    }))
                  }
                  placeholder="Enter casino name"
                  className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm text-gray-300">Address</span>
                <input
                  value={casinoForm.direccion}
                  onChange={(e) =>
                    setCasinoForm((current) => ({
                      ...current,
                      direccion: e.target.value,
                    }))
                  }
                  placeholder="Optional address"
                  className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm text-gray-300">Time Zone</span>
                <select
                  value={casinoForm.zona_horaria}
                  onChange={(e) =>
                    setCasinoForm((current) => ({
                      ...current,
                      zona_horaria: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-700 bg-black p-3 outline-none focus:border-red-600"
                >
                  {timeZones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              </label>

              <label className="mt-7 flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={casinoForm.activo}
                  onChange={(e) =>
                    setCasinoForm((current) => ({
                      ...current,
                      activo: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-red-600"
                />
                <span className="text-sm text-gray-300">Active Casino</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={savingCasino}
                className="rounded-lg bg-red-700 px-6 py-3 font-semibold hover:bg-red-600 disabled:opacity-50"
              >
                {savingCasino
                  ? 'Saving...'
                  : casinoEditingId
                    ? 'Update Casino'
                    : 'Save Casino'}
              </button>

              {casinoEditingId && (
                <button
                  type="button"
                  onClick={resetCasinoForm}
                  className="rounded-lg border border-gray-600 px-6 py-3 hover:bg-zinc-800"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
      </section>

      {/* ============================ CASINOS TABLE ============================ */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={casinoSearch}
            onChange={(e) => setCasinoSearch(e.target.value)}
            placeholder="Search casinos by name or client..."
            className="flex-1 rounded-lg border border-gray-700 bg-zinc-950 p-3"
          />

          <select
            value={casinoFilter}
            onChange={(e) => setCasinoFilter(e.target.value)}
            className="rounded-lg border border-gray-700 bg-zinc-950 p-3"
          >
            <option value="all">All clients</option>
            {clients.map((client) => (
              <option key={client.id} value={String(client.id)}>
                {client.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-zinc-900 text-gray-300">
              <tr>
                <th className="p-4">Casino</th>
                <th className="p-4">Client</th>
                <th className="p-4">Address</th>
                <th className="p-4">Time Zone</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loadingCasinos ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-gray-400">
                    Loading casinos...
                  </td>
                </tr>
              ) : filteredCasinos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-gray-400">
                    No casinos found.
                  </td>
                </tr>
              ) : (
                filteredCasinos.map((casino) => (
                  <tr key={casino.id} className="border-t border-gray-800">
                    <td className="p-4 font-semibold">{casino.nombre}</td>
                    <td className="p-4">
                      {casino.clientes?.nombre ?? (
                        <span className="text-gray-500">Unknown</span>
                      )}
                    </td>
                    <td className="p-4">
                      {casino.direccion || (
                        <span className="text-gray-500">—</span>
                      )}
                    </td>
                    <td className="p-4">{casino.zona_horaria}</td>
                    <td className="p-4">
                      <span
                        className={
                          casino.activo
                            ? 'rounded-full bg-green-950 px-3 py-1 text-green-400'
                            : 'rounded-full bg-zinc-800 px-3 py-1 text-gray-400'
                        }
                      >
                        {casino.activo ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => editCasino(casino)}
                          className="rounded bg-zinc-800 px-3 py-2 hover:bg-zinc-700"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => toggleCasinoStatus(casino)}
                          className="rounded bg-zinc-800 px-3 py-2 hover:bg-zinc-700"
                        >
                          {casino.activo ? 'Deactivate' : 'Activate'}
                        </button>

                        <button
                          onClick={() => deleteCasino(casino.id)}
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