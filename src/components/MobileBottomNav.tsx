import {
  Home,
  LayoutGrid,
  Package,
  Search,
  UserCircle2,
} from 'lucide-react';
import type { ActiveView } from '../types';

export type MobileNavKey = ActiveView | 'auth';

interface MobileBottomNavProps {
  activeView: ActiveView;
  activeNav?: MobileNavKey;
  userLabel: string;
  onNavigate: (view: ActiveView) => void;
  onOpenAuth: () => void;
}

export function MobileBottomNav({
  activeView,
  activeNav,
  userLabel,
  onNavigate,
  onOpenAuth,
}: MobileBottomNavProps) {
  const currentKey: MobileNavKey = activeNav || activeView;
  const items: {
    key: ActiveView;
    label: string;
    Icon: typeof Home;
  }[] = [
    { key: 'home', label: 'Home', Icon: Home },
    { key: 'category', label: 'Category', Icon: LayoutGrid },
    { key: 'search', label: 'Search', Icon: Search },
    { key: 'orders', label: 'Orders', Icon: Package },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden glass-surface border-t border-amber-900/10 shadow-float px-2 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1">
        {items.map(({ key, label, Icon }) => {
          const isActive = currentKey === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-1.5 min-h-[44px] rounded-xl transition cursor-pointer ${
                isActive
                  ? 'text-tealDeep bg-tealDeep/10'
                  : 'text-muted hover:text-tealDeep'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[10px] font-semibold mt-0.5 leading-none">
                {label}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenAuth}
          aria-current={currentKey === 'auth' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center py-1.5 min-h-[44px] rounded-xl transition cursor-pointer ${
            currentKey === 'auth'
              ? 'text-tealDeep bg-tealDeep/10'
              : 'text-muted hover:text-tealDeep'
          }`}
        >
          <UserCircle2 className="w-[18px] h-[18px]" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none truncate max-w-[60px]">
            {userLabel}
          </span>
        </button>
      </div>
    </nav>
  );
}
