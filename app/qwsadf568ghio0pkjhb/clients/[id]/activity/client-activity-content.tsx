
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Client = {
  id: number
  nombre: string
  zona_horaria: string
  activo: boolean
}

type Casino = {
  id: number
  cliente_id: number
  nombre: string
  direccion: string | null
  zona_horaria: string
  activo: boolean
}

type Bet = {
  id: number
  cliente_casino_id: number
  evento_casino_id: number
  pelea_id: number
  monto_apostado: number
  monto_a_pagar: number
  tipo_apuesta: string
  moneda: string
  estado_pago: 'pending' | 'paid'
  fecha_apuesta: string
  pagada_en: string | null
}

type BetPayment = {
  id: number
  apuesta_id: number
  monto_pagado: number
  pagado_en: string
}

type CurrencyTotal = {
  received: number
  pending: number
  potentialPrize: number
  prizePaid: number
  netMovement: number
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount)
}

function formatDate(date: string | null, timezone: string) {
  if (!date) return '—'

  try {
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone || 'UTC',
    }).format(new Date(date))
  } catch {
    return new Date(date).toLocaleString('en-US')
  }
}

export default function ClientActivityContent({
  clientId,
}: {
  clientId: number
}) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [client, setClient] = useState<Client | null>(null)
  const [casinos, setCasinos] = useState<Casino[]>([])
  const [bets, setBets] = useState<Bet[]>([])
  const [payments, setPayments] = useState<BetPayment[]>([])
  const [selectedCasino, setSelectedCasino] = useState('all')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadActivity = useCallback(async () => {
    if (!Number.isInteger(clientId) || clientId <= 0) {
      setError('Invalid client ID.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const {
        data: clientData,
        error: clientError,
      } = await supabase
        .from('clientes')
        .select('id, nombre, zona_horaria, activo')
        .eq('id', clientId)
        .single()

      if (clientError) throw clientError

      setClient(clientData as Client)

      const {
        data: casinoData,
        error: casinoError,
      } = await supabase
        .from('clientes_casinos')
        .select('id, cliente_id, nombre, direccion, zona_horaria, activo')
        .eq('cliente_id', clientId)
        .order('nombre')

      if (casinoError) throw casinoError

      const casinoList = (casinoData || []) as Casino[]
      setCasinos(casinoList)

      if (casinoList.length === 0) {
        setBets([])
        setPayments([])
        setLoading(false)
        return
      }

      const casinoIds = casinoList.map((casino) => casino.id)

      const {
        data: betData,
        error: betError,
      } = await supabase
        .from('apuestas')
        .select(`
          id,
          cliente_casino_id,
          evento_casino_id,
          pelea_id,
          monto_apostado,
          monto_a_pagar,
          tipo_apuesta,
          moneda,
          estado_pago,
          fecha_apuesta,
          pagada_en
        `)
        .in('cliente_casino_id', casinoIds)
        .order('fecha_apuesta', { ascending: false })

      if (betError) throw betError

      const betList = (betData || []) as Bet[]
      setBets(betList)

      if (betList.length === 0) {
        setPayments([])
        setLoading(false)
        return
      }

      const betIds = betList.map((bet) => bet.id)

      const {
        data: paymentData,
        error: paymentError,
      } = await supabase
        .from('apuestas_pagos')
        .select('id, apuesta_id, monto_pagado, pagado_en')
        .in('apuesta_id', betIds)
        .order('pagado_en', { ascending: false })

      if (paymentError) throw paymentError

      setPayments((paymentData || []) as BetPayment[])
    } catch (err) {
      console.error('Error loading client activity:', err)
      setError('Unable to load client activity. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [clientId, supabase])

  useEffect(() => {
    void loadActivity()
  }, [loadActivity])

  const visibleCasinos = useMemo(() => {
    if (selectedCasino === 'all') return casinos

    return casinos.filter(
      (casino) => casino.id === Number(selectedCasino)
    )
  }, [casinos, selectedCasino])

  const visibleCasinoIds = useMemo(
    () => new Set(visibleCasinos.map((casino) => casino.id)),
    [visibleCasinos]
  )

  const visibleBets = useMemo(
    () => bets.filter((bet) => visibleCasinoIds.has(bet.cliente_casino_id)),
    [bets, visibleCasinoIds]
  )

  const paymentsByBet = useMemo(() => {
    const result = new Map<number, number>()

    for (const payment of payments) {
      result.set(
        payment.apuesta_id,
        (result.get(payment.apuesta_id) || 0) +
          Number(payment.monto_pagado)
      )
    }

    return result
  }, [payments])

  const totalsByCurrency = useMemo(() => {
    const totals: Record<string, CurrencyTotal> = {}

    for (const bet of visibleBets) {
      const currency = bet.moneda

      if (!totals[currency]) {
        totals[currency] = {
          received: 0,
          pending: 0,
          potentialPrize: 0,
          prizePaid: 0,
          netMovement: 0,
        }
      }

      const total = totals[currency]
      const stake = Number(bet.monto_apostado)
      const potentialPrize = Number(bet.monto_a_pagar)
      const prizePaid = paymentsByBet.get(bet.id) || 0

      if (bet.estado_pago === 'paid') {
        total.received += stake
      } else {
        total.pending += stake
      }

      total.potentialPrize += potentialPrize
      total.prizePaid += prizePaid
    }

    for (const currency of Object.keys(totals)) {
      totals[currency].netMovement =
        totals[currency].received - totals[currency].prizePaid
    }

    return totals
  }, [visibleBets, paymentsByBet])

  const casinoById = useMemo(
    () => new Map(casinos.map((casino) => [casino.id, casino])),
    [casinos]
  )

  if (loading) {
    return (
      <main className="min-h-screen bg-black p-8 text-center text-white">
        <p className="font-bold tracking-widest">
          LOADING CLIENT ACTIVITY...
        </p>
      </main>
    )
  }

  if (error) {
    return (
      <main className="min-h-screen bg-black p-6 text-white">
        <button
          onClick={() => router.back()}
          className="mb-6 rounded bg-red-800 px-4 py-2 font-semibold hover:bg-red-700"
        >
          BACK
        </button>

        <div className="rounded-lg border border-red-800 bg-zinc-950 p-5 text-red-400">
          {error}
        </div>

        <button
          onClick={() => void loadActivity()}
          className="mt-4 rounded bg-red-800 px-4 py-2 font-semibold hover:bg-red-700"
        >
          TRY AGAIN
        </button>
      </main>
    )
  }

  if (!client) return null

  return (
    <main className="min-h-screen bg-black px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold tracking-widest text-red-500">
              CLIENT ACTIVITY
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {client.nombre}
            </h1>

            <p className="mt-2 text-sm text-zinc-400">
              Time zone: {client.zona_horaria}
            </p>

            <p className="mt-1 text-sm text-zinc-400">
              Status: {client.activo ? 'Active' : 'Inactive'}
            </p>
          </div>

          <button
            onClick={() => router.push('/qwsadf568ghio0pkjhb/clients')}
            className="rounded bg-red-800 px-4 py-2 font-semibold hover:bg-red-700"
          >
            BACK TO CLIENTS
          </button>
        </div>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Casino Activity</h2>

            <select
              value={selectedCasino}
              onChange={(event) => setSelectedCasino(event.target.value)}
              className="rounded border border-zinc-700 bg-zinc-950 px-4 py-2 text-white"
            >
              <option value="all">All Casinos</option>

              {casinos.map((casino) => (
                <option key={casino.id} value={String(casino.id)}>
                  {casino.nombre}
                </option>
              ))}
            </select>
          </div>

          {casinos.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-6 text-zinc-400">
              This client has no casinos registered.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCasinos.map((casino) => (
                <div
                  key={casino.id}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 p-5"
                >
                  <h3 className="text-lg font-bold">{casino.nombre}</h3>

                  <p className="mt-2 text-sm text-zinc-400">
                    {casino.direccion || 'No address registered'}
                  </p>

                  <p className="mt-2 text-sm text-zinc-400">
                    Time zone: {casino.zona_horaria}
                  </p>

                  <p className="mt-2 text-sm">
                    Status:{' '}
                    <span
                      className={
                        casino.activo ? 'text-green-400' : 'text-red-400'
                      }
                    >
                      {casino.activo ? 'Active' : 'Inactive'}
                    </span>
                  </p>

                  <p className="mt-3 text-sm text-zinc-400">
                    {bets.filter(
                      (bet) => bet.cliente_casino_id === casino.id
                    ).length}{' '}
                    bets
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">Financial Summary</h2>

          {Object.keys(totalsByCurrency).length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-6 text-zinc-400">
              No betting activity available.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Object.entries(totalsByCurrency).map(([currency, total]) => (
                <div
                  key={currency}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 p-5"
                >
                  <h3 className="mb-4 text-lg font-bold">{currency}</h3>

                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-zinc-400">Received Stakes</span>
                      <strong className="text-green-400">
                        {formatMoney(total.received, currency)}
                      </strong>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-zinc-400">Pending Stakes</span>
                      <strong>
                        {formatMoney(total.pending, currency)}
                      </strong>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-zinc-400">Potential Prizes</span>
                      <strong>
                        {formatMoney(total.potentialPrize, currency)}
                      </strong>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-zinc-400">Prizes Paid</span>
                      <strong className="text-red-400">
                        {formatMoney(total.prizePaid, currency)}
                      </strong>
                    </div>

                    <div className="border-t border-zinc-800 pt-3">
                      <div className="flex justify-between gap-3">
                        <span className="font-bold">Net Cash Movement</span>
                        <strong
                          className={
                            total.netMovement >= 0
                              ? 'text-green-400'
                              : 'text-red-400'
                          }
                        >
                          {formatMoney(total.netMovement, currency)}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Betting History</h2>

            <span className="text-sm text-zinc-400">
              {visibleBets.length} records
            </span>
          </div>

          {visibleBets.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-6 text-zinc-400">
              No bets found for this selection.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-800">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-zinc-900 text-zinc-300">
                  <tr>
                    <th className="p-3">Bet ID</th>
                    <th className="p-3">Casino</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Event ID</th>
                    <th className="p-3">Fight ID</th>
                    <th className="p-3">Bet Type</th>
                    <th className="p-3">Stake</th>
                    <th className="p-3">Potential Prize</th>
                    <th className="p-3">Stake Status</th>
                    <th className="p-3">Prize Paid</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleBets.map((bet) => {
                    const casino = casinoById.get(bet.cliente_casino_id)
                    const timezone =
                      casino?.zona_horaria ||
                      client.zona_horaria ||
                      'UTC'

                    const prizePaid =
                      paymentsByBet.get(bet.id) || 0

                    return (
                      <tr
                        key={bet.id}
                        className="border-t border-zinc-800"
                      >
                        <td className="p-3">{bet.id}</td>

                        <td className="p-3">
                          {casino?.nombre || '—'}
                        </td>

                        <td className="p-3 whitespace-nowrap">
                          {formatDate(bet.fecha_apuesta, timezone)}
                        </td>

                        <td className="p-3">{bet.evento_casino_id}</td>
                        <td className="p-3">{bet.pelea_id}</td>
                        <td className="p-3">{bet.tipo_apuesta}</td>

                        <td className="p-3 whitespace-nowrap">
                          {formatMoney(Number(bet.monto_apostado), bet.moneda)}
                        </td>

                        <td className="p-3 whitespace-nowrap">
                          {formatMoney(Number(bet.monto_a_pagar), bet.moneda)}
                        </td>

                        <td className="p-3">
                          <span
                            className={
                              bet.estado_pago === 'paid'
                                ? 'font-semibold text-green-400'
                                : 'font-semibold text-yellow-400'
                            }
                          >
                            {bet.estado_pago === 'paid' ? 'Paid' : 'Pending'}
                          </span>
                        </td>

                        <td className="p-3 whitespace-nowrap">
                          {formatMoney(prizePaid, bet.moneda)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
