import { useState } from 'react'
import {
  CalendarPlus,
  CalendarDays,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'

import { supabase } from './supabaseClient'

function getLocalToday() {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function isSaturday(dateString) {
  if (!dateString) return false

  const date = new Date(`${dateString}T12:00:00`)

  return date.getDay() === 6
}

function CreateSession({ profile, onCreated }) {
  const [sessionDate, setSessionDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const isAdmin = profile?.role === 'admin'

  if (!isAdmin) {
    return null
  }

  async function handleCreateSession(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!sessionDate) {
      setError('Vyber datum soboty.')
      return
    }

    if (!isSaturday(sessionDate)) {
      setError('Vybrané datum musí být sobota.')
      return
    }

    if (sessionDate < getLocalToday()) {
      setError('Nelze vyhlásit termín v minulosti.')
      return
    }

    setLoading(true)

    try {
      const { data, error: insertError } = await supabase
        .from('sessions')
        .insert({
          session_date: sessionDate,
          status: 'open'
        })
        .select('id, session_date, status')
        .single()

      if (insertError) {
        if (insertError.code === '23505') {
          setError('Pro tuto sobotu již existuje termín.')
        } else {
          console.error(
            'Chyba vytvoření termínu:',
            insertError.message
          )

          setError(
            'Termín se nepodařilo vytvořit: ' +
            insertError.message
          )
        }

        return
      }

      setSuccess('Termín byl úspěšně vyhlášen.')
      setSessionDate('')

      if (onCreated) {
        onCreated(data)
      }

    } catch (err) {
      console.error('Neočekávaná chyba:', err)

      setError(
        'Při vytváření termínu nastala neočekávaná chyba.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="bg-white rounded-3xl shadow-md p-6">

      <div className="flex items-center gap-3 mb-5">
        <div className="bg-emerald-100 p-3 rounded-2xl">
          <CalendarPlus
            size={24}
            className="text-emerald-800"
          />
        </div>

        <div>
          <p className="text-xs font-bold tracking-wider text-emerald-700">
            ADMINISTRACE
          </p>

          <h2 className="text-xl font-bold">
            Vyhlásit badminton
          </h2>
        </div>
      </div>

      <p className="text-sm text-gray-500 mb-5">
        Vyber sobotu, na kterou chceš otevřít přihlašování
        a hlasování o časech.
      </p>

      <form onSubmit={handleCreateSession}>

        <label
          htmlFor="sessionDate"
          className="block text-sm font-semibold mb-2"
        >
          Datum soboty
        </label>

        <div className="relative">

          <CalendarDays
            size={20}
            className="absolute left-3 top-3 text-gray-400 pointer-events-none"
          />

          <input
            id="sessionDate"
            type="date"
            value={sessionDate}
            min={getLocalToday()}
            onChange={event => {
              setSessionDate(event.target.value)
              setError('')
              setSuccess('')
            }}
            required
            disabled={loading}
            className="w-full border border-gray-300 rounded-xl p-3 pl-11 bg-white"
          />

        </div>

        {sessionDate && !isSaturday(sessionDate) && (
          <p className="text-amber-700 text-sm mt-2">
            ⚠️ Vyber prosím sobotu.
          </p>
        )}

        {error && (
          <div className="flex items-start gap-2 bg-red-50 text-red-700 rounded-xl p-3 mt-4">
            <AlertCircle size={18} className="shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-2 bg-emerald-50 text-emerald-800 rounded-xl p-3 mt-4">
            <CheckCircle2 size={18} className="shrink-0" />
            <p className="text-sm">{success}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={
            loading ||
            !sessionDate ||
            !isSaturday(sessionDate) ||
            sessionDate < getLocalToday()
          }
          className="mt-5 w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl disabled:opacity-40"
        >
          {loading
            ? 'Vytvářím termín...'
            : '+ Vyhlásit badminton'}
        </button>

      </form>

      <p className="text-xs text-gray-400 mt-4">
        Termín se uloží do Supabase a bude dostupný všem
        přihlášeným rodinám.
      </p>

    </section>
  )
}

export default CreateSession