import { Suspense } from 'react'
import { connection } from 'next/server'
import { notFound } from 'next/navigation'
import CasinoAlgorithmConfig from './casino-algorithm-config'

async function AlgorithmPageContent({
  params,
}: {
  params: Promise<{ casinoId: string }>
}) {
  await connection()

  const { casinoId } = await params
  const id = Number(casinoId)

  if (!Number.isSafeInteger(id) || id <= 0) {
    notFound()
  }

  return <CasinoAlgorithmConfig casinoId={id} />
}

export default function AlgorithmPage({
  params,
}: {
  params: Promise<{ casinoId: string }>
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-black p-8 text-center text-white">
          <p className="font-bold tracking-widest">
            LOADING ALGORITHM CONFIGURATION...
          </p>
        </main>
      }
    >
      <AlgorithmPageContent params={params} />
    </Suspense>
  )
}