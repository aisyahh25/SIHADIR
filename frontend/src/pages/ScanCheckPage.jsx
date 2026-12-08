import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, AlertCircle, Search } from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../services/api';

export default function ScanCheckPage() {
  const scannerRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function verifyCode(code) {
    const clean = String(code || '').trim();
    if (!clean) return;
    setError('');
    try {
      const res = await apiRequest(`/barcodes/verify/${encodeURIComponent(clean)}`);
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(err.message);
    }
  }

  async function startCamera() {
    setError('');
    try {
      const html5Qr = new Html5Qrcode('sihadir-qr-reader');
      scannerRef.current = html5Qr;
      setScanning(true);
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          setManualCode(decodedText);
          verifyCode(decodedText);
        },
        () => {}
      );
    } catch (err) {
      setScanning(false);
      setError('Kamera tidak dapat diakses. Anda tetap dapat menguji kode secara manual.');
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore cleanup error
      }
      scannerRef.current = null;
    }
    setScanning(false);
  }

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <Layout
      title="Pemindaian & Verifikasi Barcode"
      subtitle="Integrasi html5-qrcode untuk uji baca kartu siswa/guru (siap rekam absensi Sprint 4)"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Kamera Scanner (`html5-qrcode`)</h2>
            {!scanning ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
              >
                <Camera className="w-4 h-4" />
                Aktifkan Kamera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
              >
                <CameraOff className="w-4 h-4" />
                Hentikan Kamera
              </button>
            )}
          </div>

          <div
            id="sihadir-qr-reader"
            className="w-full min-h-[260px] rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center overflow-hidden"
          >
            {!scanning && <p className="text-sm text-slate-400">Kamera belum diaktifkan</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyCode(manualCode);
            }}
            className="pt-2 flex gap-2"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Atau ketik kode barcode: SISWA-20260101"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
            >
              <Search className="w-4 h-4" />
              Cek Kode
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Hasil Verifikasi Barcode</h2>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-3 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Barcode Valid & Aktif</span>
              </div>
              <p className="text-lg font-extrabold text-slate-900">{result.owner_name}</p>
              <p className="text-sm text-slate-700">
                Kategori: <strong>{result.owner_type === 'student' ? 'Siswa' : 'Guru'}</strong> •{' '}
                {result.owner_type === 'student' ? 'NIS' : 'NIP'}: <strong>{result.owner_identifier}</strong>
              </p>
              {result.class_name && (
                <p className="text-sm text-slate-700">
                  Kelas: <strong>{result.class_name}</strong>
                </p>
              )}
              <p className="text-xs font-mono text-slate-500 pt-1">Kode: {result.code}</p>
            </div>
          ) : (
            !error && (
              <div className="p-8 rounded-xl bg-slate-50 border border-slate-200 text-center text-sm text-slate-500">
                Arahkan QR Code ke kamera atau masukkan kode seperti <code>SISWA-20260101</code> untuk menguji verifikasi.
              </div>
            )
          )}
        </div>
      </div>
    </Layout>
  );
}
