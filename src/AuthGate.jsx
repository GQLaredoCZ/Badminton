import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Login from './Login'
import App from './App'

export default function AuthGate() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [loading, setLoading] = useState(true)

async function loadProfile(userId) {
  setProfileError('')

  const { data, error } = await supabase
    .from('profiles')
    .select(`
      id,
      display_name,
      role,
      family_id,
      families (
        id,
        name
      )
    `)
    .eq('id', userId)
    .single()

  if (error) {
    console.error('Chyba načtení profilu:', error.message)
    setProfileError('Nepodařilo se načíst uživatelský profil.')
    return
  }

  setProfile(data)

  console.log('✅ Profil načten:', {
    jmeno: data.display_name,
    rodina: data.families?.name,
    role: data.role
  })
}

  useEffect(() => {
  let active = true

  async function initialize() {
    const { data, error } = await supabase.auth.getSession()

    if (!active) return

    if (error) {
      setProfileError('Nepodařilo se ověřit přihlášení.')
    }

    setSession(data.session)
    setLoading(false)
  }

  initialize()

  const { data: listener } =
    supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      setProfile(null)
      setProfileError('')
    })

  return () => {
    active = false
    listener.subscription.unsubscribe()
  }
}, [])

useEffect(() => {
  if (!session?.user?.id) {
    setProfile(null)
    return
  }

  loadProfile(session.user.id)
}, [session?.user?.id])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7f6]">
        <p className="text-emerald-800 font-semibold">
          🏸 Načítám Badminton...
        </p>
      </div>
    )
  }

  if (!session) {
  return <Login />
}

if (profileError) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <p className="text-red-600">{profileError}</p>
    </div>
  )
}

if (!profile) {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-emerald-800">
        🏸 Načítám profil...
      </p>
    </div>
  )
}

return <App profile={profile} />
}