import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  BookOpen,
  School,
  QrCode,
  Users,
  CalendarClock,
  ScanLine,
  ShieldAlert,
  CheckCircle2,
  Clock
} from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../services/api';
import { ROLE_LABELS, useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/dashboard/summary')
      .then((res) => setSummary(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const stats = summary?.stats;

  return (
    <Layout
      title={`Selamat Datang, ${user?.name || ''}`}
      subtitle={`Dashboard ${ROLE_LABELS[user?.role] || ''} • SDN Cimacan 2`}
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              icon={GraduationCap}
              label="Total Siswa Aktif"
              value={stats?.students?.active ?? 0}
              sub={`Dari ${stats?.students?.total ?? 0} terdaftar`}
              color="bg-blue-50 text-blue-700"
            />
            <StatCard
              icon={BookOpen}
              label="Total Guru Aktif"
              value={stats?.teachers?.active ?? 0}
              sub={`Dari ${stats?.teachers?.total ?? 0} terdaftar`}
              color="bg-emerald-50 text-emerald-700"
            />
            <StatCard
              icon={School}
              label="Total Kelas"
              value={stats?.classes ?? 0}
              sub="Tingkat 1 – 6 SD"
              color="bg-amber-50 text-amber-700"
            />
            <StatCard
              icon={QrCode}
              label="Barcode Aktif"
              value={stats?.barcodes?.active ?? 0}
              sub={`Dari ${stats?.barcodes?.total ?? 0} kode diterbitkan`}
              color="bg-indigo-50 text-indigo-700"
            />
            <StatCard
              icon={CalendarClock}
              label="Jadwal Operasional"
              value={stats?.schedules ?? 0}
              sub="Aturan jam masuk & telat"
              color="bg-purple-50 text-purple-700"
            />
            <StatCard
              icon={Users}
              label="Akun Pengguna Aktif"
              value={stats?.users?.active ?? 0}
              sub={`Dari ${stats?.users?.total ?? 0} akun sistem`}
              color="bg-rose-50 text-rose-700"
            />
          </div>

          {user?.role === 'admin' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-bold text-slate-900 mb-4">Pintasan Kerja Admin TU</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <QuickLink to="/students" label="Kelola & Import Siswa" desc="CRUD + Dapodik CSV/Excel" />
                <QuickLink to="/teachers" label="Kelola Data Guru" desc="NIP & tautan akun peran" />
                <QuickLink to="/barcodes" label="Cetak Kartu PDF" desc="Per individu atau per kelas" />
                <QuickLink to="/users" label="Kelola 5 Role Akun" desc="Tambah, edit, nonaktifkan" />
              </div>
            </div>
          )}

          {user?.role === 'petugas' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Kesiapan Pemindaian Barcode</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Gunakan kamera perangkat (`html5-qrcode`) untuk menguji validitas kartu barcode siswa dan guru menjelang pencatatan absensi Sprint 4.
                </p>
              </div>
              <Link
                to="/scan-check"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shrink-0"
              >
                <ScanLine className="w-5 h-5" />
                Buka Scanner Barcode
              </Link>
            </div>
          )}

          {user?.role === 'wali_kelas' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Kelas yang Anda Ampu</h2>
                <Link
                  to="/students"
                  className="text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  Lihat Daftar Siswa →
                </Link>
              </div>
              {summary?.homeroomClasses?.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {summary.homeroomClasses.map((cls) => (
                    <div key={cls.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-bold text-slate-900 text-lg">Kelas {cls.class_name}</p>
                      <p className="text-sm text-slate-600">
                        Tingkat {cls.grade_level} • {cls.student_count} siswa aktif
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Belum ada kelas yang ditautkan ke akun guru Anda. Hubungi Admin TU.
                </p>
              )}
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-800 flex items-center gap-2.5">
                <Clock className="w-5 h-5 shrink-0" />
                <span>
                  Fitur verifikasi izin/sakit, peringatan alpa 3 hari, dan rujukan BK siap diaktifkan pada Sprint 4–5 (tabel database sudah tersedia).
                </span>
              </div>
            </div>
          )}

          {user?.role === 'guru_bk' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-slate-900 font-bold text-lg">
                <ShieldAlert className="w-5 h-5 text-brand-600" />
                <h2>Modul Bimbingan Konseling (Kesiapan Sprint 5)</h2>
              </div>
              <p className="text-sm text-slate-600">
                Skema tabel <code>bk_referrals</code>, <code>bk_follow_ups</code>, dan <code>attachments</code> telah terpasang di MySQL. Pada Sprint 3 Anda dapat meninjau direktori siswa dan kelas.
              </p>
            </div>
          )}

          {user?.role === 'kepsek' && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-center gap-3 text-emerald-900 text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <span>
                Anda masuk dengan akses <strong>Read-Only Kepala Sekolah</strong>. Anda dapat meninjau seluruh Data Master, Barcode, Jadwal, dan Log Audit tanpa mengubah data.
              </span>
            </div>
          )}

          {(user?.role === 'admin' || user?.role === 'kepsek') && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900">Aktivitas Audit Terbaru</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="px-6 py-3">Waktu</th>
                      <th className="px-6 py-3">Pengguna</th>
                      <th className="px-6 py-3">Aksi</th>
                      <th className="px-6 py-3">Tabel</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary?.recentAudits?.length ? (
                      summary.recentAudits.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="px-6 py-3 text-slate-500 whitespace-nowrap">
                            {new Date(log.created_at).toLocaleString('id-ID')}
                          </td>
                          <td className="px-6 py-3 font-medium text-slate-900">
                            {log.actor_name || 'Sistem'}{' '}
                            {log.actor_role && (
                              <span className="text-xs text-slate-500">({log.actor_role})</span>
                            )}
                          </td>
                          <td className="px-6 py-3">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-6 py-3 font-mono text-xs text-slate-600">{log.table_name}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-6 py-6 text-center text-slate-400">
                          Belum ada catatan audit.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-extrabold text-slate-900">{value}</p>
        <p className="text-xs text-slate-500 truncate">{sub}</p>
      </div>
    </div>
  );
}

function QuickLink({ to, label, desc }) {
  return (
    <Link
      to={to}
      className="p-4 rounded-xl border border-slate-200 hover:border-brand-600 hover:bg-brand-50/40 transition-colors"
    >
      <p className="font-bold text-sm text-slate-900">{label}</p>
      <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
    </Link>
  );
}
