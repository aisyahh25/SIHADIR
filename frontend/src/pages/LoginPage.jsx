import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, QrCode, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth, ROLE_LABELS } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { role: 'admin', username: 'admin' },
  { role: 'petugas', username: 'petugas' },
  { role: 'wali_kelas', username: 'walikelas1a' },
  { role: 'guru_bk', username: 'gurubk' },
  { role: 'kepsek', username: 'kepsek' }
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await login(username, password);
      navigate(data.redirectTo || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Gagal masuk. Periksa kembali kredensial Anda.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(uname) {
    setUsername(uname);
    setPassword('password123');
    setError('');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-brand-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center text-white">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-brand-600 shadow-lg flex items-center justify-center mb-4">
            <QrCode className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">SIHADIR</h1>
          <p className="text-blue-200 text-sm mt-1">
            Sistem Informasi Absensi & Monitoring Kehadiran • SDN Cimacan 2
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-900 mb-1">Masuk ke Akun Anda</h2>
          <p className="text-sm text-slate-500 mb-6">
            Gunakan username dan kata sandi yang terdaftar oleh Admin TU.
          </p>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: admin"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full px-4 py-3 pr-12 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <LogIn className="w-5 h-5" />
              {loading ? 'Memverifikasi...' : 'Masuk Sistem'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
              Isi Cepat Akun Uji (5 Peran – Password: password123)
            </p>
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => fillDemo(acc.username)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-xs font-medium text-slate-700 transition-colors"
                >
                  {ROLE_LABELS[acc.role]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
