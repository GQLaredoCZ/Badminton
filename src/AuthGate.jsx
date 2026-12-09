import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Login from './Login'
import App from './App'
import ResetPassword from './ResetPassword'

export default function AuthGate() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [loading, setLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)

  useEffect(() => {
    let active = true

    // Subscribe before loading the session so recovery events are not missed.
    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
      if (event === 'SIGNED_OUT') setRecoveryMode(false)
      setSession(newSession)
      setLoading(false)
    })

    async function initialize() {
      const { data, error } = await supabase.auth.getSession()
      if (!active) return
      if (error) setProfileError('Nepodařilo se ověřit přihlášení.')
      setSession(current => current ?? data.session)
      setLoading(false)
    }

    initialize()
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!session?.user?.id || recoveryMode) {
      setProfile(null)
      return () => { active = false }
    }

    const userId = session.user.id
    setProfile(null)
    setProfileError('')

    async function loadProfile() {
      const { data, error } = await supabase
        .from('profiles')
        .select(`id, display_name, role, family_id, families (id, name)`)
        .eq('id', userId)
        .single()
      if (!active) return
      if (error) {
        console.error('Chyba načtení profilu:', error.message)
        setProfileError('Nepodařilo se načíst uživatelský profil.')
      } else {
        setProfile(data)
      }
    }

    loadProfile()
    return () => { active = false }
  }, [session?.user?.id, recoveryMode])

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-[#f5f7f6]">🏸 Načítám Badminton...</div>
  }

  // Recovery must take precedence over the normal signed-in app.
  if (recoveryMode) {
    return <ResetPassword onFinished={async () => {
      await supabase.auth.signOut()
      setRecoveryMode(false)
    }} />
  }

  if (!session) return <Login />

  if (profileError) {
    return <div className="min-h-screen flex items-center justify-center p-6 text-red-600">{profileError}</div>
  }

  if (!profile) {
    return <div className="min-h-screen flex items-center justify-center">🏸 Načítám profil...</div>
  }

  return <App profile={profile} />
}
