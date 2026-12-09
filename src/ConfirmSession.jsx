import { useState } from 'react'
import {
  Clock3,
  CheckCircle2,
  AlertCircle,
  LockKeyhole
} from 'lucide-react'

import { supabase } from './supabaseClient'

const TIMES = ['18:00', '18:30', '19:00']

export default function ConfirmSession({
  profile,
  session,
  votes,
  onConfirmed
}) {
  const [selectedTime, setSelectedTime] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const isAdmin = profile?.role === 'admin'

  if (!isAdmin || !session || session.status !== 'open') {
    return null
  }

  function countPlayers(time) {
    return Object.values(votes || {}).filter(
      times => times.includes(time)
    ).length
  }

  async function handleConfirm(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!selectedTime || !TIMES.includes(selectedTime)) {
      setError('Vyber platný čas začátku.')
      return
    }

    const confirmed = window.confirm(
      `Opravdu chceš potvrdit badminton na ` +
      `${session.session_date} v ${selectedTime}?\n\n` +
      'Po potvrzení již rodiny nebudou moci měnit hlasování.'
    )

    if (!confirmed) return

    setLoading(true)

    try {
      const { data, error: updateError } = await supabase
        .from('sessions')
        .update({
          status: 'confirmed',
          confirmed_start: selectedTime
        })
        .eq('id', session.id)
        .eq('status', 'open')
        .select('id, session_date, status, confirmed_start')
        .single()

      if (updateError) {
        console.error(
          'Chyba potvrzení termínu:',
          updateError.message
        )

        setError(
          'Termín se nepodařilo potvrdit: ' +
          updateError.message
        )

        return
      }

      setSuccess(
        `Badminton byl potvrzen na ${selectedTime}.`
      )

      if (onConfirmed) {
        onConfirmed(data)
      }

    } catch (err) {
      console.error('Neočekávaná chyba:', err)

      setError(
        'Při potvrzování termínu nastala neočekávaná chyba.'
      )
    } finally {
      setLoading(false)
    }
  }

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
            Potvrdit čas badmintonu
          </h2>
        </div>
      </div>

      <p className="text-sm text-gray-500 mb-5">
        Vyber konečný začátek hraní.
        Po potvrzení se hlasování uzamkne.
      </p>

      <form onSubmit={handleConfirm}>

        <div className="grid grid-cols-3 gap-3">

          {TIMES.map(time => (
            <button
              key={time}
              type="button"
              onClick={() => setSelectedTime(time)}
              disabled={loading}
              aria-pressed={selectedTime === time}
              className={`rounded-2xl border-2 p-3 text-center transition ${
                selectedTime === time
                  ? 'border-emerald-700 bg-emerald-50'
                  : 'border-gray-200'
              }`}
            >
              <Clock3
                size={18}
                className="mx-auto text-emerald-700"
              />

              <p className="font-bold mt-2">
                {time}
              </p>

              <p className="text-xs text-gray-500 mt-1">
                {countPlayers(time)} hráčů
              </p>
            </button>
          ))}

        </div>

        {error && (
          <div className="flex gap-2 bg-red-50 text-red-700 rounded-xl p-3 mt-4">
            <AlertCircle size={18} className="shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {success && (
          <div className="flex gap-2 bg-emerald-50 text-emerald-800 rounded-xl p-3 mt-4">
            <CheckCircle2 size={18} className="shrink-0" />
            <p className="text-sm">{success}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !selectedTime}
          className="mt-5 w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl disabled:opacity-40 flex justify-center items-center gap-2"
        >
          <LockKeyhole size={19} />

          {loading
            ? 'Potvrzuji termín...'
            : 'Potvrdit čas a uzamknout hlasování'}
        </button>

      </form>

    </section>
  )
}