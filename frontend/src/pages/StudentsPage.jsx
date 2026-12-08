import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Upload, QrCode, Printer, Download, X } from 'lucide-react';
import Layout from '../components/Layout';
import BarcodeModal from '../components/BarcodeModal';
import { apiRequest } from '../services/api';
import { downloadClassCardsPdf } from '../services/barcodePdf';
import { useAuth } from '../context/AuthContext';

const INITIAL_FORM = { nis: '', full_name: '', class_id: '', parent_phone: '', is_active: true };

export default function StudentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [barcodePreview, setBarcodePreview] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadData() {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (classFilter) qs.set('class_id', classFilter);

      const [sRes, cRes] = await Promise.all([
        apiRequest(`/students?${qs.toString()}`),
        apiRequest('/classes')
      ]);
      setStudents(sRes.data);
      setClasses(cRes.data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [classFilter]);

  function openCreate() {
    setEditingId(null);
    setForm({ ...INITIAL_FORM, class_id: classes[0]?.id ? String(classes[0].id) : '' });
    setModalOpen(true);
  }

  function openEdit(s) {
    setEditingId(s.id);
    setForm({
      nis: s.nis,
      full_name: s.full_name,
      class_id: String(s.class_id),
      parent_phone: s.parent_phone || '',
      is_active: Boolean(s.is_active)
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    const body = {
      nis: form.nis,
      full_name: form.full_name,
      class_id: Number(form.class_id),
      parent_phone: form.parent_phone || null,
      is_active: form.is_active
    };
    try {
      if (editingId) {
        await apiRequest(`/students/${editingId}`, { method: 'PUT', body });
        setFeedback({ type: 'success', text: 'Data siswa berhasil diperbarui.' });
      } else {
        await apiRequest('/students', { method: 'POST', body });
        setFeedback({ type: 'success', text: 'Data siswa dan barcode unik berhasil ditambahkan.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleDelete(s) {
    if (!window.confirm(`Hapus siswa "${s.full_name}" (NIS ${s.nis})?`)) return;
    try {
      await apiRequest(`/students/${s.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: 'Data siswa dihapus.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleImport(e) {
    e.preventDefault();
    if (!importFile) return;
    setImportResult(null);
    const fd = new FormData();
    fd.append('file', importFile);
    try {
      const res = await apiRequest('/students/import', { method: 'POST', body: fd });
      setImportResult(res.data);
      setFeedback({ type: 'success', text: res.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  function downloadCsvTemplate() {
    const csv = 'nis,full_name,class_name,parent_phone\n20260191,Ahmad Zaki,1A,081234567890\n20260192,Salsa Putri,1A,081234567891\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-import-siswa-sihadir.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handlePrintClassCards() {
    if (!classFilter) {
      setFeedback({ type: 'error', text: 'Pilih kelas terlebih dahulu pada filter untuk mencetak kartu PDF.' });
      return;
    }
    try {
      const res = await apiRequest(`/barcodes/print-class/${classFilter}`);
      if (!res.data.cards.length) {
        setFeedback({ type: 'error', text: 'Tidak ada siswa aktif dengan barcode di kelas ini.' });
        return;
      }
      await downloadClassCardsPdf(res.data.classInfo, res.data.cards);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleRegenerate(barcodeId) {
    try {
      const res = await apiRequest(`/barcodes/${barcodeId}/regenerate`, { method: 'POST' });
      setBarcodePreview((prev) => (prev ? { ...prev, barcodeId: res.data.id, code: res.data.code } : null));
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  return (
    <Layout
      title={user?.role === 'wali_kelas' ? 'Siswa Kelas Saya' : 'Data Master Siswa'}
      subtitle="Kelola NIS/NISN, kelas, kontak orang tua, import Excel/CSV, dan kartu barcode"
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
          <div className="flex flex-1 flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari nama atau NIS..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            {user?.role !== 'wali_kelas' && (
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Kelas {c.class_name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={loadData}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700"
            >
              Cari
            </button>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePrintClassCards}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-sm"
              >
                <Printer className="w-4 h-4" />
                Cetak PDF Kelas
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportResult(null);
                  setImportFile(null);
                  setImportOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
              >
                <Upload className="w-4 h-4" />
                Import Excel/CSV
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm"
              >
                <Plus className="w-4 h-4" />
                Tambah Siswa
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-6 py-3.5">NIS / NISN</th>
                  <th className="px-6 py-3.5">Nama Lengkap</th>
                  <th className="px-6 py-3.5">Kelas</th>
                  <th className="px-6 py-3.5">No. HP Ortu</th>
                  <th className="px-6 py-3.5">Barcode</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                      Memuat data siswa...
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                      Belum ada data siswa.
                    </td>
                  </tr>
                ) : (
                  students.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-700">{s.nis}</td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900">{s.full_name}</td>
                      <td className="px-6 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                          {s.class_name}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">{s.parent_phone || '-'}</td>
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-600">{s.barcode_code || '-'}</td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            s.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {s.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right space-x-1 whitespace-nowrap">
                        {s.barcode_code && (
                          <button
                            type="button"
                            onClick={() =>
                              setBarcodePreview({
                                barcodeId: s.barcode_id,
                                code: s.barcode_code,
                                name: s.full_name,
                                identifier: s.nis,
                                className: s.class_name,
                                ownerType: 'student'
                              })
                            }
                            className="p-2 rounded-lg text-brand-600 hover:bg-brand-50"
                            title="Lihat & Cetak Barcode"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                              title="Edit siswa"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(s)}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Hapus siswa"
                            >
                              <Trash2 className="w-4 h-4" />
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Data Siswa' : 'Tambah Data Siswa'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">NIS / NISN</label>
                <input
                  type="text"
                  required
                  value={form.nis}
                  onChange={(e) => setForm({ ...form, nis: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Kelas</label>
                <select
                  required
                  value={form.class_id}
                  onChange={(e) => setForm({ ...form, class_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">No. HP Orang Tua</label>
                <input
                  type="text"
                  value={form.parent_phone}
                  onChange={(e) => setForm({ ...form, parent_phone: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Status Siswa Aktif
              </label>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Import Data Siswa (Excel / CSV)</h3>
              <button type="button" onClick={() => setImportOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Unggah file <code>.xlsx</code>, <code>.xls</code>, atau <code>.csv</code> dengan kolom: <strong>nis</strong>, <strong>full_name</strong>, <strong>class_name</strong> (misal <code>1A</code>), dan <strong>parent_phone</strong>. Barcode dibuat otomatis untuk setiap siswa.
            </p>
            <button
              type="button"
              onClick={downloadCsvTemplate}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 mb-4"
            >
              <Download className="w-4 h-4" />
              Unduh Template CSV Contoh
            </button>
            <form onSubmit={handleImport} className="space-y-4">
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                required
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
              />
              {importResult && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 max-h-40 overflow-y-auto">
                  <p className="font-semibold text-slate-800">
                    Total baris: {importResult.total} • Masuk: {importResult.inserted} • Dilewati: {importResult.skipped}
                  </p>
                  {importResult.errors?.map((err, i) => (
                    <p key={i} className="text-rose-600">
                      • {err}
                    </p>
                  ))}
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  Mulai Import
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BarcodeModal
        item={barcodePreview}
        canManage={isAdmin}
        onClose={() => setBarcodePreview(null)}
        onRegenerate={handleRegenerate}
      />
    </Layout>
  );
}
