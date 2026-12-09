import { supabase } from './supabaseClient'

// ==========================================
// NACITANI HLASOVANI PRO KONKRETNI TERMIN
// ==========================================

export async function loadSessionVotes(sessionId) {
  if (!sessionId) {
    return {}
  }

  // 1. Nacteni registraci hracu
  const { data: registrations, error: registrationsError } =
    await supabase
      .from('registrations')
      .select('id, player_id')
      .eq('session_id', sessionId)

  if (registrationsError) {
    throw new Error(
      'Nepodařilo se načíst registrace: ' +
      registrationsError.message
    )
  }

  if (!registrations?.length) {
    return {}
  }

  // 2. Nacteni hlasu k registracim
  const registrationIds = registrations.map(
    registration => registration.id
  )

  const { data: votingTimes, error: timesError } =
    await supabase
      .from('registration_times')
      .select('registration_id, preferred_time')
      .in('registration_id', registrationIds)

  if (timesError) {
    throw new Error(
      'Nepodařilo se načíst hlasování: ' +
      timesError.message
    )
  }

  // 3. Prevod na format pouzivany v App.jsx
  const registrationToPlayer = Object.fromEntries(
    registrations.map(registration => [
      registration.id,
      registration.player_id
    ])
  )

  const votes = {}

  // Registrace bez vybraneho casu
  registrations.forEach(registration => {
    votes[registration.player_id] = []
  })

  // Prirazeni vybranych casu
  votingTimes?.forEach(vote => {
    const playerId = registrationToPlayer[vote.registration_id]

    if (playerId) {
      votes[playerId].push(
        vote.preferred_time.slice(0, 5)
      )
    }
  })

  return votes
}
// ==========================================
// ULOZENI HLASOVANI DO SUPABASE
// ==========================================

export async function saveFamilyVoting(
  sessionId,
  playerIds,
  times
) {
  if (!sessionId) {
    throw new Error('Není vybraný žádný termín.')
  }

  const { error } = await supabase.rpc(
    'save_family_voting',
    {
      p_session_id: sessionId,
      p_player_ids: playerIds,
      p_times: times
    }
  )

  if (error) {
    throw new Error(
      'Nepodařilo se uložit hlasování: ' +
      error.message
    )
  }

  return true


}
