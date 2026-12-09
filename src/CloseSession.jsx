import { useEffect, useState } from 'react'

import {
  Users,
  Clock3,
  Check,
  LockKeyhole,
  AlertCircle,
  CheckCircle2
} from 'lucide-react'

import { supabase } from './supabaseClient'

function formatTime(value) {
  return value ? value.slice(0, 5) : ''
}

function CloseSession({
  profile,
  session,
  players,
  votes,
  onClosed
}) {
  const [selectedPlayers, setSelectedPlayers] = useState([])
  const [actualStart, setActualStart] = useState('')
  const [actualEnd, setActualEnd] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const isAdmin = profile?.role === 'admin'
  const canClose = isAdmin && session?.status === 'confirmed'

  // ==========================================
  // PREDVYPLNENI UCASTI
  // ==========================================

  useEffect(() => {
    if (!canClose) return

    const registeredIds = Object.keys(votes || {})

    setSelectedPlayers(registeredIds)
    setActualStart(formatTime(session.confirmed_start))
    setActualEnd('')

    setError('')
    setSuccess('')

  }, [canClose, session?.id, session?.confirmed_start, votes])

  // ==========================================
  // VYBER HRACE
  // ==========================================

  function togglePlayer(playerId) {
    setSelectedPlayers(previous =>
      previous.includes(playerId)
        ? previous.filter(id => id !== playerId)
        : [...previous, playerId]
    )

    setError('')
    setSuccess('')
  }

  // ==========================================
  // VYPOCET DELKY
  // ==========================================

  function calculateDuration() {
    if (!actualStart || !actualEnd) return null

    const [startHours, startMinutes] =
      actualStart.split(':').map(Number)

    const [endHours, endMinutes] =
      actualEnd.split(':').map(Number)

    const startTotal = startHours * 60 + startMinutes
    const endTotal = endHours * 60 + endMinutes

    if (endTotal <= startTotal) return null

    return endTotal - startTotal
  }

  const durationMinutes = calculateDuration()

  // ==========================================
  // UZAVRENI TERMINU
  // ==========================================

  async function handleCloseSession(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!canClose) {
      setError('Tento termín nelze uzavřít.')
      return
    }

    if (selectedPlayers.length === 0) {
      setError('Vyber alespoň jednoho hráče.')
      return
    }

    if (!durationMinutes) {
      setError('Zadej platný začátek a konec hraní.')
      return
    }

    const confirmed = window.confirm(
      'Opravdu chceš uzavřít tento badminton?\n\n' +
      `Počet hráčů: ${selectedPlayers.length}\n` +
      `Začátek: ${actualStart}\n` +
      `Konec: ${actualEnd}\n` +
      `Délka: ${durationMinutes} minut\n\n` +
      'Po uzavření nebude možné údaje běžně měnit.'
    )

    if (!confirmed) return

    setLoading(true)

    try {
      const { error: closeError } = await supabase.rpc(
        'close_session',
        {
          p_session_id: session.id,
          p_actual_start: actualStart,
          p_actual_end: actualEnd,
          p_player_ids: selectedPlayers
        }
      )

      if (closeError) {
        console.error(
          'Chyba uzavření termínu:',
          closeError.message
        )

        setError(
          'Termín se nepodařilo uzavřít: ' +
          closeError.message
        )

        return
      }

      setSuccess('Badminton byl úspěšně uzavřen.')

      if (onClosed) {
        onClosed(session.id)
      }

    } catch (err) {
      console.error('Neočekávaná chyba:', err)

      setError(
        'Při uzavírání termínu nastala neočekávaná chyba.'
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // KOMPONENTA POUZE PRO ADMINISTRATORA
  // ==========================================

  if (!canClose) return null

  return (
    <section className="bg-white rounded-3xl shadow-md p-6">

      <div className="flex items-center gap-3 mb-5">

        <div className="bg-emerald-100 p-3 rounded-2xl">
          <LockKeyhole
            size={24}
            className="text-emerald-800"
          />
        </div>

        <div>
          <p className="text-xs font-bold tracking-wider text-emerald-700">
            ADMINISTRACE
          </p>

          <h2 className="text-xl font-bold">
            Uzavřít odehraný badminton
          </h2>
        </div>

      </div>

      <p className="text-sm text-gray-500 mb-6">
        Vyber hráče, kteří skutečně přišli,
        a zadej skutečný začátek a konec hraní.
      </p>

      <form onSubmit={handleCloseSession}>

        {/* SKUTECNA UCAST */}

        <div className="mb-7">

          <h3 className="font-bold flex items-center gap-2 mb-4">
            <Users size={20} className="text-emerald-700" />
            Skutečně přítomní hráči
          </h3>

          <div className="grid grid-cols-2 gap-3">

            {players.map(player => {

              const selected =
                selectedPlayers.includes(player.id)

              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => togglePlayer(player.id)}
                  disabled={loading}
                  aria-pressed={selected}
                  className={`flex items-center justify-between rounded-2xl border-2 p-4 transition ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50'
                      : 'border-gray-200'
                  }`}
                >
                  <div className="text-left">
                    <p className="font-semibold">
                      {player.name}
                    </p>

                    <p className="text-xs text-gray-400">
                      {player.families?.name}
                    </p>
                  </div>

                  {selected && (
                    <Check
                      size={20}
                      className="text-emerald-700"
                    />
                  )}
                </button>
              )
            })}

          </div>

          <p className="text-sm text-gray-500 mt-3">
            Vybráno: {selectedPlayers.length} hráčů
          </p>

        </div>

        {/* SKUTECNE CASY */}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

          <div>
            <label
              htmlFor="actualStart"
              className="font-semibold flex items-center gap-2 mb-2"
            >
              <Clock3 size={18} className="text-emerald-700" />
              Skutečný začátek
            </label>

            <input
            id="actualStart"
            type="text"
            value={actualStart}
            onChange={event => setActualStart(event.target.value)}
            placeholder="18:00"
            inputMode="numeric"
            pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
            disabled={loading}
            required
            className="w-full border border-gray-300 rounded-xl p-3"
            />
          </div>

          <div>
            <label
              htmlFor="actualEnd"
              className="font-semibold flex items-center gap-2 mb-2"
            >
              <Clock3 size={18} className="text-emerald-700" />
              Skutečný konec
            </label>

            <input
            id="actualEnd"
            type="text"
            value={actualEnd}
            onChange={event => setActualEnd(event.target.value)}
            placeholder="20:00"
            inputMode="numeric"
            pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
            disabled={loading}
            required
            className="w-full border border-gray-300 rounded-xl p-3"
            />
          </div>

        </div>

        {/* DELKA HRANI */}

        {durationMinutes !== null && (
          <div className="bg-emerald-50 rounded-2xl p-4 mt-5">
            <p className="text-sm text-emerald-700">
              Skutečná délka hraní
            </p>

            <p className="text-2xl font-bold text-emerald-900 mt-1">
              {Math.floor(durationMinutes / 60)} h{' '}
              {durationMinutes % 60} min
            </p>
          </div>
        )}

        {/* CHYBA */}

        {error && (
          <div className="flex gap-2 bg-red-50 text-red-700 rounded-xl p-3 mt-5">
            <AlertCircle size={18} className="shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* USPESNE UZAVRENI */}

        {success && (
          <div className="flex gap-2 bg-emerald-50 text-emerald-800 rounded-xl p-3 mt-5">
            <CheckCircle2 size={18} className="shrink-0" />
            <p className="text-sm">{success}</p>
          </div>
        )}

        {/* POTVRZENI */}

        <button
          type="submit"
          disabled={
            loading ||
            selectedPlayers.length === 0 ||
            !durationMinutes
          }
          className="mt-7 w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl disabled:opacity-40"
        >
          {loading
            ? 'Uzavírám badminton...'
            : 'Uzavřít badminton a vypočítat náklady'}
        </button>

      </form>

      <p className="text-xs text-gray-400 mt-4">
        Náklady se vypočítají v Supabase podle platné hodinové sazby.
        Po uzavření nelze účast ani cenu běžně měnit.
      </p>

    </section>
  )
}

export default CloseSession