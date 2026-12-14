import Link from 'next/link';
import Icon from './icons';

const TABS = [
  { id: 'home', label: 'Home', href: '/dashboard' },
  { id: 'reports', label: 'Reports', href: '/dashboard/analytics' },
];

export default function BottomNav({ active, children }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-lg">
        {children}
        <nav className="flex">
          {TABS.map(t => (
            <Link key={t.id} href={t.href} aria-current={t.id === active ? 'page' : undefined}
              className={`flex min-h-[3.25rem] flex-1 items-center justify-center gap-2 text-sm font-semibold ${t.id === active ? 'text-brand' : 'text-soft'}`}>
              <Icon name={t.id} className="h-5 w-5" strokeWidth={t.id === active ? 2.4 : 1.8} />{t.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
