
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type Client = {
  id: number
  nombre: string
  activo: boolean
}

type Casino = {
  id: number
  cliente_id: number
  nombre: string
  zona_horaria: string
  activo: boolean
}

type AlgorithmConfig = {
  id: number
  cliente_casino_id: number
  activo: boolean
  version: number
}

type PayoutConfig = {
  id: number
  cliente_casino_id: number
  activo: boolean
  apuestas_habilitadas: boolean
  version: number
}

export default function AlgorithmsPage() {
  const supabase = useMemo(() => createClient(), [])

  const [clients, setClients] = useState<Client[]>([])
  const [casinos, setCasinos] = useState<Casino[]>([])
  const [algorithms, setAlgorithms] = useState<AlgorithmConfig[]>([])
  const [payouts, setPayouts] = useState<PayoutConfig[]>([])

  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Load all clients, casinos and their configurations.
  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [
        clientsResult,
        casinosResult,
        algorithmsResult,
        payoutsResult,
      ] = await Promise.all([
        supabase
          .from('clientes')
          .select('id,nombre,activo')
          .order('nombre'),

        supabase
          .from('clientes_casinos')
          .select('id,cliente_id,nombre,zona_horaria,activo')
          .order('nombre'),

        supabase
          .from('algoritmos_casino')
          .select('id,cliente_casino_id,activo,version'),

        supabase
          .from('configuracion_pagos_casino')
          .select('id,cliente_casino_id,activo,apuestas_habilitadas,version'),
      ])

      const firstError =
        clientsResult.error ||
        casinosResult.error ||
        algorithmsResult.error ||
        payoutsResult.error

      if (firstError) {
        throw new Error(firstError.message)
      }

      setClients(clientsResult.data || [])
      setCasinos(casinosResult.data || [])
      setAlgorithms(algorithmsResult.data || [])
      setPayouts(payoutsResult.data || [])
    } catch (err) {
      setClients([])
      setCasinos([])
      setAlgorithms([])
      setPayouts([])

      setError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while loading data.'
      )
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Create lookup maps for faster configuration access.
  const algorithmMap = useMemo(
    () => new Map(
      algorithms.map((item) => [item.cliente_casino_id, item])
    ),
    [algorithms]
  )

  const payoutMap = useMemo(
    () => new Map(
      payouts.map((item) => [item.cliente_casino_id, item])
    ),
    [payouts]
  )

  // Filter and group casinos by client.
  const groupedByClient = useMemo(() => {
    const term = search.trim().toLowerCase()

    return clients
      .filter((client) => showInactive || client.activo)
      .map((client) => {
        const clientCasinos = casinos.filter((casino) => {
          if (casino.cliente_id !== client.id) return false

          if (!showInactive && !casino.activo) return false

          const matchesSearch =
            !term ||
            client.nombre.toLowerCase().includes(term) ||
            casino.nombre.toLowerCase().includes(term) ||
            String(casino.id).includes(term)

          return matchesSearch
        })

        return {
          client,
          casinos: clientCasinos,
        }
      })
      .filter((group) => group.casinos.length > 0)
  }, [clients, casinos, search, showInactive])

  const totalActiveCasinos = casinos.filter(
    (casino) => casino.activo
  ).length

  const configuredAlgorithms = casinos.filter(
    (casino) => algorithmMap.has(casino.id)
  ).length

  const configuredPayouts = casinos.filter(
    (casino) => payoutMap.has(casino.id)
  ).length

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-7xl space-y-8">

        {/* Header */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-red-500">
              Management
            </p>

            <h1 className="mt-2 text-3xl font-black tracking-wide">
              ALGORITHMS & PAYOUTS
            </h1>

            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Manage prediction models, payout settings and betting controls
              independently for each casino.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="rounded-md border border-zinc-700 px-5 py-3 text-sm font-bold transition hover:border-red-700 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'LOADING...' : 'REFRESH DATA'}
          </button>
        </header>

        {/* Statistics */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
              Total Clients
            </p>
            <p className="mt-2 text-3xl font-black tabular-nums">
              {clients.length}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
              Total Casinos
            </p>
            <p className="mt-2 text-3xl font-black tabular-nums">
              {casinos.length}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
              Active Casinos
            </p>
            <p className="mt-2 text-3xl font-black tabular-nums">
              {totalActiveCasinos}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
              Configured Casinos
            </p>
            <p className="mt-2 text-3xl font-black tabular-nums">
              {configuredAlgorithms} / {casinos.length}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Algorithm configurations
            </p>
          </div>
        </section>

        {/* Search and filters */}
        <section className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search client, casino or casino ID..."
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 focus:border-red-700"
          />

          <label className="flex shrink-0 cursor-pointer items-center gap-3 rounded-md border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) => setShowInactive(event.target.checked)}
              className="size-4 accent-red-600"
            />
            Show inactive clients and casinos
          </label>
        </section>

        {/* Loading */}
        {loading && (
          <div className="py-20 text-center">
            <p className="text-sm font-bold tracking-widest text-zinc-500">
              LOADING CASINOS AND CONFIGURATIONS...
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="rounded-lg border border-red-900 bg-red-950/30 p-5">
            <p className="font-bold text-red-400">
              UNABLE TO LOAD DATA
            </p>

            <p className="mt-2 break-words text-sm text-zinc-300">
              {error}
            </p>

            <button
              type="button"
              onClick={loadData}
              className="mt-4 rounded-md bg-red-800 px-4 py-2 text-sm font-bold hover:bg-red-700"
            >
              TRY AGAIN
            </button>
          </div>
        )}

        {/* Client and casino groups */}
        {!loading && !error && (
          <>
            {groupedByClient.length === 0 ? (
              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-10 text-center">
                <p className="font-bold tracking-wide">
                  NO CASINOS FOUND
                </p>

                <p className="mt-2 text-sm text-zinc-500">
                  No casinos match your current search or filters.
                </p>
              </div>
            ) : (
              <div className="space-y-10">
                {groupedByClient.map(({ client, casinos: clientCasinos }) => {
                  const activeCount = clientCasinos.filter(
                    (casino) => casino.activo
                  ).length

                  return (
                    <section key={client.id} className="space-y-4">

                      {/* Client header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                        <div className="flex items-center gap-3">
                          <h2 className="text-lg font-black tracking-wide">
                            {client.nombre}
                          </h2>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              client.activo
                                ? 'bg-green-950 text-green-400'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {client.activo ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </div>

                        <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                          {clientCasinos.length}{' '}
                          {clientCasinos.length === 1 ? 'CASINO' : 'CASINOS'}
                          {' · '}
                          {activeCount} ACTIVE
                        </p>
                      </div>

                      {/* Casino cards */}
                      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        {clientCasinos.map((casino) => {
                          const algorithm = algorithmMap.get(casino.id)
                          const payout = payoutMap.get(casino.id)

                          return (
                            <article
                              key={casino.id}
                              className="rounded-lg border border-zinc-800 bg-zinc-950 p-5 transition hover:border-zinc-600"
                            >
                              {/* Casino information */}
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h3 className="break-words text-xl font-black">
                                    {casino.nombre}
                                  </h3>

                                  <p className="mt-2 text-xs text-zinc-500">
                                    Casino ID: {casino.id}
                                  </p>

                                  <p className="mt-1 text-xs text-zinc-500">
                                    Time zone: {casino.zona_horaria}
                                  </p>
                                </div>

                                <span
                                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                                    casino.activo
                                      ? 'bg-green-950 text-green-400'
                                      : 'bg-zinc-800 text-zinc-400'
                                  }`}
                                >
                                  {casino.activo ? 'ACTIVE' : 'INACTIVE'}
                                </span>
                              </div>

                              {/* Configuration status */}
                              <div className="my-5 grid grid-cols-2 gap-3">

                                {/* Algorithm */}
                                <div className="rounded-md border border-zinc-800 p-3">
                                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                                    Algorithm
                                  </p>

                                  <p className="mt-2 text-sm font-bold">
                                    {!algorithm
                                      ? 'Not configured'
                                      : algorithm.activo
                                        ? 'Enabled'
                                        : 'Disabled'}
                                  </p>

                                  {algorithm && (
                                    <p className="mt-1 text-xs text-zinc-500">
                                      Version {algorithm.version}
                                    </p>
                                  )}
                                </div>

                                {/* Payouts */}
                                <div className="rounded-md border border-zinc-800 p-3">
                                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                                    Payouts
                                  </p>

                                  <p className="mt-2 text-sm font-bold">
                                    {!payout
                                      ? 'Not configured'
                                      : payout.activo
                                        ? 'Enabled'
                                        : 'Disabled'}
                                  </p>

                                  {payout && (
                                    <p className="mt-1 text-xs text-zinc-500">
                                      {payout.apuestas_habilitadas
                                        ? 'Betting enabled'
                                        : 'Betting suspended'}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Configuration action */}
                              <Link
                                href={`/qwsadf568ghio0pkjhb/algorithms/${casino.id}`}
                                className="block w-full rounded-md bg-red-800 px-4 py-3 text-center text-sm font-black tracking-wide transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-black"
                              >
                                CONFIGURE CASINO
                              </Link>
                            </article>
                          )
                        })}
                      </div>
                    </section>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* Configuration summary */}
        {!loading && !error && casinos.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-950 p-5">
            <h2 className="text-sm font-black uppercase tracking-widest">
              Configuration Overview
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-zinc-500">
                  Casinos with algorithm configuration
                </p>
                <p className="mt-1 text-xl font-bold">
                  {configuredAlgorithms} / {casinos.length}
                </p>
              </div>

              <div>
                <p className="text-xs text-zinc-500">
                  Casinos with payout configuration
                </p>
                <p className="mt-1 text-xl font-bold">
                  {configuredPayouts} / {casinos.length}
                </p>
              </div>
            </div>
          </section>
        )}

      </div>
    </main>
  )
}
