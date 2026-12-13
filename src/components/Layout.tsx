import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Clock,
  Cpu,
  Database,
  FileSearch,
  FileText,
  HelpCircle,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Network,
  PhoneCall,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/domain';
import { cn } from '../lib/utils';

const NAV_GROUPS = [
  {
    label: 'Command',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/search', label: 'Global Search', icon: Search },
      { to: '/alerts', label: 'Alerts Center', icon: Bell },
    ],
  },
  {
    label: 'Network & AI',
    items: [
      { to: '/graph', label: 'Network Graph', icon: Network },
      { to: '/influencers', label: 'Key Influencers', icon: UserCheck },
      { to: '/patterns', label: 'Suspicious Patterns', icon: AlertTriangle },
      { to: '/nlp-studio', label: 'Entity Extraction', icon: Cpu },
    ],
  },
  {
    label: 'Records & Cases',
    items: [
      { to: '/criminals', label: 'Criminal Records', icon: Users },
      { to: '/victims', label: 'Victim Records', icon: ShieldAlert },
      { to: '/cases', label: 'Case Management', icon: Briefcase },
      { to: '/officers', label: 'Officer Match', icon: UserCheck },
    ],
  },
  {
    label: 'Domain Analytics',
    items: [
      { to: '/map', label: 'Map & Hotspots', icon: MapPin },
      { to: '/timeline', label: 'Timeline & Events', icon: Clock },
      { to: '/financial', label: 'Financial Flows', icon: IndianRupee },
      { to: '/cdr', label: 'Comm / CDR', icon: PhoneCall },
    ],
  },
  {
    label: 'Pipeline & Governance',
    items: [
      { to: '/sources', label: 'Ingestion Center', icon: Database },
      { to: '/reports', label: 'Intel Reports', icon: FileText },
      { to: '/admin', label: 'Admin & Audit', icon: Settings },
      { to: '/profile', label: 'Profile & Settings', icon: FileSearch },
      { to: '/privacy', label: 'Privacy & Ethics', icon: ShieldCheck },
      { to: '/help', label: 'Help & Docs', icon: HelpCircle },
    ],
  },
];

const ROLES: UserRole[] = ['Admin', 'Senior Officer', 'Investigator', 'Analyst', 'Viewer'];

export function Layout() {
  const { user, canSwitchRoles, switchRole, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(quickQuery.trim())}`);
      setQuickQuery('');
    }
  };

  const currentLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.to === location.pathname)?.label || 'Intelligence Workspace';

  return (
    <div className="min-h-screen flex bg-[#0B1120] text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-[#0D1526] border-r border-slate-800/90 flex flex-col transition-transform duration-150 shrink-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
          <NavLink to="/" className="font-semibold text-base tracking-tight text-slate-50 whitespace-nowrap">
            NetraGraph
          </NavLink>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-slate-200"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-500 tracking-wide">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors whitespace-nowrap',
                          isActive
                            ? 'bg-blue-600/15 text-blue-300 font-medium border border-blue-500/30'
                            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                        )
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800/80 text-xs text-slate-400 space-y-1 shrink-0">
          <div className="font-medium text-slate-200 truncate">{user?.name}</div>
          <div className="truncate text-slate-400">
            {user?.role} · {user?.badgeNo}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-[#0D1526]/95 backdrop-blur border-b border-slate-800/90 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md text-slate-300 hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm text-slate-400 truncate">
              <span className="text-slate-500">Command Center</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-slate-100 font-medium">{currentLabel}</span>
            </div>
          </div>

          <form onSubmit={handleQuickSearch} className="hidden md:flex items-center w-72 relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 pointer-events-none" />
            <input
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search person, phone, FIR, vehicle..."
              className="w-full bg-[#0B1120] border border-slate-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </form>

          <div className="flex items-center gap-3 shrink-0">
            {canSwitchRoles && (
              <select
                aria-label="Preview RBAC Role"
                value={user?.role || 'Admin'}
                onChange={(e) => switchRole(e.target.value as UserRole)}
                className="bg-[#0B1120] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    Role: {r}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        <div className="bg-[#0F172A] border-b border-slate-800/70 px-4 lg:px-6 py-1.5 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 no-print">
          <span>
            Decision-support system only: network & risk scores are investigative leads, not judicial proof. Synthetic dataset active.
          </span>
          <span className="text-slate-500">DPDP Act 2023 · Immutable Audit Active</span>
        </div>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
