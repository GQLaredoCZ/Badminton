import {
  House,
  CalendarDays,
  Wallet,
  Settings
} from 'lucide-react'

const NAV_ITEMS = [
  {
    id: 'home',
    label: 'Domů',
    icon: House
  },
  {
    id: 'calendar',
    label: 'Kalendář',
    icon: CalendarDays
  },
  {
    id: 'payments',
    label: 'Platby',
    icon: Wallet
  },
  {
    id: 'admin',
    label: 'Správa',
    icon: Settings,
    adminOnly: true
  }
]

export default function Navigation({
  activeTab,
  onTabChange,
  isAdmin = false
}) {
  const visibleItems = NAV_ITEMS.filter(
    item => !item.adminOnly || isAdmin
  )

  return (
    <>
      {/* NAVIGACE NA POCITACI */}

      <nav
        aria-label="Hlavní navigace"
        className="hidden md:block bg-white border-b border-gray-200"
      >
        <div className="max-w-3xl mx-auto flex gap-2 px-4 py-3">

          {visibleItems.map(item => {
            const Icon = item.icon
            const active = activeTab === item.id

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex-1 flex items-center justify-center gap-2
                  rounded-xl px-4 py-3 font-semibold transition
                  ${
                    active
                      ? 'bg-[#153d36] text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }
                `}
              >
                <Icon size={20} />
                {item.label}
              </button>
            )
          })}

        </div>
      </nav>

      {/* NAVIGACE NA MOBILU */}

      <nav
        aria-label="Mobilní navigace"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50
                   bg-white border-t border-gray-200 shadow-lg"
      >
        <div
          className="max-w-3xl mx-auto flex justify-around
                     px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
        >

          {visibleItems.map(item => {
            const Icon = item.icon
            const active = activeTab === item.id

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center justify-center
                  gap-1 rounded-xl py-2 text-xs font-semibold transition
                  ${
                    active
                      ? 'text-emerald-800 bg-emerald-50'
                      : 'text-gray-500'
                  }
                `}
              >
                <Icon size={22} />
                <span>{item.label}</span>
              </button>
            )
          })}

        </div>
      </nav>
    </>
  )
}