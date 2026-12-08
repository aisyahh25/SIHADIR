import { useEffect, useState } from 'react';
import { QrCode, Printer, RefreshCw, Ban, Search } from 'lucide-react';
import Layout from '../components/Layout';
import BarcodeModal from '../components/BarcodeModal';
import { apiRequest } from '../services/api';
import { downloadClassCardsPdf } from '../services/barcodePdf';
import { useAuth } from '../context/AuthContext';

export default function BarcodesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [barcodes, setBarcodes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [ownerType, setOwnerType] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadData() {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (ownerType) qs.set('owner_type', ownerType);
      if (statusFilter) qs.set('status', statusFilter);
      if (selectedClass) qs.set('class_id', selectedClass);
      if (search) qs.set('search', search);

      const [bRes, cRes] = await Promise.all([
        apiRequest(`/barcodes?${qs.toString()}`),
        apiRequest('/classes')
      ]);
      setBarcodes(bRes.data);
      setClasses(cRes.data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [ownerType, statusFilter, selectedClass]);

  async function handlePrintClass() {
    if (!selectedClass) {
      setFeedback({ type: 'error', text: 'Pilih kelas terlebih dahulu untuk mencetak kartu massal PDF.' });
      return;
    }
    try {
      const res = await apiRequest(`/barcodes/print-class/${selectedClass}`);
      if (!res.data.cards.length) {
        setFeedback({ type: 'error', text: 'Belum ada barcode siswa aktif pada kelas tersebut.' });
        return;
      }
      await downloadClassCardsPdf(res.data.classInfo, res.data.cards);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleRevoke(id) {
    if (!window.confirm('Cabut (nonaktifkan) barcode ini?')) return;
    try {
      await apiRequest(`/barcodes/${id}/revoke`, { method: 'POST' });
      setFeedback({ type: 'success', text: 'Barcode berhasil dinonaktifkan.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleRegenerate(id) {
    try {
      const res = await apiRequest(`/barcodes/${id}/regenerate`, { method: 'POST' });
      setFeedback({ type: 'success', text: `Barcode baru dibuat: ${res.data.code}` });
      setPreview((prev) => (prev ? { ...prev, barcodeId: res.data.id, code: res.data.code } : null));
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  return (
    <Layout
      title="Manajemen & Cetak Barcode"
      subtitle="Pratinjau kartu absensi individu dan cetak massal PDF per kelas"
    >
      <div className="space-y-5">
        {feedback.text && (
          <div
            className={`p-4 rounded-xl text-sm border ${
              feedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row gap-3 justify-between">
          <div className="flex flex-1 flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari kode atau nama..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {user?.role !== 'wali_kelas' && (
              <>
                <select
                  value={ownerType}
                  onChange={(e) => setOwnerType(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">Siswa & Guru</option>
                  <option value="student">Siswa Saja</option>
                  <option value="teacher">Guru Saja</option>
                </select>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.class_name}
                    </option>
                  ))}
                </select>
              </>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="active">Status Aktif</option>
              <option value="revoked">Status Dicabut</option>
              <option value="">Semua Status</option>
            </select>

            <button
              type="button"
              onClick={loadData}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700"
            >
              Filter
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handlePrintClass}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm"
            >
              <Printer className="w-4 h-4" />
              Cetak Massal PDF Kelas
            </button>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-6 py-3.5">Kode Barcode</th>
                  <th className="px-6 py-3.5">Pemilik</th>
                  <th className="px-6 py-3.5">Kategori</th>
                  <th className="px-6 py-3.5">Kelas</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                      Memuat daftar barcode...
                    </td>
                  </tr>
                ) : barcodes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                      Tidak ada barcode ditemukan.
                    </td>
                  </tr>
                ) : (
                  barcodes.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-800">{b.code}</td>
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-slate-900">{b.owner_name || '-'}</p>
                        <p className="text-xs text-slate-500">{b.owner_identifier}</p>
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            b.owner_type === 'student'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-purple-50 text-purple-700'
                          }`}
                        >
                          {b.owner_type === 'student' ? 'Siswa' : 'Guru'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">{b.class_name || '-'}</td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            b.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {b.status === 'active' ? 'Aktif' : 'Dicabut'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setPreview({
                              barcodeId: b.id,
                              code: b.code,
                              name: b.owner_name,
                              identifier: b.owner_identifier,
                              className: b.class_name,
                              ownerType: b.owner_type
                            })
                          }
                          className="p-2 rounded-lg text-brand-600 hover:bg-brand-50"
                          title="Pratinjau & Unduh PDF"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        {isAdmin && b.status === 'active' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRegenerate(b.id)}
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                              title="Buat Ulang Kode"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevoke(b.id)}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Cabut Barcode"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <BarcodeModal
        item={preview}
        canManage={isAdmin}
        onClose={() => setPreview(null)}
        onRegenerate={handleRegenerate}
      />
    </Layout>
  );
}
