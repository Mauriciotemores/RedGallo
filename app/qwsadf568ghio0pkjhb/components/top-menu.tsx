
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const BASE = '/qwsadf568ghio0pkjhb'

const menuItems = [
  { label: 'Dashboard', href: BASE },
  { label: 'Trabas', href: `${BASE}/trabas` },
  { label: 'Gallos', href: `${BASE}/gallos` },
  { label: 'Clients', href: `${BASE}/clients` },
  { label: 'Events', href: `${BASE}/events` },
  { label: 'Fights', href: `${BASE}/fights` },
  { label: 'Algorithm', href: `${BASE}/algorithms` },
]

export default function TopMenu() {
  const pathname = usePathname()

  return (
    <header className="w-full border-b border-zinc-800 bg-black">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">

        <Link
          href={BASE}
          className="text-xl font-black tracking-widest text-white"
        >
          ADMIN PANEL
        </Link>

        <nav className="flex flex-wrap gap-2">
          {menuItems.map((item) => {
            const active =
              item.href === BASE
                ? pathname === BASE
                : pathname.startsWith(item.href)

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-red-600 text-white'
                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

      </div>
    </header>
  )
}
