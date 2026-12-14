'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginForm() {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const supabase = createClient()

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError('Invalid email or password.')
      setLoading(false)
      return
    }

    router.replace('/qwsadf568ghio0pkjhb')
    router.refresh()
  }

  return (
    <main className="min-h-screen bg-[#080808] text-white
      flex items-center justify-center px-5">

      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <div className="text-red-600 text-4xl font-black mb-4">
            YOUR APP
          </div>

          <h1 className="text-3xl font-bold tracking-wide">
            WELCOME BACK
          </h1>

          <p className="text-gray-400 mt-3">
            Sign in to continue to your account
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">

          <div>
            <label className="block text-sm mb-2 font-medium">
              Email Address
            </label>

            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full bg-[#171717] border border-gray-700
                rounded-lg px-4 py-4 outline-none
                focus:border-red-600 transition"
            />
          </div>

          <div>
            <label className="block text-sm mb-2 font-medium">
              Password
            </label>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full bg-[#171717] border border-gray-700
                  rounded-lg px-4 py-4 pr-20 outline-none
                  focus:border-red-600 transition"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2
                  text-gray-400 text-xs hover:text-white"
              >
                {showPassword ? 'HIDE' : 'SHOW'}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-red-500 text-sm">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 hover:bg-red-700
              disabled:opacity-50 text-white font-bold
              py-4 rounded-lg transition"
          >
            {loading ? 'SIGNING IN...' : 'SIGN IN'}
          </button>

        </form>

        <div className="text-center mt-8">
          <p className="text-gray-600 text-xs">
            © 2026 REDGALLO PRODUCTIONS. ALL RIGHTS RESERVED.
          </p>
        </div>

      </div>
    </main>
  )
}