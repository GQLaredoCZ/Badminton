import { useState } from 'react'
import { supabase } from './supabaseClient'

export default function ResetPassword({ onFinished }) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (loading) return
    setError('')
    if (password.length < 8) {
      setError('Heslo musí mít alespoň 8 znaků.')
      return
    }
    if (password !== confirmPassword) {
      setError('Zadaná hesla se neshodují.')
      return
    }
    setLoading(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      setSuccess(true)
      setPassword('')
      setConfirmPassword('')
    } catch (err) {
      console.error('Password update failed:', err)
      setError('Heslo se nepodařilo změnit. Odkaz mohl vypršet. Vyžádej si nový.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7f6] flex items-center justify-center p-4">
      <section className="bg-white rounded-3xl shadow-lg p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="text-5xl mb-3">🏸</div>
          <h1 className="text-2xl font-bold text-[#153d36]">Nové heslo</h1>
        </div>
        {success ? (
          <>
            <p role="status" className="text-emerald-800 mb-5">Heslo bylo úspěšně změněno.</p>
            <button type="button" onClick={onFinished} className="w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl">Přejít na přihlášení</button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <label htmlFor="newPassword" className="block text-sm font-semibold mb-2">Nové heslo</label>
            <input id="newPassword" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} className="w-full border border-gray-300 rounded-xl p-3 mb-5" />
            <label htmlFor="confirmPassword" className="block text-sm font-semibold mb-2">Potvrzení hesla</label>
            <input id="confirmPassword" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="w-full border border-gray-300 rounded-xl p-3 mb-5" />
            {error && <p role="alert" className="text-red-600 text-sm mb-4">{error}</p>}
            <button type="submit" disabled={loading} className="w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl disabled:opacity-50">{loading ? 'Ukládám...' : 'Uložit nové heslo'}</button>
          </form>
        )}
      </section>
    </main>
  )
}
