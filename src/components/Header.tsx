import { ShoppingBag, UserCircle2 } from 'lucide-react';
import type { ActiveView } from '../types';

interface HeaderProps {
  brandName: string;
  logo: string;
  fallbackLogo: string;
  cartCount: number;
  activeView: ActiveView;
  userLabel: string;
  onNavigate: (view: ActiveView) => void;
  onOpenAuth: () => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: { key: ActiveView; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'category', label: 'Category' },
  { key: 'search', label: 'Search' },
  { key: 'orders', label: 'Orders' },
];

export function Header({
  brandName,
  logo,
  fallbackLogo,
  cartCount,
  activeView,
  userLabel,
  onNavigate,
  onOpenAuth,
  onOpenCart,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 glass-surface border-b border-amber-900/10 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo & Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 group focus:outline-none shrink-0 cursor-pointer"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden flex items-center justify-center shadow-sm bg-gradient-to-br from-tealDeep via-terracotta to-saffron p-0.5 transition-transform group-hover:scale-105">
            <img
              src={logo || fallbackLogo}
              alt={brandName}
              className="w-full h-full object-cover rounded-[10px] bg-white"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = fallbackLogo;
              }}
            />
          </div>
          <span className="font-display brand-emboss text-2xl sm:text-[1.85rem] whitespace-nowrap leading-none">
            {brandName || 'AwrShop'}
          </span>
        </button>

        {/* Zone 2: Desktop Top Header Navigation (hidden on mobile) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-semibold text-ink/75"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.key)}
                className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-tealDeep'
                    : 'hover:text-tealDeep'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-tealDeep" />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenAuth}
            className="relative py-1.5 flex items-center gap-1.5 whitespace-nowrap shrink-0 text-ink/75 hover:text-tealDeep transition-colors cursor-pointer"
          >
            <UserCircle2 className="w-4 h-4" />
            <span>{userLabel}</span>
          </button>
        </nav>

        {/* Zone 3: Primary Cart Action */}
        <button
          type="button"
          onClick={onOpenCart}
          aria-label="Open Cart"
          className="relative flex items-center gap-2 px-3 py-2 rounded-full bg-white hover:bg-amber-50/70 shadow-sm border border-amber-900/10 text-tealDeep transition active:scale-95 shrink-0 cursor-pointer"
        >
          <ShoppingBag className="w-5 h-5" />
          <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
            Cart
          </span>
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-terracotta text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
            {cartCount}
          </span>
        </button>
      </div>
    </header>
  );
}
