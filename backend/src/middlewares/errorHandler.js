export function errorHandler(err, req, res, _next) {
  const msg = String(err?.message || '');

  if (err?.code === 'ER_DUP_ENTRY' || msg.includes('UNIQUE constraint failed')) {
    return res.status(409).json({
      success: false,
      message: 'Data duplikat terdeteksi. Periksa kembali NIS, NIP, Username, atau Nama Kelas.'
    });
  }

  if (err?.code === 'ER_ROW_IS_REFERENCED_2' || msg.includes('FOREIGN KEY constraint failed')) {
    return res.status(409).json({
      success: false,
      message: 'Data tidak dapat dihapus atau disimpan karena keterkaitan referensi entitas lain.'
    });
  }

  if (err?.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      success: false,
      message: 'Referensi data (relasi kelas/guru/user) tidak ditemukan.'
    });
  }

  if (err?.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: `Gagal mengunggah file: ${err.message}`
    });
  }

  console.error('Unhandled error:', err);
  return res.status(err.statusCode || 500).json({
    success: false,
    message: err.statusCode ? err.message : 'Terjadi kesalahan pada server.'
  });
}
