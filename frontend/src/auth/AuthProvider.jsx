import { useEffect, useState, useCallback } from 'react';
import { AuthContext } from './context.js';
import api, { endSession, errorMessage } from '../services/api.js';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const clear = useCallback(() => { setUser(null); setStatus('guest'); setError(''); }, []);
  const acceptUser = useCallback(value => { setUser(value); setStatus('authenticated'); setError(''); }, []);
  const updateUser = useCallback(value => { setUser(previous => previous?._id === value?._id ? value : previous); }, []);
  const restore = useCallback(async signal => {
    setStatus('loading'); setError('');
    try {
      const response = await api.get('/api/v1/users/profile', { signal });
      if (!signal?.aborted) acceptUser(response.data.data);
    } catch (err) {
      if (signal?.aborted) return;
      if (err.response?.status === 401) clear();
      else { setStatus('error'); setError(errorMessage(err, 'Could not connect to the server.')); }
    }
  }, [acceptUser, clear]);
  useEffect(() => {
    // Remove legacy JavaScript-readable tokens and cached personal data.
    try { localStorage.removeItem('token'); localStorage.removeItem('user'); } catch { /* Storage may be disabled. */ }
    const controller = new AbortController();
    window.addEventListener('lifediary:session-expired', clear);
    restore(controller.signal);
    return () => { controller.abort(); window.removeEventListener('lifediary:session-expired', clear); };
  }, [restore, clear]);
  async function logout() { await endSession(); clear(); }
  return <AuthContext.Provider value={{ user, status, error, restore, acceptUser, updateUser, clear, logout }}>{children}</AuthContext.Provider>;
}
