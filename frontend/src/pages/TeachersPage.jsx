import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, QrCode, X } from 'lucide-react';
import Layout from '../components/Layout';
import BarcodeModal from '../components/BarcodeModal';
import { apiRequest } from '../services/api';
import { ROLE_LABELS, useAuth } from '../context/AuthContext';

const INITIAL_FORM = { nip: '', full_name: '', user_id: '', is_active: true };

export default function TeachersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [teachers, setTeachers] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [barcodePreview, setBarcodePreview] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadData() {
    setLoading(true);
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : '';
      const tRes = await apiRequest(`/teachers${qs}`);
      setTeachers(tRes.data);
      if (isAdmin) {
        const uRes = await apiRequest('/users');
        setUsers(uRes.data);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  }

  function openEdit(t) {
    setEditingId(t.id);
    setForm({
      nip: t.nip,
      full_name: t.full_name,
      user_id: t.user_id ? String(t.user_id) : '',
      is_active: Boolean(t.is_active)
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    const body = {
      nip: form.nip,
      full_name: form.full_name,
      user_id: form.user_id ? Number(form.user_id) : null,
      is_active: form.is_active
    };
    try {
      if (editingId) {
        await apiRequest(`/teachers/${editingId}`, { method: 'PUT', body });
        setFeedback({ type: 'success', text: 'Data guru berhasil diperbarui.' });
      } else {
        await apiRequest('/teachers', { method: 'POST', body });
        setFeedback({ type: 'success', text: 'Data guru & barcode unik berhasil ditambahkan.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleDelete(t) {
    if (!window.confirm(`Hapus data guru "${t.full_name}"?`)) return;
    try {
      await apiRequest(`/teachers/${t.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: 'Data guru dihapus.' });
      await loadData();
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
      title="Data Master Guru"
      subtitle="Kelola NIP/NUPTK, jabatan/akun terkait, status aktif, dan barcode guru"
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

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 justify-between">
          <div className="flex flex-1 gap-3 max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari nama atau NIP/NUPTK..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={loadData}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700"
            >
              Cari
            </button>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm"
            >
              <Plus className="w-4 h-4" />
              Tambah Guru
            </button>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-6 py-3.5">NIP / NUPTK</th>
                  <th className="px-6 py-3.5">Nama Lengkap</th>
                  <th className="px-6 py-3.5">Jabatan / Akun</th>
                  <th className="px-6 py-3.5">Kode Barcode</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                      Memuat data guru...
                    </td>
                  </tr>
                ) : teachers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                      Belum ada data guru.
                    </td>
                  </tr>
                ) : (
                  teachers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-700">{t.nip}</td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900">{t.full_name}</td>
                      <td className="px-6 py-3.5">
                        {t.account_role ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                            {ROLE_LABELS[t.account_role] || t.account_role} (@{t.account_username})
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Belum ditautkan</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                        {t.barcode_code || '-'}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            t.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {t.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right space-x-1 whitespace-nowrap">
                        {t.barcode_code && (
                          <button
                            type="button"
                            onClick={() =>
                              setBarcodePreview({
                                barcodeId: t.barcode_id,
                                code: t.barcode_code,
                                name: t.full_name,
                                identifier: t.nip,
                                ownerType: 'teacher'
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
                              onClick={() => openEdit(t)}
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                              title="Edit guru"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(t)}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Hapus guru"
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
                {editingId ? 'Edit Data Guru' : 'Tambah Data Guru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">NIP / NUPTK</label>
                <input
                  type="text"
                  required
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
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
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Tautkan Akun / Jabatan (Opsional)
                </label>
                <select
                  value={form.user_id}
                  onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Tidak Ditautkan --</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} (@{u.username} • {ROLE_LABELS[u.role]})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Status Guru Aktif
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

      <BarcodeModal
        item={barcodePreview}
        canManage={isAdmin}
        onClose={() => setBarcodePreview(null)}
        onRegenerate={handleRegenerate}
      />
    </Layout>
  );
}
