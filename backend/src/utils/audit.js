export async function recordAuditLog(
  executor,
  { userId = null, action, tableName, recordId = null, oldValues = null, newValues = null }
) {
  try {
    await executor.query(
      `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        userId,
        action,
        tableName,
        recordId,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null
      ]
    );
  } catch (err) {
    // Jangan menggagalkan operasi utama hanya karena pencatatan audit sekunder gagal
    console.error('Audit log error:', err.message);
  }
}
