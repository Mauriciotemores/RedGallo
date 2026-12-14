
import { Suspense, type ReactNode } from 'react'
import TopMenu from './components/top-menu'

export default function AdminLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <div className="min-h-screen bg-black text-white">
      <Suspense
        fallback={
          <header className="w-full border-b border-zinc-800 bg-black px-4 py-5">
            <p className="font-bold tracking-widest text-white">
              ADMIN PANEL
            </p>
          </header>
        }
      >
        <TopMenu />
      </Suspense>

      <main className="mx-auto w-full max-w-7xl px-4 py-8">
        {children}
      </main>
    </div>
  )
}
