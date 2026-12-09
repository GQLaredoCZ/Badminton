import { useCallback, useEffect, useState } from 'react'

import {
  CalendarDays,
  Clock3,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Wallet,
  History,
  Users
} from 'lucide-react'

import { supabase } from './supabaseClient'

// ==========================================
// POMOCNE FUNKCE
// ==========================================

function formatDate(value) {
  if (!value) return ''

  return new Date(
    `${value}T12:00:00`
  ).toLocaleDateString('cs-CZ', {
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

function getSessionStatus(status) {
  switch (status) {
    case 'open':
      return {
        label: 'Hlasování otevřeno',
        className: 'bg-amber-100 text-amber-800'
      }

    case 'confirmed':
      return {
        label: 'Potvrzeno',
        className: 'bg-emerald-100 text-emerald-800'
      }

    case 'closed':
      return {
        label: 'Odehráno',
        className: 'bg-gray-100 text-gray-700'
      }

    default:
      return {
        label: status || 'Neznámý stav',
        className: 'bg-gray-100 text-gray-700'
      }
  }
}

// ==========================================
// HLAVNI KOMPONENTA
// ==========================================

export default function Calendar() {

  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [expandedId, setExpandedId] = useState(null)

  const [filter, setFilter] = useState('all')

  // ========================================
  // NACITANI TERMINU
  // ========================================

  const loadSessions = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const { data, error: fetchError } = await supabase
        .from('sessions')
        .select(`
          id,
          session_date,
          status,
          confirmed_start,
          actual_start,
          actual_end,
          hourly_rate,
          total_cost
        `)
        .order('session_date', { ascending: false })

      if (fetchError) {
        throw fetchError
      }

      setSessions(data || [])

    } catch (err) {
      console.error('Chyba načítání kalendáře:', err)

      setError(
        'Nepodařilo se načíst badmintonové termíny.'
      )

    } finally {
      setLoading(false)
    }
  }, [])

  // ========================================
  // AUTOMATICKE NACITANI
  // ========================================

  useEffect(() => {
    loadSessions()
  }, [loadSessions])

  // ========================================
  // FILTROVANI
  // ========================================

  const filteredSessions = sessions.filter(session => {
    if (filter === 'all') return true

    if (filter === 'upcoming') {
      return (
        session.status === 'open' ||
        session.status === 'confirmed'
      )
    }

    if (filter === 'history') {
      return session.status === 'closed'
    }

    return true
  })

  // ========================================
  // ROZBALENI DETAILU
  // ========================================

  function toggleDetails(id) {
    setExpandedId(previous =>
      previous === id ? null : id
    )
  }

  // ========================================
  // STATISTIKY
  // ========================================

  const totalSessions = sessions.length

  const openSessions = sessions.filter(
    session => session.status === 'open'
  ).length

  const confirmedSessions = sessions.filter(
    session => session.status === 'confirmed'
  ).length

  const closedSessions = sessions.filter(
    session => session.status === 'closed'
  ).length

  // ========================================
  // ZOBRAZENI
  // ========================================

  return (
    <section className="bg-white rounded-3xl shadow-md p-6">

      {/* HLAVICKA */}

      <div className="flex items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="bg-emerald-100 p-3 rounded-2xl">
            <CalendarDays
              size={24}
              className="text-emerald-800"
            />
          </div>

          <div>
            <p className="text-xs font-bold tracking-wider text-emerald-700">
              BADMINTON
            </p>

            <h2 className="text-xl font-bold">
              Kalendář termínů
            </h2>
          </div>

        </div>

        <button
          type="button"
          onClick={loadSessions}
          disabled={loading}
          aria-label="Obnovit kalendář"
          title="Obnovit kalendář"
          className="bg-emerald-50 text-emerald-800 p-3 rounded-xl disabled:opacity-40"
        >
          <RefreshCw
            size={20}
            className={loading ? 'animate-spin' : ''}
          />
        </button>

      </div>

      <p className="text-sm text-gray-500 mt-5">
        Přehled vyhlášených, potvrzených a odehraných
        badmintonových sobot.
      </p>

      {/* STATISTIKY */}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">

        <div className="bg-[#f5f7f6] rounded-2xl p-4 text-center">
          <p className="text-xs text-gray-500">
            Celkem
          </p>

          <p className="text-2xl font-bold mt-1">
            {totalSessions}
          </p>
        </div>

        <div className="bg-amber-50 rounded-2xl p-4 text-center">
          <p className="text-xs text-amber-800">
            Otevřeno
          </p>

          <p className="text-2xl font-bold text-amber-800 mt-1">
            {openSessions}
          </p>
        </div>

        <div className="bg-emerald-50 rounded-2xl p-4 text-center">
          <p className="text-xs text-emerald-800">
            Potvrzeno
          </p>

          <p className="text-2xl font-bold text-emerald-800 mt-1">
            {confirmedSessions}
          </p>
        </div>

        <div className="bg-gray-100 rounded-2xl p-4 text-center">
          <p className="text-xs text-gray-600">
            Odehráno
          </p>

          <p className="text-2xl font-bold text-gray-700 mt-1">
            {closedSessions}
          </p>
        </div>

      </div>

      {/* FILTRY */}

      <div className="grid grid-cols-3 gap-2 mt-6">

        {[
          { id: 'all', label: 'Všechny' },
          { id: 'upcoming', label: 'Aktivní' },
          { id: 'history', label: 'Historie' }
        ].map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            aria-pressed={filter === item.id}
            className={`rounded-xl py-3 px-2 text-sm font-semibold transition ${
              filter === item.id
                ? 'bg-[#153d36] text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            {item.label}
          </button>
        ))}

      </div>

      {/* CHYBA */}

      {error && (
        <div className="mt-5 bg-red-50 text-red-700 rounded-xl p-4 flex gap-2">
          <AlertCircle
            size={20}
            className="shrink-0"
          />

          <p className="text-sm">
            {error}
          </p>
        </div>
      )}

      {/* NACITANI */}

      {loading && (
        <p className="text-gray-500 mt-6">
          Načítám badmintonové termíny...
        </p>
      )}

      {/* PRAZDNY SEZNAM */}

      {!loading && !error && filteredSessions.length === 0 && (
        <div className="bg-[#f5f7f6] rounded-2xl p-6 mt-6 text-center">

          <CalendarDays
            size={32}
            className="mx-auto text-gray-400"
          />

          <p className="font-semibold mt-3">
            Žádné termíny k zobrazení.
          </p>

        </div>
      )}

      {/* SEZNAM TERMINU */}

      {!loading && !error && filteredSessions.map(session => {

        const status = getSessionStatus(session.status)

        const expanded = expandedId === session.id

        return (
          <div
            key={session.id}
            className="mt-4 border border-gray-200 rounded-2xl overflow-hidden"
          >

            {/* ZAKLADNI INFORMACE */}

            <button
              type="button"
              onClick={() => toggleDetails(session.id)}
              aria-expanded={expanded}
              className="w-full text-left p-5 hover:bg-gray-50 transition"
            >

              <div className="flex flex-wrap justify-between items-start gap-3">

                <div>
                  <p className="font-bold text-lg text-[#153d36]">
                    {formatDate(session.session_date)}
                  </p>

                  <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">

                    <Clock3 size={16} />

                    {session.confirmed_start
                      ? `Začátek ${formatTime(session.confirmed_start)}`
                      : 'Čas zatím nepotvrzen'}

                  </div>
                </div>

                <span
                  className={`text-xs font-bold px-3 py-2 rounded-full ${status.className}`}
                >
                  {status.label}
                </span>

              </div>

              <div className="flex items-center justify-between mt-4">

                <span className="text-sm text-emerald-700 font-semibold">
                  {expanded
                    ? 'Skrýt detail'
                    : 'Zobrazit detail'}
                </span>

                {expanded
                  ? <ChevronUp size={20} />
                  : <ChevronDown size={20} />}

              </div>

            </button>

            {/* DETAIL TERMINU */}

            {expanded && (
              <div className="border-t border-gray-200 bg-[#f5f7f6] p-5">

                {/* OTEVRENY TERMIN */}

                {session.status === 'open' && (
                  <div className="flex items-start gap-3">

                    <Users
                      size={20}
                      className="text-amber-700 shrink-0"
                    />

                    <div>
                      <p className="font-semibold">
                        Hlasování probíhá
                      </p>

                      <p className="text-sm text-gray-500 mt-1">
                        Rodiny mohou vybírat hráče
                        a preferované časy.
                      </p>
                    </div>

                  </div>
                )}

                {/* POTVRZENY TERMIN */}

                {session.status === 'confirmed' && (
                  <div className="flex items-start gap-3">

                    <CheckCircle2
                      size={20}
                      className="text-emerald-700 shrink-0"
                    />

                    <div>
                      <p className="font-semibold">
                        Termín je potvrzený
                      </p>

                      <p className="text-sm text-gray-500 mt-1">
                        Začátek hraní:{' '}
                        {formatTime(session.confirmed_start)}
                      </p>

                      <p className="text-sm text-gray-500 mt-1">
                        Hlasování je uzamčené.
                      </p>
                    </div>

                  </div>
                )}

                {/* UZAVRENY TERMIN */}

                {session.status === 'closed' && (
                  <div>

                    <div className="flex items-center gap-2 mb-4">

                      <History
                        size={20}
                        className="text-gray-600"
                      />

                      <p className="font-semibold">
                        Odehraný badminton
                      </p>

                    </div>

                    <div className="grid grid-cols-2 gap-4">

                      <div>
                        <p className="text-xs text-gray-500">
                          Skutečný začátek
                        </p>

                        <p className="font-bold mt-1">
                          {formatTime(session.actual_start) || '—'}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-gray-500">
                          Skutečný konec
                        </p>

                        <p className="font-bold mt-1">
                          {formatTime(session.actual_end) || '—'}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-gray-500">
                          Hodinová sazba
                        </p>

                        <p className="font-bold mt-1">
                          {formatMoney(session.hourly_rate)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-gray-500">
                          Celkový pronájem
                        </p>

                        <p className="font-bold text-emerald-800 mt-1">
                          {formatMoney(session.total_cost)}
                        </p>
                      </div>

                    </div>

                    <div className="flex items-start gap-2 mt-5 bg-white rounded-xl p-3">

                      <Wallet
                        size={18}
                        className="text-emerald-700 shrink-0"
                      />

                      <p className="text-xs text-gray-500">
                        Podrobné náklady jednotlivých hráčů
                        jsou dostupné v přehledu skutečné účasti.
                      </p>

                    </div>

                  </div>
                )}

              </div>
            )}

          </div>
        )
      })}

      <p className="text-xs text-gray-400 mt-6">
        Kalendář načítá údaje ze Supabase.
        Termíny zde nelze upravovat.
      </p>

    </section>
  )
}