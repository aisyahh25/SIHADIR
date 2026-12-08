import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Printer, X } from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../services/api';
import { downloadClassCardsPdf } from '../services/barcodePdf';
import { useAuth } from '../context/AuthContext';

const INITIAL_FORM = { class_name: '', grade_level: 1, homeroom_teacher_id: '' };

export default function ClassesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadData() {
    setLoading(true);
    try {
      const cRes = await apiRequest('/classes');
      setClasses(cRes.data);
      if (isAdmin) {
        const tRes = await apiRequest('/teachers');
        setTeachers(tRes.data);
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

  function openEdit(c) {
    setEditingId(c.id);
    setForm({
      class_name: c.class_name,
      grade_level: Number(c.grade_level),
      homeroom_teacher_id: c.homeroom_teacher_id ? String(c.homeroom_teacher_id) : ''
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    const body = {
      class_name: form.class_name,
      grade_level: Number(form.grade_level),
      homeroom_teacher_id: form.homeroom_teacher_id ? Number(form.homeroom_teacher_id) : null
    };
    try {
      if (editingId) {
        await apiRequest(`/classes/${editingId}`, { method: 'PUT', body });
        setFeedback({ type: 'success', text: 'Data kelas berhasil diperbarui.' });
      } else {
        await apiRequest('/classes', { method: 'POST', body });
        setFeedback({ type: 'success', text: 'Data kelas berhasil ditambahkan.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleDelete(c) {
    if (!window.confirm(`Hapus kelas "${c.class_name}"?`)) return;
    try {
      await apiRequest(`/classes/${c.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: 'Kelas berhasil dihapus.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handlePrintClass(c) {
    try {
      const res = await apiRequest(`/barcodes/print-class/${c.id}`);
      if (!res.data.cards.length) {
        setFeedback({ type: 'error', text: `Belum ada siswa aktif ber-barcode di kelas ${c.class_name}.` });
        return;
      }
      await downloadClassCardsPdf(res.data.classInfo, res.data.cards);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  return (
    <Layout title="Data Master Kelas" subtitle="Kelola kelas tingkat 1–6 SD dan penugasan wali kelas">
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

        {isAdmin && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm"
            >
              <Plus className="w-4 h-4" />
              Tambah Kelas
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <div className="col-span-full py-10 text-center text-slate-400">Memuat data kelas...</div>
          ) : classes.length === 0 ? (
            <div className="col-span-full py-10 text-center text-slate-400">Belum ada data kelas.</div>
          ) : (
            classes.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                      Tingkat {c.grade_level}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{c.student_count} siswa aktif</span>
                  </div>
                  <h3 className="text-2xl font-extrabold text-slate-900 mt-3">Kelas {c.class_name}</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Wali Kelas: <span className="font-semibold">{c.homeroom_teacher_name || 'Belum ditentukan'}</span>
                  </p>
                </div>

                {isAdmin && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handlePrintClass(c)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Cetak PDF
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                        title="Edit kelas"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                        title="Hapus kelas"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Data Kelas' : 'Tambah Data Kelas'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Kelas</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 1A, 6B"
                  value={form.class_name}
                  onChange={(e) => setForm({ ...form, class_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Tingkat (1 – 6)</label>
                <select
                  value={form.grade_level}
                  onChange={(e) => setForm({ ...form, grade_level: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {[1, 2, 3, 4, 5, 6].map((g) => (
                    <option key={g} value={g}>
                      Kelas {g} SD
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Wali Kelas (Opsional)</label>
                <select
                  value={form.homeroom_teacher_id}
                  onChange={(e) => setForm({ ...form, homeroom_teacher_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Belum Ditentukan --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.nip})
                    </option>
                  ))}
                </select>
              </div>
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
    </Layout>
  );
}
