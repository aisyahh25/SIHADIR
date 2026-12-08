import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export const ROLE_LABELS = {
  admin: 'Admin / Tata Usaha',
  petugas: 'Petugas Absensi',
  wali_kelas: 'Guru / Wali Kelas',
  guru_bk: 'Guru BK',
  kepsek: 'Kepala Sekolah'
};

export const ROLE_HOME = {
  admin: '/admin/dashboard',
  petugas: '/petugas/dashboard',
  wali_kelas: '/wali-kelas/dashboard',
  guru_bk: '/guru-bk/dashboard',
  kepsek: '/kepsek/dashboard'
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    apiRequest('/auth/me')
      .then((res) => {
        setUser(res.data);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  async function login(username, password) {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: { username, password }
    });
    setStoredToken(res.data.token);
    setUser(res.data.user);
    return res.data;
  }

  async function logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Abaikan error network saat logout
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
