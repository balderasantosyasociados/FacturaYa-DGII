export type AppSection =
  | 'inicio'
  | 'pasos'
  | 'evidencias'
  | 'pagos'
  | 'publicidad'
  | 'facturas'
  | 'admin';

interface TopBarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
}

export function TopBar({
  activeSection,
  onNavigate,
  onPrimaryAction,
  primaryActionLabel,
}: TopBarProps) {
  const navItems: { id: AppSection; label: string }[] = [
    { id: 'inicio', label: 'Inicio' },
    { id: 'pasos', label: 'Paso a Paso' },
    { id: 'pagos', label: 'Pago RD$15,000' },
    { id: 'publicidad', label: 'Publicidad' },
    { id: 'facturas', label: 'Facturas e-CF' },
  ];

  return (
    <header className="no-print md:sticky md:top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('inicio');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          FacturaYa DGII
        </a>

        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-slate-900 border-teal-700'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryActionLabel}
          </button>
        </div>
      </div>

      <nav
        aria-label="Navegación móvil"
        className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'text-slate-900 border-teal-700'
                  : 'text-slate-600 border-transparent'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
