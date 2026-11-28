import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../services/api.js';
import { toast } from 'react-toastify';

export default function VerifyEmail() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = /^[a-f0-9]{64}$/i.test(token || '');
  async function verify() {
    if (busy || !valid) return;
    setBusy(true); setError('');
    try {
      await api.get(`/api/v1/users/verify-email/${encodeURIComponent(token)}`);
      toast.success('Email verified successfully.');
      navigate('/login?verified=true', { replace: true });
    } catch (err) { setError(errorMessage(err, 'Unable to verify email. Please try again.')); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-r from-purple-500 to-blue-500">
    <section className="bg-white rounded-xl p-8 max-w-md text-center shadow-xl">
      <h1 className="text-2xl font-bold mb-4">Verify your email</h1>
      <p className="mb-4">{valid ? 'Confirm to activate your account.' : 'This verification link is invalid.'}</p>
      {error && <p role="alert" className="text-red-700 mb-4">{error}</p>}
      <button disabled={busy || !valid} className="bg-purple-600 text-white rounded-md px-4 py-2" onClick={verify}>{busy ? 'Verifying…' : 'Verify email'}</button>
      <div className="mt-4"><Link className="underline" to="/signup">Request another link</Link> · <Link className="underline" to="/login">Login</Link></div>
    </section>
  </main>;
}
