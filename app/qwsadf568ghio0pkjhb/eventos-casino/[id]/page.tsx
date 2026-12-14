
import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

import EventDetail from '../../components/event-detail'

async function CasinoEventContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await connection()

  const { id } = await params

  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()

  if (error || !data?.claims) {
    redirect('/')
  }

  return <EventDetail eventType="casino" eventId={id} />
}

export default function CasinoEventPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <main className="min-h-screen bg-[#080808] px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-5xl">
        <Suspense
          fallback={
            <div className="py-20 text-center font-bold tracking-widest">
              LOADING EVENT...
            </div>
          }
        >
          <CasinoEventContent params={params} />
        </Suspense>
      </div>
    </main>
  )
}
