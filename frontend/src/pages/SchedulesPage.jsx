import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DAYS = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
const INITIAL_FORM = { class_id: '', day_of_week: 'senin', start_time: '07:00', late_threshold: '07:15' };

export default function SchedulesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [schedules, setSchedules] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadData() {
    setLoading(true);
    try {
      const [scRes, clRes] = await Promise.all([apiRequest('/schedules'), apiRequest('/classes')]);
      setSchedules(scRes.data);
      setClasses(clRes.data);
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

  function openEdit(sc) {
    setEditingId(sc.id);
    setForm({
      class_id: sc.class_id ? String(sc.class_id) : '',
      day_of_week: sc.day_of_week,
      start_time: String(sc.start_time).slice(0, 5),
      late_threshold: String(sc.late_threshold).slice(0, 5)
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    const body = {
      class_id: form.class_id ? Number(form.class_id) : null,
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      late_threshold: form.late_threshold
    };
    try {
      if (editingId) {
        await apiRequest(`/schedules/${editingId}`, { method: 'PUT', body });
        setFeedback({ type: 'success', text: 'Jadwal operasional diperbarui.' });
      } else {
        await apiRequest('/schedules', { method: 'POST', body });
        setFeedback({ type: 'success', text: 'Jadwal operasional ditambahkan.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleDelete(sc) {
    if (!window.confirm(`Hapus jadwal hari ${sc.day_of_week}?`)) return;
    try {
      await apiRequest(`/schedules/${sc.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: 'Jadwal dihapus.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  return (
    <Layout title="Jadwal Operasional Harian" subtitle="Pengaturan jam masuk dan batas keterlambatan sekolah/kelas">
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
              Tambah Jadwal
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-6 py-3.5">Hari</th>
                  <th className="px-6 py-3.5">Cakupan Kelas</th>
                  <th className="px-6 py-3.5">Jam Masuk</th>
                  <th className="px-6 py-3.5">Batas Keterlambatan</th>
                  {isAdmin && <th className="px-6 py-3.5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                      Memuat jadwal...
                    </td>
                  </tr>
                ) : schedules.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                      Belum ada jadwal operasional.
                    </td>
                  </tr>
                ) : (
                  schedules.map((sc) => (
                    <tr key={sc.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 font-semibold capitalize text-slate-900">{sc.day_of_week}</td>
                      <td className="px-6 py-3.5">
                        {sc.class_name ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                            Kelas {sc.class_name}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            Semua Kelas (Umum)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-slate-700">{String(sc.start_time).slice(0, 5)}</td>
                      <td className="px-6 py-3.5 font-mono text-amber-700 font-semibold">
                        {String(sc.late_threshold).slice(0, 5)}
                      </td>
                      {isAdmin && (
                        <td className="px-6 py-3.5 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEdit(sc)}
                            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(sc)}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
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
                {editingId ? 'Edit Jadwal Operasional' : 'Tambah Jadwal Operasional'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Hari</label>
                <select
                  value={form.day_of_week}
                  onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white capitalize"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Kelas (Kosongkan untuk Umum)</label>
                <select
                  value={form.class_id}
                  onChange={(e) => setForm({ ...form, class_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">Semua Kelas (Umum)</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Jam Masuk</label>
                  <input
                    type="time"
                    required
                    value={form.start_time}
                    onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Batas Telat</label>
                  <input
                    type="time"
                    required
                    value={form.late_threshold}
                    onChange={(e) => setForm({ ...form, late_threshold: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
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
