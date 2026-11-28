import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { useAuth } from './context.js';
export default function RequireAuth() {
  const { status, error, restore } = useAuth();
  const location = useLocation();
  const context = useOutletContext();
  if (status === 'loading') return <p role="status" className="p-10 text-center">Checking your session…</p>;
  if (status === 'error') return <div className="p-10 text-center" role="alert">{error} <button className="underline" onClick={() => restore()}>Retry</button></div>;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet context={context} />;
}
