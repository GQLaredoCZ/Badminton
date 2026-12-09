import { useCallback, useEffect, useState } from 'react'

import {
  Wallet,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Copy,
  QrCode,
  CreditCard,
  Check
} from 'lucide-react'

import { QRCodeSVG } from 'qrcode.react'

import { supabase } from './supabaseClient'

// ==========================================
// POMOCNE FUNKCE
// ==========================================

function formatMoney(value) {
  return Number(value || 0).toLocaleString('cs-CZ', {
    style: 'currency',
    currency: 'CZK'
  })
}

function formatMonth(year, month) {
  const date = new Date(year, month - 1, 1)

  return date.toLocaleDateString('cs-CZ', {
    month: 'long',
    year: 'numeric'
  })
}

function getPaymentStatus(status) {
  switch (status) {
    case 'paid':
      return {
        label: 'Zaplaceno',
        className: 'bg-green-100 text-green-800'
      }

    case 'unpaid':
      return {
        label: 'Nezaplaceno',
        className: 'bg-red-100 text-red-800'
      }

    case 'not_required':
      return {
        label: 'Platba není potřeba',
        className: 'bg-gray-100 text-gray-700'
      }

    default:
      return {
        label: 'Neznámý stav',
        className: 'bg-gray-100 text-gray-700'
      }
  }
}

// ==========================================
// HLAVNI KOMPONENTA
// ==========================================

