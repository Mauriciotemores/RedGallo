
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Awdthue12iplo45jfhtg from './awdthue12iplo45jfhtg'

async function HomeContent() {
  await connection()

  const supabase = await createClient()

  const { data, error } = await supabase.auth.getClaims()

  if (!error && data?.claims) {
    redirect('/qwsadf568ghio0pkjhb')
  }

  return <Awdthue12iplo45jfhtg />
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#080808] text-white">
          LOADING...
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  )
}
