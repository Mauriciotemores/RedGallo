
import { Suspense } from 'react'
import { connection } from 'next/server'
import ClientActivityContent from './client-activity-content'

async function ClientActivityRoute({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await connection()

  const { id } = await params
  const clientId = Number(id)

  return <ClientActivityContent clientId={clientId} />
}

export default function ClientActivityPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-black p-8 text-center text-white">
          <p className="font-bold tracking-widest">
            LOADING CLIENT ACTIVITY...
          </p>
        </main>
      }
    >
      <ClientActivityRoute params={params} />
    </Suspense>
  )
}
