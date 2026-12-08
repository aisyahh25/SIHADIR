import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  School,
  CalendarClock,
  QrCode,
  ScanLine,
  LogOut,
  Menu,
  X,
  ShieldCheck
} from 'lucide-react';
import { ROLE_HOME, ROLE_LABELS, useAuth } from '../context/AuthContext';

const MENU_BY_ROLE = {
  admin: [
    { to: '/admin/dashboard', label: 'Dashboard Admin', icon: LayoutDashboard },
    { to: '/students', label: 'Data Siswa', icon: GraduationCap },
    { to: '/teachers', label: 'Data Guru', icon: BookOpen },
    { to: '/classes', label: 'Data Kelas', icon: School },
    { to: '/schedules', label: 'Jadwal Operasional', icon: CalendarClock },
    { to: '/barcodes', label: 'Barcode & Cetak Kartu', icon: QrCode },
    { to: '/users', label: 'Manajemen Akun', icon: Users },
    { to: '/scan-check', label: 'Uji Scanner Barcode', icon: ScanLine }
  ],
  petugas: [
    { to: '/petugas/dashboard', label: 'Dashboard Petugas', icon: LayoutDashboard },
    { to: '/scan-check', label: 'Pemindaian Barcode', icon: ScanLine },
    { to: '/schedules', label: 'Jadwal Operasional', icon: CalendarClock }
  ],
  wali_kelas: [
    { to: '/wali-kelas/dashboard', label: 'Dashboard Wali Kelas', icon: LayoutDashboard },
    { to: '/students', label: 'Siswa Kelas Saya', icon: GraduationCap },
    { to: '/barcodes', label: 'Barcode Siswa Kelas', icon: QrCode },
    { to: '/schedules', label: 'Jadwal Operasional', icon: CalendarClock }
  ],
  guru_bk: [
    { to: '/guru-bk/dashboard', label: 'Dashboard Guru BK', icon: LayoutDashboard },
    { to: '/students', label: 'Direktori Siswa', icon: GraduationCap },
    { to: '/classes', label: 'Data Kelas', icon: School },
    { to: '/schedules', label: 'Jadwal Operasional', icon: CalendarClock }
  ],
  kepsek: [
    { to: '/kepsek/dashboard', label: 'Dashboard Kepsek', icon: LayoutDashboard },
    { to: '/students', label: 'Data Siswa (Baca)', icon: GraduationCap },
    { to: '/teachers', label: 'Data Guru (Baca)', icon: BookOpen },
    { to: '/classes', label: 'Data Kelas (Baca)', icon: School },
    { to: '/schedules', label: 'Jadwal Operasional', icon: CalendarClock },
    { to: '/barcodes', label: 'Daftar Barcode (Baca)', icon: QrCode }
  ]
};

export default function Layout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = MENU_BY_ROLE[user?.role] || [];
  const homePath = ROLE_HOME[user?.role] || '/';

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-72 bg-slate-900 text-white flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(homePath)}
            className="flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center shadow-md">
              <QrCode className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="font-bold text-lg tracking-tight leading-tight">SIHADIR</p>
              <p className="text-xs text-slate-400">SDN Cimacan 2</p>
            </div>
          </button>
          <button
            type="button"
            className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 border-b border-slate-800 bg-slate-800/40">
          <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
          <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-600/20 text-blue-300 border border-blue-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            {ROLE_LABELS[user?.role] || user?.role}
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-rose-600/15 text-rose-300 hover:bg-rose-600 hover:text-white font-semibold text-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar Sistem
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && <p className="text-xs sm:text-sm text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">
            <span>Target Sprint 1–3</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
