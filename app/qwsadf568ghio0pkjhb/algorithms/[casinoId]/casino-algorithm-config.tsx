'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type Weights = {
  record_gallo: number
  fuerza: number
  velocidad: number
  agresividad: number
  record_traba: number
}

type AlgorithmConfig = {
  id?: number
  nombre: string
  activo: boolean
  version: number
  pesos: Weights
}

type PayoutMode = 'automatic' | 'percentage' | 'manual'

type PayoutConfig = {
  id?: number
  activo: boolean
  modo: PayoutMode
  ajuste_porcentual: number
  pagos_manuales: Record<string, number>
  maximo_pago_apuesta: string
  maxima_exposicion_pelea: string
  requiere_aprobacion: boolean
  apuestas_habilitadas: boolean
  version: number
}

type Casino = {
  id: number
  nombre: string
  direccion: string | null
  zona_horaria: string
  activo: boolean
  cliente_id: number
  cliente: {
    id: number
    nombre: string
  } | null
}

const DEFAULT_WEIGHTS: Weights = {
  record_gallo: 48,
  fuerza: 12.8,
  velocidad: 12.8,
  agresividad: 6.4,
  record_traba: 20,
}

const DEFAULT_ALGORITHM: AlgorithmConfig = {
  nombre: 'Default model',
  activo: true,
  version: 1,
  pesos: DEFAULT_WEIGHTS,
}

const DEFAULT_PAYOUT: PayoutConfig = {
  activo: true,
  modo: 'automatic',
  ajuste_porcentual: 0,
  pagos_manuales: {},
  maximo_pago_apuesta: '',
  maxima_exposicion_pelea: '',
  requiere_aprobacion: false,
  apuestas_habilitadas: true,
  version: 1,
}

const inputClass =
  'mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-white outline-none transition focus:border-red-600'

const buttonClass =
  'rounded-lg bg-red-700 px-5 py-3 text-sm font-bold tracking-wide text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50'

