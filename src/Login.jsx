import { useState } from 'react'
import { supabase } from './supabaseClient'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogin(event) {
    event.preventDefault()
    setLoading(true)
    setError('')

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) {
      setError('Nesprávný e-mail nebo heslo.')
    }

    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#f5f7f6] flex items-center justify-center p-4">
      <form
        onSubmit={handleLogin}
        className="bg-white rounded-3xl shadow-lg p-8 w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">🏸</div>

          <h1 className="text-3xl font-bold text-[#153d36]">
            Badminton
          </h1>

          <p className="text-gray-500 mt-2">
            Přihlášení do aplikace
          </p>
        </div>

        <label className="block text-sm font-semibold mb-2">
          E-mail
        </label>

        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          autoComplete="email"
          className="w-full border border-gray-300 rounded-xl p-3 mb-5"
          placeholder="vas@email.cz"
        />

        <label className="block text-sm font-semibold mb-2">
          Heslo
        </label>

        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          className="w-full border border-gray-300 rounded-xl p-3 mb-5"
          placeholder="••••••••"
        />

        {error && (
          <p className="text-red-600 text-sm mb-4">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl disabled:opacity-50"
        >
          {loading ? 'Přihlašuji...' : 'Přihlásit se'}
        </button>
      </form>
    </div>
  )
}