export default function Payments({ profile }) {

  const isAdmin = profile?.role === 'admin'

  const [settlements, setSettlements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [qrData, setQrData] = useState({})
  const [qrLoading, setQrLoading] = useState(null)

  const [processingId, setProcessingId] = useState(null)

  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')

  // ========================================
  // NACITANI VYUCTOVANI
  // ========================================

  const loadSettlements = useCallback(async () => {

    setLoading(true)
    setError('')

    try {

      const { data, error: fetchError } = await supabase
        .from('monthly_settlements')
        .select(`
          id,
          family_id,
          total_amount,
          amount_due,
          variable_symbol,
          payment_status,
          paid_at,
          families (
            name
          ),
          monthly_closures (
            year,
            month,
            status
          )
        `)

      if (fetchError) {
        throw fetchError
      }

      const sorted = [...(data || [])].sort((a, b) => {

        const yearA = a.monthly_closures?.year || 0
        const yearB = b.monthly_closures?.year || 0

        const monthA = a.monthly_closures?.month || 0
        const monthB = b.monthly_closures?.month || 0

        return (
          yearB - yearA ||
          monthB - monthA ||
          (a.families?.name || '').localeCompare(
            b.families?.name || '',
            'cs'
          )
        )
      })

      setSettlements(sorted)

    } catch (err) {

      console.error('Chyba načítání vyúčtování:', err.message)

      setError('Nepodařilo se načíst měsíční vyúčtování.')

    } finally {
      setLoading(false)
    }

  }, [])

  // ========================================
  // AUTOMATICKE NACITANI
  // ========================================

  useEffect(() => {
    loadSettlements()
  }, [loadSettlements])

  // ========================================
  // NACITANI QR PLATBY
  // ========================================

  async function loadQrPayment(settlementId) {

    setQrLoading(settlementId)
    setActionError('')
    setMessage('')

    try {

      const { data, error: qrError } = await supabase.rpc(
        'get_payment_qr_data',
        {
          p_settlement_id: settlementId
        }
      )

      if (qrError) {
        throw qrError
      }

      const payment = Array.isArray(data)
        ? data[0]
        : data

      if (!payment?.spayd) {
        throw new Error(
          'Platební údaje nejsou dostupné.'
        )
      }

      setQrData(previous => ({
        ...previous,
        [settlementId]: payment
      }))

    } catch (err) {

      console.error('Chyba načítání QR platby:', err.message)

      setActionError(
        'QR platbu se nepodařilo načíst: ' +
        err.message
      )

    } finally {
      setQrLoading(null)
    }
  }

  // ========================================
  // KOPIROVANI PLATEBNICH UDAJU
  // ========================================

  async function copyPaymentDetails(payment) {

    const text = [
      `IBAN: ${payment.iban}`,
      `Částka: ${formatMoney(payment.amount)}`,
      `Variabilní symbol: ${payment.variable_symbol}`,
      `Zpráva: ${payment.payment_message || 'Badminton'}`
    ].join('\n')

    try {

      await navigator.clipboard.writeText(text)

      setMessage('Platební údaje byly zkopírovány.')
      setActionError('')

    } catch {

      setActionError(
        'Kopírování se nezdařilo. Zkontroluj oprávnění prohlížeče.'
      )
    }
  }

  // ========================================
  // POTVRZENI PRIJATE PLATBY
  // ========================================

  async function markPaid(settlement) {

    if (!isAdmin) return

    if (settlement.payment_status !== 'unpaid') return

    const confirmed = window.confirm(
      'Opravdu chceš označit tuto platbu jako zaplacenou?\n\n' +
      `Rodina: ${settlement.families?.name}\n` +
      `Částka: ${formatMoney(settlement.amount_due)}`
    )

    if (!confirmed) return

    setProcessingId(settlement.id)
    setActionError('')
    setMessage('')

    try {

      const { error: paymentError } = await supabase.rpc(
        'mark_settlement_paid',
        {
          p_settlement_id: settlement.id
        }
      )

      if (paymentError) {
        throw paymentError
      }

      // Odstranime pripadny QR kod
      setQrData(previous => {
        const updated = { ...previous }
        delete updated[settlement.id]
        return updated
      })

      await loadSettlements()

      setMessage('Platba byla označena jako zaplacená.')

    } catch (err) {

      console.error('Chyba potvrzení platby:', err.message)

      setActionError(
        'Platbu se nepodařilo potvrdit: ' +
        err.message
      )

    } finally {
      setProcessingId(null)
    }
  }

  // ========================================
  // ZOBRAZENI
  // ========================================

  return (
    <section className="bg-white rounded-3xl shadow-md p-6">

      {/* HLAVICKA */}

      <div className="flex items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="bg-emerald-100 p-3 rounded-2xl">
            <Wallet
              size={24}
              className="text-emerald-800"
            />
          </div>

          <div>

            <p className="text-xs font-bold tracking-wider text-emerald-700">
              PLATBY
            </p>

            <h2 className="text-xl font-bold">
              Měsíční vyúčtování
            </h2>

          </div>

        </div>

        <button
          onClick={loadSettlements}
          disabled={loading || processingId !== null}
          className="bg-emerald-50 text-emerald-800 p-3 rounded-xl disabled:opacity-40"
          title="Obnovit vyúčtování"
          aria-label="Obnovit vyúčtování"
        >
          <RefreshCw
            size={20}
            className={loading ? 'animate-spin' : ''}
          />
        </button>

      </div>

      <p className="text-sm text-gray-500 mt-5">
        {isAdmin
          ? 'Přehled měsíčních plateb všech rodin.'
          : 'Přehled měsíčních nákladů a plateb vaší rodiny.'}
      </p>

      {/* CHYBA NACITANI */}

      {error && (
        <div className="mt-5 bg-red-50 text-red-700 rounded-xl p-4 flex gap-2">
          <AlertCircle size={20} className="shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* ZPRAVY */}

      {actionError && (
        <div className="mt-5 bg-red-50 text-red-700 rounded-xl p-4 flex gap-2">
          <AlertCircle size={20} className="shrink-0" />
          <p className="text-sm">{actionError}</p>
        </div>
      )}

      {message && (
        <div className="mt-5 bg-emerald-50 text-emerald-800 rounded-xl p-4 flex gap-2">
          <CheckCircle2 size={20} className="shrink-0" />
          <p className="text-sm">{message}</p>
        </div>
      )}

      {/* NACITANI */}

      {loading && (
        <p className="text-gray-500 mt-6">
          Načítám vyúčtování...
        </p>
      )}

      {/* PRAZDNY PREHLED */}

      {!loading && !error && settlements.length === 0 && (
        <div className="bg-[#f5f7f6] rounded-2xl p-6 mt-6 text-center">

          <Wallet
            size={32}
            className="mx-auto text-gray-400"
          />

          <p className="font-semibold mt-3">
            Zatím není dostupné žádné vyúčtování.
          </p>

        </div>
      )}

      {/* JEDNOTLIVA VYUCTOVANI */}

      {!loading && settlements.map(settlement => {

        const status = getPaymentStatus(
          settlement.payment_status
        )

        const canPay =
          settlement.payment_status === 'unpaid' &&
          Number(settlement.amount_due) > 0

        const payment = qrData[settlement.id]

        return (
          <div
            key={settlement.id}
            className="mt-5 border border-gray-200 rounded-2xl p-5"
          >

            {/* RODINA A MESIC */}

            <div className="flex flex-wrap justify-between gap-3">

              <div>

                <h3 className="font-bold text-lg">
                  {settlement.families?.name || 'Rodina'}
                </h3>

                <p className="text-sm text-gray-500 mt-1">
                  {formatMonth(
                    settlement.monthly_closures?.year,
                    settlement.monthly_closures?.month
                  )}
                </p>

              </div>

              <span
                className={`text-xs font-bold px-3 py-2 rounded-full h-fit ${status.className}`}
              >
                {status.label}
              </span>

            </div>

            {/* CASTKY */}

            <div className="grid grid-cols-2 gap-4 mt-5 bg-[#f5f7f6] rounded-2xl p-4">

              <div>

                <p className="text-xs text-gray-500">
                  Náklady rodiny
                </p>

                <p className="text-lg font-bold mt-1">
                  {formatMoney(settlement.total_amount)}
                </p>

              </div>

              <div>

                <p className="text-xs text-gray-500">
                  K úhradě
                </p>

                <p className="text-lg font-bold text-emerald-800 mt-1">
                  {formatMoney(settlement.amount_due)}
                </p>

              </div>

            </div>

            {/* VARIABILNI SYMBOL */}

             {settlement.variable_symbol && (
              <div className="flex justify-between gap-3 mt-5 text-sm">

                <span className="text-gray-500">
                  Variabilní symbol
                </span>

                <span className="font-bold">
                  {settlement.variable_symbol}
                </span>

              </div>
            )}

            {/* DATUM ZAPLACENI */}

            {settlement.payment_status === 'paid' &&
              settlement.paid_at && (
              <p className="text-sm text-green-700 mt-4">
                <Check size={16} className="inline mr-1" />
                Zaplaceno dne{' '}
                {new Date(settlement.paid_at).toLocaleDateString('cs-CZ')}
              </p>

            )}

            {/* PLATBA NENI POTREBA */}

            {settlement.payment_status === 'not_required' && (
              <p className="text-sm text-gray-500 mt-4">
                Za toto vyúčtování není potřeba provádět platbu.
              </p>
            )}

            {/* QR PLATBA */}

            {canPay && (
              <div className="mt-5">

                {!payment && (
                  <button
                    onClick={() => loadQrPayment(settlement.id)}
                    disabled={qrLoading === settlement.id}
                    className="w-full bg-[#e9b348] text-[#21372e] font-bold py-3 rounded-xl flex justify-center items-center gap-2 disabled:opacity-40"
                  >
                    <QrCode size={20} />

                    {qrLoading === settlement.id
                      ? 'Načítám QR platbu...'
                      : 'Zobrazit QR platbu'}
                  </button>
                )}

                {payment && (
                  <div className="bg-white border border-emerald-200 rounded-2xl p-5 text-center">

                    <div className="flex justify-center">

                      <QRCodeSVG
                        value={payment.spayd}
                        size={210}
                        level="M"
                        marginSize={4}
                      />

                    </div>

                    <p className="font-bold mt-4">
                      {formatMoney(payment.amount)}
                    </p>

                    <p className="text-sm text-gray-500 mt-2">
                      VS: {payment.variable_symbol}
                    </p>

                    <p className="text-xs text-gray-500 mt-3">
                      Naskenuj QR kód v bankovní aplikaci.
                    </p>

                    <button
                      onClick={() => copyPaymentDetails(payment)}
                      className="mt-5 w-full border border-emerald-300 text-emerald-800 font-semibold py-3 rounded-xl flex justify-center items-center gap-2"
                    >
                      <Copy size={18} />
                      Kopírovat platební údaje
                    </button>

                  </div>
                )}

              </div>
            )}

            {/* ADMINISTRATORSKE POTVRZENI */}

            {isAdmin && canPay && (
              <button
                onClick={() => markPaid(settlement)}
                disabled={processingId === settlement.id}
                className="mt-4 w-full border-2 border-green-200 bg-green-50 text-green-800 font-bold py-3 rounded-xl disabled:opacity-40 flex justify-center items-center gap-2"
              >
                <CreditCard size={19} />

                {processingId === settlement.id
                  ? 'Potvrzuji platbu...'
                  : 'Označit jako zaplaceno'}
              </button>
            )}

          </div>
        )
      })}

      <p className="text-xs text-gray-400 mt-6">
        Platební údaje a stavy se načítají ze Supabase.
        Potvrzení přijaté platby provádí pouze administrátor.
      </p>

    </section>
  )
}