function toNumberOrNull(value: string) {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function CasinoAlgorithmConfig({
  casinoId,
}: {
  casinoId: number
}) {
  const supabase = useMemo(() => createClient(), [])

  const [casino, setCasino] = useState<Casino | null>(null)
  const [algorithm, setAlgorithm] =
    useState<AlgorithmConfig>(DEFAULT_ALGORITHM)
  const [payout, setPayout] =
    useState<PayoutConfig>(DEFAULT_PAYOUT)

  const [loading, setLoading] = useState(true)
  const [savingAlgorithm, setSavingAlgorithm] = useState(false)
  const [savingPayout, setSavingPayout] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [manualPaymentsText, setManualPaymentsText] = useState('{}')

  const totalWeight = Object.values(algorithm.pesos).reduce(
    (total, value) => total + Number(value || 0),
    0
  )

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const [
        casinoResult,
        algorithmResult,
        payoutResult,
      ] = await Promise.all([
        supabase
          .from('clientes_casinos')
          .select(`
            id,
            nombre,
            direccion,
            zona_horaria,
            activo,
            cliente_id,
            cliente:clientes (
              id,
              nombre
            )
          `)
          .eq('id', casinoId)
          .maybeSingle(),

        supabase
          .from('algoritmos_casino')
          .select('*')
          .eq('cliente_casino_id', casinoId)
          .maybeSingle(),

        supabase
          .from('configuracion_pagos_casino')
          .select('*')
          .eq('cliente_casino_id', casinoId)
          .maybeSingle(),
      ])

      if (casinoResult.error) throw casinoResult.error
      if (algorithmResult.error) throw algorithmResult.error
      if (payoutResult.error) throw payoutResult.error

      if (!casinoResult.data) {
        setCasino(null)
        setError('Casino not found or access denied.')
        return
      }

      setCasino(casinoResult.data as unknown as Casino)

      if (algorithmResult.data) {
        const saved = algorithmResult.data

        const savedWeights = saved.pesos as Partial<Weights>

        setAlgorithm({
          id: saved.id,
          nombre: saved.nombre,
          activo: saved.activo,
          version: saved.version,
          pesos: {
            record_gallo: Number(savedWeights.record_gallo ?? 48) * 100 / 100,
            fuerza: Number(savedWeights.fuerza ?? 12.8) * 100 / 100,
            velocidad: Number(savedWeights.velocidad ?? 12.8) * 100 / 100,
            agresividad: Number(savedWeights.agresividad ?? 6.4) * 100 / 100,
            record_traba: Number(savedWeights.record_traba ?? 20) * 100 / 100,
          },
        })
      } else {
        setAlgorithm(DEFAULT_ALGORITHM)
      }

      if (payoutResult.data) {
        const saved = payoutResult.data

        const manualPayments =
          (saved.pagos_manuales as Record<string, number>) || {}

        setPayout({
          id: saved.id,
          activo: saved.activo,
          modo: saved.modo,
          ajuste_porcentual: Number(saved.ajuste_porcentual),
          pagos_manuales: manualPayments,
          maximo_pago_apuesta:
            saved.maximo_pago_apuesta == null
              ? ''
              : String(saved.maximo_pago_apuesta),
          maxima_exposicion_pelea:
            saved.maxima_exposicion_pelea == null
              ? ''
              : String(saved.maxima_exposicion_pelea),
          requiere_aprobacion: saved.requiere_aprobacion,
          apuestas_habilitadas: saved.apuestas_habilitadas,
          version: saved.version,
        })

        setManualPaymentsText(
          JSON.stringify(manualPayments, null, 2)
        )
      } else {
        setPayout(DEFAULT_PAYOUT)
        setManualPaymentsText('{}')
      }
    } catch (err) {
      console.error('Configuration loading error:', err)
      setError('Unable to load casino configuration.')
    } finally {
      setLoading(false)
    }
  }, [casinoId, supabase])

  useEffect(() => {
    void loadData()
  }, [loadData])

  function updateWeight(key: keyof Weights, value: string) {
    const number = Number(value)

    setAlgorithm((current) => ({
      ...current,
      pesos: {
        ...current.pesos,
        [key]: Number.isFinite(number) ? number : 0,
      },
    }))
  }

  async function saveAlgorithm() {
    setError('')
    setSuccess('')

    if (!algorithm.nombre.trim()) {
      setError('Enter an algorithm name.')
      return
    }

    if (Object.values(algorithm.pesos).some(
      (value) => !Number.isFinite(value) || value < 0
    )) {
      setError('Weights must be valid non-negative numbers.')
      return
    }

    if (Math.abs(totalWeight - 100) > 0.001) {
      setError('The total algorithm weight must equal 100%.')
      return
    }

    setSavingAlgorithm(true)

    try {
      const weightsForDatabase = {
        record_gallo: algorithm.pesos.record_gallo / 100,
        fuerza: algorithm.pesos.fuerza / 100,
        velocidad: algorithm.pesos.velocidad / 100,
        agresividad: algorithm.pesos.agresividad / 100,
        record_traba: algorithm.pesos.record_traba / 100,
      }

      const { error: saveError } = await supabase
        .from('algoritmos_casino')
        .upsert(
          {
            cliente_casino_id: casinoId,
            nombre: algorithm.nombre.trim(),
            activo: algorithm.activo,
            version: algorithm.version + 1,
            pesos: weightsForDatabase,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: 'cliente_casino_id',
          }
        )

      if (saveError) throw saveError

      setSuccess('Algorithm configuration saved successfully.')
      await loadData()
    } catch (err) {
      console.error('Algorithm save error:', err)
      setError('Unable to save algorithm configuration.')
    } finally {
      setSavingAlgorithm(false)
    }
  }

  async function savePayout() {
    setError('')
    setSuccess('')

    if (
      !Number.isFinite(payout.ajuste_porcentual) ||
      payout.ajuste_porcentual < -90 ||
      payout.ajuste_porcentual > 100
    ) {
      setError('Percentage adjustment must be between -90 and 100.')
      return
    }

    const maxPayment = toNumberOrNull(payout.maximo_pago_apuesta)
    const maxExposure = toNumberOrNull(payout.maxima_exposicion_pelea)

    if (
      (payout.maximo_pago_apuesta.trim() !== '' &&
        (maxPayment === null || maxPayment <= 0)) ||
      (payout.maxima_exposicion_pelea.trim() !== '' &&
        (maxExposure === null || maxExposure <= 0))
    ) {
      setError('Payment limits must be positive numbers or left empty.')
      return
    }

    let manualPayments: Record<string, number>

    try {
      const parsed = JSON.parse(manualPaymentsText)

      if (
        parsed === null ||
        Array.isArray(parsed) ||
        typeof parsed !== 'object'
      ) {
        throw new Error('Manual payments must be a JSON object.')
      }

      for (const [key, value] of Object.entries(parsed)) {
        if (!key.trim() || typeof value !== 'number' ||
          !Number.isFinite(value) || value <= 0) {
          throw new Error(
            'Each manual payment must have a name and a positive numeric multiplier.'
          )
        }
      }

      manualPayments = parsed
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid manual payments JSON.'
      )
      return
    }

    if (
      payout.modo === 'manual' &&
      Object.keys(manualPayments).length === 0
    ) {
      setError('Add at least one manual payout multiplier.')
      return
    }

    setSavingPayout(true)

    try {
      const { error: saveError } = await supabase
        .from('configuracion_pagos_casino')
        .upsert(
          {
            cliente_casino_id: casinoId,
            activo: payout.activo,
            modo: payout.modo,
            ajuste_porcentual: payout.ajuste_porcentual,
            pagos_manuales: manualPayments,
            maximo_pago_apuesta: maxPayment,
            maxima_exposicion_pelea: maxExposure,
            requiere_aprobacion: payout.requiere_aprobacion,
            apuestas_habilitadas: payout.apuestas_habilitadas,
            version: payout.version + 1,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: 'cliente_casino_id',
          }
        )

      if (saveError) throw saveError

      setSuccess('Payout configuration saved successfully.')
      await loadData()
    } catch (err) {
      console.error('Payout save error:', err)
      setError('Unable to save payout configuration.')
    } finally {
      setSavingPayout(false)
    }
  }

  if (loading) {
    return (
      <main className="py-20 text-center text-white">
        <p className="font-bold tracking-widest">
          LOADING CONFIGURATION...
        </p>
      </main>
    )
  }

  if (!casino) {
    return (
      <main className="py-16 text-center text-white">
        <p className="text-lg font-bold">
          {error || 'Casino not found.'}
        </p>

        <Link
          href="/qwsadf568ghio0pkjhb/algorithms"
          className="mt-6 inline-block text-red-500 hover:text-red-400"
        >
          BACK TO ALGORITHMS
        </Link>
      </main>
    )
  }

  return (
    <main className="space-y-8 text-white">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/qwsadf568ghio0pkjhb/algorithms"
            className="text-sm font-bold text-red-500 hover:text-red-400"
          >
            ← BACK TO ALGORITHMS
          </Link>

          <h1 className="mt-4 text-3xl font-black uppercase tracking-wide">
            Casino Configuration
          </h1>

          <p className="mt-2 text-zinc-400">
            {casino.cliente?.nombre || 'Client'} / {casino.nombre}
          </p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3">
          <p className="text-xs font-bold tracking-widest text-zinc-500">
            CASINO STATUS
          </p>
          <p className={casino.activo ? 'mt-1 font-bold text-green-500' : 'mt-1 font-bold text-red-500'}>
            {casino.activo ? 'ACTIVE' : 'INACTIVE'}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950/40 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-800 bg-green-950/30 p-4 text-sm text-green-300">
          {success}
        </div>
      )}

      {/* PREDICTION ALGORITHM */}

      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 md:p-7">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-black tracking-wide">
              PREDICTION ALGORITHM
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Configure the prediction model weights.
            </p>
          </div>

          <span className="rounded-md border border-zinc-700 px-3 py-2 text-xs font-bold text-zinc-400">
            VERSION {algorithm.version}
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="text-sm font-bold text-zinc-300">
              ALGORITHM NAME
            </label>
            <input
              className={inputClass}
              value={algorithm.nombre}
              onChange={(event) =>
                setAlgorithm((current) => ({
                  ...current,
                  nombre: event.target.value,
                }))
              }
              placeholder="Default model"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-black px-4 py-3">
            <div>
              <p className="font-bold">ALGORITHM STATUS</p>
              <p className="mt-1 text-xs text-zinc-500">
                Enable or disable this model.
              </p>
            </div>

            <input
              type="checkbox"
              checked={algorithm.activo}
              onChange={(event) =>
                setAlgorithm((current) => ({
                  ...current,
                  activo: event.target.checked,
                }))
              }
              className="h-5 w-5 accent-red-600"
            />
          </div>
        </div>

        <div className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold tracking-wide">
              PREDICTION WEIGHTS
            </h3>

            <span
              className={`rounded-md px-3 py-2 text-sm font-black ${
                Math.abs(totalWeight - 100) < 0.001
                  ? 'bg-green-950 text-green-400'
                  : 'bg-red-950 text-red-400'
              }`}
            >
              TOTAL: {totalWeight.toFixed(2)}%
            </span>
          </div>

          <div className="space-y-5">
            {([
              ['record_gallo', 'ROOSTER RECORD'],
              ['fuerza', 'STRENGTH'],
              ['velocidad', 'SPEED'],
              ['agresividad', 'AGGRESSIVENESS'],
              ['record_traba', 'TRABA RECORD'],
            ] as [keyof Weights, string][]).map(([key, label]) => (
              <div key={key}>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-sm font-bold text-zinc-300">
                    {label}
                  </label>

                  <span className="text-sm font-bold text-red-400">
                    {algorithm.pesos[key].toFixed(2)}%
                  </span>
                </div>

                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={algorithm.pesos[key]}
                  onChange={(event) =>
                    updateWeight(key, event.target.value)
                  }
                  className={inputClass}
                />
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-lg border border-zinc-800 bg-black p-4">
            <p className="text-sm font-bold">WEIGHT DISTRIBUTION</p>

            <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="bg-red-600 transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0,
                    algorithm.pesos.record_gallo +
                    algorithm.pesos.fuerza +
                    algorithm.pesos.velocidad +
                    algorithm.pesos.agresividad
                  ))}%`,
                }}
              />

              <div
                className="bg-zinc-400 transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, algorithm.pesos.record_traba))}%`,
                }}
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-5 text-xs text-zinc-400">
              <span>ROOSTER FACTORS: 80% TARGET</span>
              <span>TRABA RECORD: 20% TARGET</span>
            </div>
          </div>
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="button"
            onClick={saveAlgorithm}
            disabled={savingAlgorithm}
            className={buttonClass}
          >
            {savingAlgorithm ? 'SAVING...' : 'SAVE ALGORITHM'}
          </button>
        </div>
      </section>

      {/* PAYOUT MANAGEMENT */}

      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 md:p-7">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-black tracking-wide">
              PAYOUT MANAGEMENT
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Configure payout rules and betting limits.
            </p>
          </div>

          <span className="rounded-md border border-zinc-700 px-3 py-2 text-xs font-bold text-zinc-400">
            VERSION {payout.version}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-zinc-800 bg-black p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold">PAYOUT CONFIGURATION</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Enable or disable this configuration.
                </p>
              </div>

              <input
                type="checkbox"
                checked={payout.activo}
                onChange={(event) =>
                  setPayout((current) => ({
                    ...current,
                    activo: event.target.checked,
                  }))
                }
                className="h-5 w-5 accent-red-600"
              />
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-black p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold">BETTING STATUS</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Allow or suspend new bets.
                </p>
              </div>

              <input
                type="checkbox"
                checked={payout.apuestas_habilitadas}
                onChange={(event) =>
                  setPayout((current) => ({
                    ...current,
                    apuestas_habilitadas: event.target.checked,
                  }))
                }
                className="h-5 w-5 accent-red-600"
              />
            </div>
          </div>
        </div>

        <div className="mt-7">
          <label className="text-sm font-bold text-zinc-300">
            PAYOUT MODE
          </label>

          <select
            value={payout.modo}
            onChange={(event) =>
              setPayout((current) => ({
                ...current,
                modo: event.target.value as PayoutMode,
              }))
            }
            className={inputClass}
          >
            <option value="automatic">AUTOMATIC</option>
            <option value="percentage">PERCENTAGE ADJUSTMENT</option>
            <option value="manual">MANUAL PAYOUTS</option>
          </select>
        </div>

        {payout.modo === 'automatic' && (
          <div className="mt-5 rounded-lg border border-zinc-800 bg-black p-4">
            <p className="font-bold">AUTOMATIC PAYOUT</p>
            <p className="mt-2 text-sm text-zinc-400">
              The payout calculation will use the automatic calculation
              without applying a percentage adjustment or manual override.
            </p>
          </div>
        )}

        {payout.modo === 'percentage' && (
          <div className="mt-5">
            <label className="text-sm font-bold text-zinc-300">
              PERCENTAGE ADJUSTMENT
            </label>

            <div className="relative">
              <input
                type="number"
                min="-90"
                max="100"
                step="0.1"
                value={payout.ajuste_porcentual}
                onChange={(event) =>
                  setPayout((current) => ({
                    ...current,
                    ajuste_porcentual: Number(event.target.value),
                  }))
                }
                className={inputClass}
              />
              <span className="absolute right-4 top-5 text-zinc-500">
                %
              </span>
            </div>

            <p className="mt-2 text-xs text-zinc-500">
              Allowed range: -90% to +100%. This mode does not combine
              with manual payouts.
            </p>
          </div>
        )}

        {payout.modo === 'manual' && (
          <div className="mt-5">
            <label className="text-sm font-bold text-zinc-300">
              MANUAL PAYOUT MULTIPLIERS (JSON)
            </label>

            <textarea
              rows={7}
              spellCheck={false}
              value={manualPaymentsText}
              onChange={(event) =>
                setManualPaymentsText(event.target.value)
              }
              className={`${inputClass} font-mono text-sm`}
              placeholder={'{\n  "example_type": 1.8\n}'}
            />

            <p className="mt-2 text-xs text-zinc-500">
              Each value is a total payout multiplier, including the
              original stake. The keys must match the bet types used
              by your application.
            </p>
          </div>
        )}

        <div className="mt-8">
          <h3 className="mb-4 font-bold tracking-wide">
            BETTING LIMITS
          </h3>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="text-sm font-bold text-zinc-300">
                MAXIMUM PAYOUT PER BET
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={payout.maximo_pago_apuesta}
                onChange={(event) =>
                  setPayout((current) => ({
                    ...current,
                    maximo_pago_apuesta: event.target.value,
                  }))
                }
                className={inputClass}
                placeholder="No limit"
              />
            </div>

            <div>
              <label className="text-sm font-bold text-zinc-300">
                MAXIMUM EXPOSURE PER FIGHT
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={payout.maxima_exposicion_pelea}
                onChange={(event) =>
                  setPayout((current) => ({
                    ...current,
                    maxima_exposicion_pelea: event.target.value,
                  }))
                }
                className={inputClass}
                placeholder="No limit"
              />
            </div>
          </div>

          <p className="mt-3 text-xs text-zinc-500">
            Leave a limit empty to indicate that no limit is configured.
          </p>
        </div>

        <div className="mt-7 rounded-lg border border-zinc-800 bg-black p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-bold">REQUIRES APPROVAL</p>
              <p className="mt-1 text-xs text-zinc-500">
                Mark bets for approval before processing.
              </p>
            </div>

            <input
              type="checkbox"
              checked={payout.requiere_aprobacion}
              onChange={(event) =>
                setPayout((current) => ({
                  ...current,
                  requiere_aprobacion: event.target.checked,
                }))
              }
              className="h-5 w-5 accent-red-600"
            />
          </div>
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="button"
            onClick={savePayout}
            disabled={savingPayout}
            className={buttonClass}
          >
            {savingPayout ? 'SAVING...' : 'SAVE PAYOUT SETTINGS'}
          </button>
        </div>
      </section>
    </main>
  )
}