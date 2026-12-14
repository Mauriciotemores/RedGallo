
import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Calendar from './calendar'

async function DashboardContent() {
  await connection()

  const supabase = await createClient()

  const { data: authData, error: authError } =
    await supabase.auth.getClaims()

  if (authError || !authData?.claims) {
    redirect('/')
  }

  const [casinoResult, liveResult] = await Promise.all([
    supabase
      .from('eventos_casino')
      .select('id, fecha, gallera')
      .order('fecha', { ascending: true }),

    supabase
      .from('eventos_live')
      .select('id, fecha, gallera')
      .order('fecha', { ascending: true }),
  ])

  return (
    <main className="min-h-screen bg-[#080808] text-white px-4 py-8 md:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold tracking-[0.3em] text-red-600">
              ADMINISTRATION
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-wide">
              DASHBOARD
            </h1>
          </div>
        </header>

        {(casinoResult.error || liveResult.error) ? (
          <div className="rounded-xl border border-red-900 bg-red-950/30 p-6">
            <h2 className="font-bold text-red-500">
              ERROR LOADING EVENTS
            </h2>
            <p className="mt-2 text-sm text-gray-300">
              Check the RLS policies and the permissions of the eventos_casino and eventos_live tables in Supabase.
            </p>
          </div>
        ) : (
          <Calendar
            casinoEvents={casinoResult.data ?? []}
            liveEvents={liveResult.data ?? []}
          />
        )}
      </div>
    </main>
  )
}

export default function Dashboard() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#080808] text-white">
          <p className="font-bold tracking-widest">
            LOADING DASHBOARD...
          </p>
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  )
}
