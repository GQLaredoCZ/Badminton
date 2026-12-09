import { useCallback, useEffect, useState } from 'react'

import {
  CalendarDays,
  Clock3,
  Users,
  Check,
  Save,
  LogOut,
  ShieldCheck,
  Info,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  UserRoundX,
  LockKeyhole,
  Wallet,
  History
} from 'lucide-react'

import { supabase } from './supabaseClient'

import {
  loadSessionVotes,
  saveFamilyVoting
} from './votingService'

import CreateSession from './CreateSession'
import ConfirmSession from './ConfirmSession'
import CloseSession from './CloseSession'
import MonthlySettlement from './MonthlySettlement'
import Payments from './Payments'
import Calendar from './Calendar'
import Navigation from './Navigation'

const TIMES = ['18:00', '18:30', '19:00']

const PLAYER_ORDER = ['Kuba', 'Magda', 'Darja', 'Jarda', 'Luboš', 'Lenka', 'Patrik', 'Broňa']
const FAMILY_ORDER = ['Greplovi', 'Kašpárkovi', 'Kopečtí', 'Coufalovi']


// ==========================================
// POMOCNE FUNKCE
// ==========================================

function getLocalToday() {
  const now = new Date()

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
}

function formatSessionDate(value) {
  if (!value) return ''

  return new Date(`${value}T12:00:00`)
    .toLocaleDateString('cs-CZ', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
}

function formatTime(value) {
  return value ? value.slice(0, 5) : ''
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString('cs-CZ', {
    style: 'currency',
    currency: 'CZK'
  })
}

// ==========================================
// HLAVNI APLIKACE
// ==========================================

function App({ profile }) {

  // ========================================
  // UZIVATEL
  // ========================================

  const familyId = profile?.family_id

  const familyName =
    profile?.families?.name || 'Neznámá rodina'

  const displayName =
    profile?.display_name || 'Hráči'

  const isAdmin = profile?.role === 'admin'

  // ========================================
  // HRACI
  // ========================================

  const [players, setPlayers] = useState([])
  const [playersLoading, setPlayersLoading] = useState(true)
  const [playersError, setPlayersError] = useState('')

  // ========================================
  // TERMIN
  // ========================================

  const [nextSession, setNextSession] = useState(null)
  const [sessionLoading, setSessionLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  // ========================================
  // HLASOVANI
  // ========================================

  const [votes, setVotes] = useState({})
  const [votesLoading, setVotesLoading] = useState(false)
  const [votesError, setVotesError] = useState('')

  const [selectedPlayers, setSelectedPlayers] = useState([])
  const [selectedTimes, setSelectedTimes] = useState([])

  const [saving, setSaving] = useState(false)
  const [unregistering, setUnregistering] = useState(false)

  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState('')

  // ========================================
  // SKUTECNA UCAST
  // ========================================

  const [attendance, setAttendance] = useState([])
  const [attendanceLoading, setAttendanceLoading] = useState(false)
  const [attendanceError, setAttendanceError] = useState('')

  // ========================================
  // MESICNI UZAVERKA
  // ========================================

  const [monthlyClosureId, setMonthlyClosureId] = useState(null)
  const [activeTab, setActiveTab] = useState('home')

  // ========================================
  // STAV TERMINU
  // ========================================

  const isVotingOpen = nextSession?.status === 'open'
  const isConfirmed = nextSession?.status === 'confirmed'
  const isClosed = nextSession?.status === 'closed'

  const isBusy = saving || unregistering || votesLoading

  const ownPlayers = players.filter(
    player => player.family_id === familyId
  )

  // ========================================
  // NACITANI HRACU
  // ========================================

  useEffect(() => {
    let active = true

    async function loadPlayers() {
      setPlayersLoading(true)
      setPlayersError('')

      const { data, error } = await supabase
        .from('players')
        .select(`
          id,
          name,
          family_id,
          is_active,
          families(name)
        `)
        .eq('is_active', true)
        .order('name')

      if (!active) return

      if (error) {
        console.error('Chyba hráčů:', error.message)
        setPlayersError('Nepodařilo se načíst hráče.')
      } else {
        setPlayers(data || [])
      }

      setPlayersLoading(false)
    }

    loadPlayers()

    return () => {
      active = false
    }
  }, [])

  // ========================================
  // NACITANI TERMINU
  // ========================================

  const loadNextSession = useCallback(async () => {
    setSessionLoading(true)
    setSessionError('')

    try {
      const columns = `
        id,
        session_date,
        status,
        confirmed_start,
        actual_start,
        actual_end,
        hourly_rate,
        total_cost,
        closed_at
      `

      const today = getLocalToday()

      const { data, error } = await supabase
        .from('sessions')
        .select(columns)
        .in('status', ['open', 'confirmed', 'closed'])
        .gte('session_date', today)
        .order('session_date', { ascending: true })
        .limit(1)
        .maybeSingle()

      if (error) throw error

      if (data) {
        setNextSession(data)
      } else {
        const { data: lastClosed, error: historyError } =
          await supabase
            .from('sessions')
            .select(columns)
            .eq('status', 'closed')
            .lt('session_date', today)
            .order('session_date', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (historyError) throw historyError

        setNextSession(lastClosed)
      }

    } catch (error) {
      console.error('Chyba termínu:', error)
      setSessionError('Nepodařilo se načíst termín.')
    } finally {
      setSessionLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNextSession()
  }, [loadNextSession])

  // ========================================
  // NACITANI HLASOVANI
  // ========================================

  const refreshVotes = useCallback(async () => {
    if (!nextSession?.id) {
      setVotes({})
      setVotesError('')
      return null
    }

    setVotesLoading(true)
    setVotesError('')

    try {
      const result = await loadSessionVotes(nextSession.id)

      setVotes(result)
      return result

    } catch (error) {
      console.error('Chyba hlasování:', error)
      setVotesError('Nepodařilo se načíst hlasování.')
      return null

    } finally {
      setVotesLoading(false)
    }
  }, [nextSession?.id])

  // ========================================
  // OBNOVENI VLASTNIHO HLASOVANI
  // ========================================

  useEffect(() => {
    let active = true

    async function initializeVoting() {
      if (!nextSession?.id || playersLoading) {
        setVotes({})
        setSelectedPlayers([])
        setSelectedTimes([])
        return
      }

      setVotesLoading(true)
      setVotesError('')

      try {
        const result = await loadSessionVotes(nextSession.id)

        if (!active) return

        setVotes(result)

        const registered = players
          .filter(player => player.family_id === familyId)
          .filter(player =>
            Object.prototype.hasOwnProperty.call(
              result,
              player.id
            )
          )

        setSelectedPlayers(
          registered.map(player => player.id)
        )

        const times = new Set()

        registered.forEach(player => {
          result[player.id]?.forEach(time => times.add(time))
        })

        setSelectedTimes(
          TIMES.filter(time => times.has(time))
        )

      } catch (error) {
        if (!active) return

        console.error(error)
        setVotesError('Nepodařilo se načíst hlasování.')

      } finally {
        if (active) setVotesLoading(false)
      }
    }

    initializeVoting()

    return () => {
      active = false
    }
  }, [
    nextSession?.id,
    players,
    playersLoading,
    familyId
  ])

  // ========================================
  // SKUTECNA UCAST
  // ========================================

  const loadAttendance = useCallback(async () => {
    if (!nextSession?.id || nextSession.status !== 'closed') {
      setAttendance([])
      setAttendanceError('')
      return
    }

    setAttendanceLoading(true)
    setAttendanceError('')

    const { data, error } = await supabase
      .from('session_attendance')
      .select(`
        id,
        player_id,
        family_id,
        cost_share
      `)
      .eq('session_id', nextSession.id)

    if (error) {
      console.error('Chyba účasti:', error.message)

      setAttendanceError(
        'Nepodařilo se načíst skutečnou účast.'
      )

      setAttendance([])
    } else {
      setAttendance(data || [])
    }

    setAttendanceLoading(false)
  }, [nextSession?.id, nextSession?.status])

  useEffect(() => {
    loadAttendance()
  }, [loadAttendance])

  // ========================================
  // PO VYHLASENI TERMINU
  // ========================================

  async function handleSessionCreated() {
    setSaveError('')
    setSaveSuccess('')

    await loadNextSession()
  }

  // ========================================
  // PO POTVRZENI CASU
  // ========================================

  function handleSessionConfirmed(confirmedSession) {
    setNextSession(confirmedSession)

    setSaveError('')
    setSaveSuccess(
      `Badminton potvrzen na ${formatTime(
        confirmedSession.confirmed_start
      )}.`
    )
  }

  // ========================================
  // PO UZAVRENI TERMINU
  // ========================================

  async function handleSessionClosed() {
    setSaveError('')
    setSaveSuccess('')

    await loadNextSession()
  }

  // ========================================
  // PO MESICNI UZAVERCE
  // ========================================

  function handleMonthClosed(closureId) {
    setMonthlyClosureId(closureId)

    console.log(
      'Měsíční uzávěrka vytvořena.'
    )
  }

  // ========================================
  // VYBER CASU
  // ========================================

  function toggleTime(time) {
    if (!isVotingOpen || isBusy) return

    setSelectedTimes(previous =>
      previous.includes(time)
        ? previous.filter(item => item !== time)
        : [...previous, time]
    )

    setSaveError('')
    setSaveSuccess('')
  }

  // ========================================
  // VYBER HRACU
  // ========================================

  function togglePlayer(id) {
    if (!isVotingOpen || isBusy) return

    setSelectedPlayers(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : [...previous, id]
    )

    setSaveError('')
    setSaveSuccess('')
  }

  // ========================================
  // ULOZENI HLASOVANI
  // ========================================

  async function handleSaveVoting() {
    if (!isVotingOpen || isBusy) return

    setSaveError('')
    setSaveSuccess('')

    if (!selectedPlayers.length || !selectedTimes.length) {
      setSaveError('Vyber hráče a alespoň jeden čas.')
      return
    }

    setSaving(true)

    try {
      await saveFamilyVoting(
        nextSession.id,
        selectedPlayers,
        selectedTimes
      )

      const result = await refreshVotes()

      setSaveSuccess(
        result !== null
          ? 'Hlasování bylo úspěšně uloženo.'
          : 'Hlasování bylo uloženo, ale přehled se nepodařilo obnovit.'
      )

    } catch (error) {
      console.error(error)
      setSaveError(error.message || 'Uložení se nezdařilo.')

    } finally {
      setSaving(false)
    }
  }

  // ========================================
  // ODHLASENI RODINY
  // ========================================

  async function handleUnregisterFamily() {
    if (!isVotingOpen || isBusy) return

    const confirmed = window.confirm(
      `Opravdu chceš odhlásit všechny hráče rodiny ${familyName}?`
    )

    if (!confirmed) return

    setSaveError('')
    setSaveSuccess('')
    setUnregistering(true)

    try {
      await saveFamilyVoting(nextSession.id, [], [])

      setSelectedPlayers([])
      setSelectedTimes([])

      const result = await refreshVotes()

      setSaveSuccess(
        result !== null
          ? 'Všichni hráči vaší rodiny byli odhlášeni.'
          : 'Rodina byla odhlášena, ale přehled se nepodařilo obnovit.'
      )

    } catch (error) {
      console.error(error)
      setSaveError(error.message || 'Odhlášení se nezdařilo.')

    } finally {
      setUnregistering(false)
    }
  }

  // ========================================
  // POCET HRACU
  // ========================================

  function countPlayers(time) {
    return Object.values(votes).filter(
      times => times.includes(time)
    ).length
  }

  // ========================================
  // ODHLASENI
  // ========================================

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert('Odhlášení se nezdařilo.')
    }
  }

  // ========================================
  // NAKLADY RODIN
  // ========================================

  const familyCosts = attendance.reduce((result, item) => {
    result[item.family_id] =
      (result[item.family_id] || 0) +
      Number(item.cost_share)

    return result
  }, {})

  const familyNames = Object.fromEntries(
    players.map(player => [
      player.family_id,
      player.families?.name || 'Neznámá rodina'
    ])
  )

  const orderedPlayers = [...players].sort((a, b) => {
    const ai = PLAYER_ORDER.indexOf(a.name)
    const bi = PLAYER_ORDER.indexOf(b.name)
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.name.localeCompare(b.name, 'cs')
  })

  const orderedFamilyCosts = Object.entries(familyCosts).sort(([a], [b]) => {
    const ai = FAMILY_ORDER.indexOf(familyNames[a])
    const bi = FAMILY_ORDER.indexOf(familyNames[b])
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi)
  })

  // ========================================
  // NACITANI
  // ========================================

  if (playersLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7f6]">
        🏸 Načítám hráče...
      </div>
    )
  }

  if (playersError) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-600">
        {playersError}
      </div>
    )
  }

  // ========================================
  // HLAVNI OBRAZOVKA
  // ========================================

  return (
    <div className="min-h-screen bg-[#f5f7f6] pb-12">

      {/* HLAVICKA */}

      <header className="bg-[#153d36] text-white px-5 pt-8 pb-14 rounded-b-3xl">

        <div className="max-w-3xl mx-auto">

          <div className="flex justify-between items-start gap-4">

            <div>
              <p className="text-emerald-200 text-sm font-bold tracking-widest">
                🏸 BADMINTON
              </p>

              <h1 className="text-3xl font-bold mt-3">
                Ahoj, {displayName}!
              </h1>

              <p className="text-emerald-100 mt-2">
                Rodina: {familyName}
              </p>

              {isAdmin && (
                <div className="flex items-center gap-2 mt-3 text-emerald-200 text-sm">
                  <ShieldCheck size={17} />
                  Administrátor
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="bg-white/10 hover:bg-white/20 p-3 rounded-xl"
              aria-label="Odhlásit se"
            >
              <LogOut size={21} />
            </button>

          </div>

        </div>

      </header>

      <Navigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isAdmin={isAdmin}
      />

      <main className="max-w-3xl mx-auto px-4 mt-6 pb-24 md:pb-10">
        <div className={activeTab === 'home' ? 'space-y-5' : 'hidden'}>
        {/* TERMIN */}

        <section className="bg-white rounded-3xl shadow-md p-6">

          <div className="flex justify-between items-center gap-3">

            <span className="text-sm font-bold text-emerald-700">
              NEJBLIŽŠÍ BADMINTON
            </span>

            <span className={`text-xs px-3 py-2 rounded-full ${
              isClosed
                ? 'bg-gray-200 text-gray-700'
                : isConfirmed
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
            }`}>
              {sessionLoading
                ? 'Načítání'
                : isClosed
                  ? 'Uzavřeno'
                  : isConfirmed
                    ? 'Potvrzeno'
                    : isVotingOpen
                      ? 'Hlasování otevřeno'
                      : 'Nevyhlášeno'}
            </span>

          </div>

          {/* DATUM */}

          <div className="flex items-center gap-2 mt-5">

            <CalendarDays className="text-emerald-700 shrink-0" />

            <h2 className="text-2xl font-bold">
              {sessionLoading
                ? 'Načítám termín...'
                : sessionError
                  ? sessionError
                  : nextSession
                    ? formatSessionDate(nextSession.session_date)
                    : 'Žádný otevřený termín'}
            </h2>

          </div>

          {/* POTVRZENY CAS */}

          {(isConfirmed || isClosed) && (
            <div className="mt-6 bg-emerald-100 rounded-2xl p-5">

              <div className="flex items-center gap-3">
                <LockKeyhole
                  size={24}
                  className="text-emerald-800"
                />

                <div>
                  <p className="text-sm font-semibold text-emerald-800">
                    {isClosed
                      ? 'ODEHRANÝ BADMINTON'
                      : 'BADMINTON POTVRZEN'}
                  </p>

                  <p className="text-2xl font-bold text-emerald-950 mt-1">
                    Začátek v {formatTime(nextSession.confirmed_start)}
                  </p>
                </div>
              </div>

              <p className="text-sm text-emerald-800 mt-3">
                Hlasování je uzamčeno.
              </p>

            </div>
          )}

          {/* UZAVRENY TERMIN */}

          {isClosed && (
            <div className="mt-5 bg-white border border-gray-200 rounded-2xl p-5">

              <h3 className="font-bold flex items-center gap-2">
                <Wallet size={20} className="text-emerald-700" />
                Vyúčtování termínu
              </h3>

              <div className="grid grid-cols-2 gap-4 mt-5">

                <div>
                  <p className="text-xs text-gray-500">
                    Skutečný začátek
                  </p>

                  <p className="font-bold">
                    {formatTime(nextSession.actual_start)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Skutečný konec
                  </p>

                  <p className="font-bold">
                    {formatTime(nextSession.actual_end)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Hodinová sazba
                  </p>

                  <p className="font-bold">
                    {formatMoney(nextSession.hourly_rate)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Celkový pronájem
                  </p>

                  <p className="font-bold text-emerald-800">
                    {formatMoney(nextSession.total_cost)}
                  </p>
                </div>

              </div>

            </div>
          )}

          {/* INFORMACE */}

          {isVotingOpen && (
            <div className="mt-5 bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex gap-2">

              <Info
                size={20}
                className="text-emerald-700 shrink-0"
              />

              <p className="text-sm text-emerald-900">
                Hlasování je otevřené.
                Výsledky jsou společné pro všechny rodiny.
              </p>

            </div>
          )}

          {/* VYBER CASU */}

          <div className="mt-8">

            <h3 className="font-bold flex items-center gap-2">
              <Clock3 size={20} className="text-emerald-700" />
              Kdy vám vyhovuje hrát?
            </h3>

            <p className="text-sm text-gray-500 mt-2">
              {isVotingOpen
                ? 'Můžeš označit více časů.'
                : 'Hlasování není otevřené.'}
            </p>

            <div className="grid grid-cols-3 gap-3 mt-4">

              {TIMES.map(time => (
                <button
                  key={time}
                  onClick={() => toggleTime(time)}
                  disabled={!isVotingOpen || isBusy}
                  aria-pressed={selectedTimes.includes(time)}
                  className={`py-4 rounded-2xl border-2 font-bold disabled:opacity-60 ${
                    selectedTimes.includes(time)
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  {selectedTimes.includes(time) && '✓ '}
                  {time}
                </button>
              ))}

            </div>

          </div>

          {/* VYBER HRACU */}

          <div className="mt-8">

            <h3 className="font-bold flex items-center gap-2">
              <Users size={20} className="text-emerald-700" />
              Kdo z vaší rodiny přijde?
            </h3>

            <p className="text-sm text-gray-500 mt-2">
              Rodina: {familyName}
            </p>

            <div className="grid grid-cols-2 gap-3 mt-4">

              {ownPlayers.map(player => {
                const selected = selectedPlayers.includes(player.id)

                return (
                  <button
                    key={player.id}
                    onClick={() => togglePlayer(player.id)}
                    disabled={!isVotingOpen || isBusy}
                    aria-pressed={selected}
                    className={`flex items-center justify-between rounded-2xl border-2 p-4 disabled:opacity-60 ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50'
                        : 'border-gray-200'
                    }`}
                  >
                    <span className="font-semibold">
                      👤 {player.name}
                    </span>

                    {selected && (
                      <Check size={20} className="text-emerald-700" />
                    )}
                  </button>
                )
              })}

            </div>

          </div>

          {/* ULOZENI */}

          {isVotingOpen && (
            <>
              <button
                onClick={handleSaveVoting}
                disabled={
                  isBusy ||
                  !selectedPlayers.length ||
                  !selectedTimes.length
                }
                className="mt-8 w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl disabled:opacity-40"
              >
                <Save size={20} className="inline mr-2" />
                {saving ? 'Ukládám...' : 'Uložit hlasování'}
              </button>

              <button
                onClick={handleUnregisterFamily}
                disabled={isBusy}
                className="mt-3 w-full border-2 border-red-200 bg-red-50 text-red-700 font-semibold py-3 rounded-2xl disabled:opacity-40"
              >
                <UserRoundX size={20} className="inline mr-2" />
                {unregistering
                  ? 'Odhlašuji...'
                  : 'Odhlásit všechny hráče'}
              </button>
            </>
          )}

          {saveError && (
            <div className="mt-4 bg-red-50 text-red-700 rounded-xl p-3 flex gap-2">
              <AlertCircle size={20} />
              <p className="text-sm">{saveError}</p>
            </div>
          )}

          {saveSuccess && (
            <div className="mt-4 bg-emerald-50 text-emerald-800 rounded-xl p-3 flex gap-2">
              <CheckCircle2 size={20} />
              <p className="text-sm">{saveSuccess}</p>
            </div>
          )}

        </section>

        {/* PREHLED HLASOVANI */}

        <section className="bg-white rounded-3xl shadow-md p-6">

          <div className="flex justify-between items-center gap-3">

            <h2 className="text-xl font-bold">
              👥 Přehled hlasování
            </h2>

            <button
              onClick={refreshVotes}
              disabled={!nextSession || votesLoading}
              className="flex items-center gap-2 bg-emerald-50 text-emerald-800 rounded-xl px-3 py-3 text-sm font-semibold disabled:opacity-40"
            >
              <RefreshCw
                size={18}
                className={votesLoading ? 'animate-spin' : ''}
              />
              Obnovit
            </button>

          </div>

          {votesError && (
            <p className="text-red-600 text-sm mt-4">
              {votesError}
            </p>
          )}

          <div className="grid grid-cols-3 gap-3 mt-5">

            {TIMES.map(time => (
              <div
                key={time}
                className="bg-emerald-50 rounded-2xl p-4 text-center"
              >
                <p className="text-sm">{time}</p>

                <p className="text-3xl font-bold text-emerald-800 mt-2">
                  {countPlayers(time)}
                </p>

                <p className="text-xs text-gray-500">
                  hráčů
                </p>
              </div>
            ))}

          </div>

          <div className="overflow-x-auto mt-6">

            <table className="w-full text-sm">

              <thead>
                <tr className="border-b text-gray-500">
                  <th className="text-left py-3">Hráč</th>

                  {TIMES.map(time => (
                    <th key={time} className="text-center px-2">
                      {time}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {orderedPlayers.map(player => (
                  <tr
                    key={player.id}
                    className="border-b border-gray-100"
                  >
                    <td className="py-3">
                      <p className="font-semibold">{player.name}</p>

                      <p className="text-xs text-gray-400">
                        {player.families?.name}
                      </p>
                    </td>

                    {TIMES.map(time => (
                      <td key={time} className="text-center">
                        {votes[player.id]?.includes(time)
                          ? '✅'
                          : '·'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>

            </table>

          </div>

        </section>

        {/* SKUTECNA UCAST A NAKLADY */}

        {isClosed && (
          <section className="bg-white rounded-3xl shadow-md p-6">

            <h2 className="text-xl font-bold flex items-center gap-2">
              <History size={22} className="text-emerald-700" />
              Náklady podle rodin
            </h2>

            {attendanceLoading && (
              <p className="text-gray-500 mt-4">
                Načítám skutečnou účast...
              </p>
            )}

            {attendanceError && (
              <p className="text-red-600 mt-4">
                {attendanceError}
              </p>
            )}

            {!attendanceLoading && !attendanceError && (
              <>
                {orderedFamilyCosts.map(
                  ([id, amount]) => (
                    <div
                      key={id}
                      className="flex justify-between py-2 border-b border-gray-100"
                    >
                      <span>{familyNames[id]}</span>

                      <span className="font-bold">
                        {formatMoney(amount)}
                      </span>
                    </div>
                  )
                )}

                <div className="flex justify-between mt-5 pt-4 border-t-2 font-bold text-lg">
                  <span>Celkem</span>

                  <span className="text-emerald-800">
                    {formatMoney(nextSession.total_cost)}
                  </span>
                </div>
              </>
            )}

          </section>
        )}

        </div>

        {activeTab === 'calendar' && <Calendar />}

        {activeTab === 'payments' && <Payments profile={profile} />}

        {isAdmin && activeTab === 'admin' && (
          <div className="space-y-5">
        {/* MESICNI VYUCTOVANI */}

        {isAdmin && (
          <MonthlySettlement
            profile={profile}
            onClosed={handleMonthClosed}
          />
        )}

        {/* VYHLASENI TERMINU */}

        {isAdmin && (
          <CreateSession
            profile={profile}
            onCreated={handleSessionCreated}
          />
        )}

        {/* POTVRZENI CASU */}

        {isAdmin && isVotingOpen && (
          <ConfirmSession
            profile={profile}
            session={nextSession}
            votes={votes}
            onConfirmed={handleSessionConfirmed}
          />
        )}

        {/* UZAVRENI BADMINTONU */}

        {isAdmin && isConfirmed && (
          <CloseSession
            profile={profile}
            session={nextSession}
            players={players}
            votes={votes}
            onClosed={handleSessionClosed}
          />
        )}

        {/* INFORMACE O MESICNI UZAVERCE */}

        {monthlyClosureId && isAdmin && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-800 text-sm">
            <CheckCircle2 size={19} className="inline mr-2" />
            Měsíční uzávěrka byla vytvořena.
            Vyúčtování rodin připravíme v dalším kroku.
          </div>
        )}

          </div>
        )}
      </main>
    </div>
  )
}

export default App
