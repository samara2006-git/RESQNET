import { type ReactNode, useState } from 'react';
import { ShieldAlert, Bell, LogOut, Menu, X } from 'lucide-react';
import { useSession } from '@/lib/session';
import { useNotifications } from '@/lib/hooks';
import { timeAgo } from '@/lib/constants';
import { markNotificationRead } from '@/lib/actions';

interface LayoutProps {
  navItems: { key: string; label: string; icon: typeof Bell }[];
  activePage: string;
  onNavigate: (key: string) => void;
  children: ReactNode;
  portalColor: string;
  portalLabel: string;
}

export default function Layout({
  navItems,
  activePage,
  onNavigate,
  children,
  portalColor,
  portalLabel,
}: LayoutProps) {
  const { session, clearSession } = useSession();
  const [mobileNav, setMobileNav] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const { data: notifications } = useNotifications(session?.actor_id);
  const unread = notifications.filter((n) => !n.is_read);

  const handleNav = (key: string) => {
    onNavigate(key);
    setMobileNav(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className={`border-b ${portalColor} sticky top-0 z-40`}>
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNav(!mobileNav)}
              className="lg:hidden p-1 rounded hover:bg-black/10"
            >
              {mobileNav ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <ShieldAlert className="w-6 h-6 flex-shrink-0" />
            <span className="font-bold text-lg hidden sm:block">RESQNET</span>
            <span className="text-sm font-medium opacity-80 hidden md:block">| {portalLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => setShowNotifs(!showNotifs)}
                className="relative p-2 rounded hover:bg-black/10"
              >
                <Bell className="w-5 h-5" />
                {unread.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                    {unread.length}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 top-12 w-80 max-h-96 overflow-y-auto bg-white rounded-lg shadow-xl border border-slate-200 z-50">
                  <div className="p-3 border-b font-semibold text-slate-800">Notifications</div>
                  {notifications.length === 0 ? (
                    <div className="p-4 text-sm text-slate-500 text-center">No notifications</div>
                  ) : (
                    notifications.slice(0, 20).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (n.related_sos_id) onNavigate('reports');
                        }}
                        className={`w-full text-left p-3 border-b hover:bg-slate-50 ${!n.is_read ? 'bg-blue-50' : ''}`}
                      >
                        <div className="text-sm font-medium text-slate-800">{n.title}</div>
                        <div className="text-xs text-slate-600">{n.message}</div>
                        <div className="text-xs text-slate-400 mt-1">{timeAgo(n.created_at)}</div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
            <button
              onClick={clearSession}
              className="flex items-center gap-1 px-3 py-1.5 rounded text-sm font-medium hover:bg-black/10"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:block">Switch Portal</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex max-w-7xl mx-auto w-full">
        {/* Sidebar */}
        <nav
          className={`${mobileNav ? 'block' : 'hidden'} lg:block w-56 flex-shrink-0 border-r border-slate-200 bg-white p-3 min-h-[calc(100vh-3.5rem)] sticky top-14 self-start`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                onClick={() => handleNav(item.key)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded text-sm font-medium mb-1 transition-colors ${
                  activePage === item.key
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Main content */}
        <main className="flex-1 p-4 lg:p-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
