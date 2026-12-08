import { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { downloadSingleCardPdf, generateQrDataUrl } from '../services/barcodePdf';

export default function BarcodeModal({ item, onClose, onRegenerate, canManage }) {
  const [qrUrl, setQrUrl] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!item?.code) return;
    generateQrDataUrl(item.code).then(setQrUrl);
  }, [item?.code]);

  if (!item) return null;

  async function handleDownloadPdf() {
    setBusy(true);
    try {
      await downloadSingleCardPdf({
        name: item.name,
        identifier: item.identifier,
        label: item.ownerType === 'student' ? 'NIS' : 'NIP',
        subtitle: item.className ? `Kelas: ${item.className}` : 'Guru / Staf',
        code: item.code
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 bg-brand-800 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">Pratinjau Kartu Barcode</h3>
            <p className="text-xs text-blue-200">SDN Cimacan 2 – SIHADIR</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center">
          <div className="border-2 border-dashed border-slate-200 rounded-2xl p-4 bg-slate-50 mb-4">
            {qrUrl ? (
              <img src={qrUrl} alt={`Barcode ${item.code}`} className="w-52 h-52 mx-auto" />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-slate-400 text-sm">
                Memuat QR...
              </div>
            )}
          </div>

          <h4 className="text-lg font-bold text-slate-900">{item.name}</h4>
          <p className="text-sm text-slate-600 mt-0.5">
            {item.ownerType === 'student' ? 'NIS' : 'NIP'}: {item.identifier}
            {item.className ? ` • Kelas ${item.className}` : ''}
          </p>
          <span className="mt-2 px-3 py-1 rounded-lg bg-slate-100 font-mono text-sm font-semibold text-slate-800">
            {item.code}
          </span>

          <div className="mt-6 flex flex-wrap gap-3 w-full">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              Unduh Kartu PDF
            </button>
            {canManage && item.barcodeId && onRegenerate && (
              <button
                type="button"
                onClick={() => onRegenerate(item.barcodeId)}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-sm transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Buat Ulang
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
