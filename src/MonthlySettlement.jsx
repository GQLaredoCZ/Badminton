import { useState } from 'react'

import {
  CalendarDays,
  Wallet,
  LockKeyhole,
  AlertCircle,
  CheckCircle2,
  RefreshCw
} from 'lucide-react'

import { supabase } from './supabaseClient'

function formatMoney(value) {
  return Number(value || 0).toLocaleString('cs-CZ', {
    style: 'currency',
    currency: 'CZK'
  })
}

function MonthlySettlement({ profile, onClosed }) {

  const now = new Date()

  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)

  const [preview, setPreview] = useState(null)

  const [loading, setLoading] = useState(false)
  const [closing, setClosing] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const isAdmin = profile?.role === 'admin'

  if (!isAdmin) return null

  // ==========================================
  // NAHLED MESICE
  // ==========================================

  async function loadPreview() {

    setLoading(true)
    setError('')
    setSuccess('')
    setPreview(null)

    try {

      const start = `${year}-${String(month).padStart(2, '0')}-01`

      const endDate = new Date(year, month, 1)

      const end = [
        endDate.getFullYear(),
        String(endDate.getMonth() + 1).padStart(2, '0'),
        '01'
      ].join('-')

      const { data: sessions, error: sessionsError } =
        await supabase
          .from('sessions')
          .select('id, status, total_cost, session_date')
          .gte('session_date', start)
          .lt('session_date', end)

      if (sessionsError) throw sessionsError

      const closedSessions = (sessions || []).filter(
        session => session.status === 'closed'
      )

      const unfinishedSessions = (sessions || []).filter(
        session =>
          session.status === 'open' ||
          session.status === 'confirmed'
      )

      const totalCost = closedSessions.reduce(
        (sum, session) =>
          sum + Number(session.total_cost || 0),
        0
      )

      const { data: existingClosure, error: closureError } =
        await supabase
          .from('monthly_closures')
          .select('id')
          .eq('year', year)
          .eq('month', month)
          .maybeSingle()

      if (closureError) throw closureError

      setPreview({
        totalSessions: sessions?.length || 0,
        closedSessions: closedSessions.length,
        unfinishedSessions: unfinishedSessions.length,
        totalCost,
        alreadyClosed: Boolean(existingClosure)
      })

    } catch (err) {

      console.error('Chyba náhledu měsíce:', err)

      setError(
        'Nepodařilo se načíst měsíční přehled: ' +
        err.message
      )

    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // UZAVRENI MESICE
  // ==========================================

  async function handleCloseMonth() {

    if (!preview) {
      setError('Nejdříve načti náhled měsíce.')
      return
    }

    if (preview.alreadyClosed) {
      setError('Tento měsíc je již uzavřený.')
      return
    }

    if (preview.unfinishedSessions > 0) {
      setError('Měsíc obsahuje neuzavřené termíny.')
      return
    }

    const confirmed = window.confirm(
      `Opravdu chceš uzavřít ${month}/${year}?\n\n` +
      `Uzavřených termínů: ${preview.closedSessions}\n` +
      `Celkové náklady: ${formatMoney(preview.totalCost)}\n\n` +
      'Po uzavření vzniknou měsíční vyúčtování všech rodin.'
    )

    if (!confirmed) return

    setClosing(true)
    setError('')
    setSuccess('')

    try {

      const { data, error: closeError } =
        await supabase.rpc('close_month', {
          p_year: Number(year),
          p_month: Number(month)
        })

      if (closeError) throw closeError

      setSuccess('Měsíc byl úspěšně uzavřen.')

      setPreview(previous => ({
        ...previous,
        alreadyClosed: true
      }))

      if (onClosed) {
        onClosed(data)
      }

    } catch (err) {

      console.error('Chyba uzavření měsíce:', err)

      setError(
        'Měsíc se nepodařilo uzavřít: ' +
        err.message
      )

    } finally {
      setClosing(false)
    }
  }

  return (
    <section className="bg-white rounded-3xl shadow-md p-6">

      <div className="flex items-center gap-3 mb-5">

        <div className="bg-emerald-100 p-3 rounded-2xl">
          <Wallet
            size={24}
            className="text-emerald-800"
          />
        </div>

        <div>
          <p className="text-xs font-bold tracking-wider text-emerald-700">
            ADMINISTRACE
          </p>

          <h2 className="text-xl font-bold">
            Měsíční vyúčtování
          </h2>
        </div>

      </div>

      <p className="text-sm text-gray-500 mb-6">
        Zkontroluj odehrané termíny a uzavři měsíc.
      </p>

      {/* VYBER MESICE */}

      <div className="grid grid-cols-2 gap-4">

        <div>
          <label className="block text-sm font-semibold mb-2">
            Rok
          </label>

          <input
            type="number"
            min="2020"
            max="2100"
            value={year}
            onChange={event => {
              setYear(Number(event.target.value))
              setPreview(null)
            }}
            className="w-full border border-gray-300 rounded-xl p-3"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">
            Měsíc
          </label>

          <select
            value={month}
            onChange={event => {
              setMonth(Number(event.target.value))
              setPreview(null)
            }}
            className="w-full border border-gray-300 rounded-xl p-3"
          >
            {[
              'Leden',
              'Únor',
              'Březen',
              'Duben',
              'Květen',
              'Červen',
              'Červenec',
              'Srpen',
              'Září',
              'Říjen',
              'Listopad',
              'Prosinec'
            ].map((name, index) => (
              <option key={index} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>

      </div>

      {/* NACIST NAHLED */}

      <button
        onClick={loadPreview}
        disabled={loading || closing}
        className="mt-5 w-full bg-emerald-50 text-emerald-800 font-bold py-4 rounded-2xl flex items-center justify-center gap-2 disabled:opacity-40"
      >
        <RefreshCw
          size={20}
          className={loading ? 'animate-spin' : ''}
        />

        {loading
          ? 'Načítám přehled...'
          : 'Načíst přehled měsíce'}
      </button>

      {/* NAHLED */}

      {preview && (
        <div className="mt-6 bg-[#f5f7f6] rounded-2xl p-5">

          <h3 className="font-bold flex items-center gap-2">
            <CalendarDays size={19} className="text-emerald-700" />
            Přehled měsíce
          </h3>

          <div className="space-y-3 mt-5 text-sm">

            <div className="flex justify-between">
              <span>Celkem termínů</span>
              <strong>{preview.totalSessions}</strong>
            </div>

            <div className="flex justify-between">
              <span>Uzavřených termínů</span>
              <strong>{preview.closedSessions}</strong>
            </div>

            <div className="flex justify-between">
              <span>Neuzavřených termínů</span>
              <strong>{preview.unfinishedSessions}</strong>
            </div>

            <div className="flex justify-between border-t pt-3">
              <span>Celkové náklady</span>
              <strong>{formatMoney(preview.totalCost)}</strong>
            </div>

          </div>

          {preview.alreadyClosed && (
            <p className="text-emerald-700 font-semibold mt-5">
              ✓ Tento měsíc je již uzavřený.
            </p>
          )}

          {preview.unfinishedSessions > 0 && (
            <p className="text-amber-700 text-sm mt-4">
              ⚠️ Před uzavřením měsíce je potřeba dokončit všechny termíny.
            </p>
          )}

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

      {/* UZAVRENI MESICE */}

      {preview && (
        <button
          onClick={handleCloseMonth}
          disabled={
            loading ||
            closing ||
            preview.alreadyClosed ||
            preview.unfinishedSessions > 0
          }
          className="mt-6 w-full bg-[#e9b348] text-[#21372e] font-bold py-4 rounded-2xl flex items-center justify-center gap-2 disabled:opacity-40"
        >
          <LockKeyhole size={20} />

          {closing
            ? 'Uzavírám měsíc...'
            : 'Uzavřít měsíc a vytvořit vyúčtování'}
        </button>
      )}

      <p className="text-xs text-gray-400 mt-5">
        Měsíční uzávěrka se provádí v Supabase.
        Po uzavření vzniknou vyúčtování všech čtyř rodin.
      </p>

    </section>
  )
}

export default MonthlySettlement