// Coalesce concurrent refresh requests, including late responses from the old session.
export function createSessionRefresh(refresh) {
  let pending = null;
  let version = 0;
  return {
    get version() { return version; },
    async renew(requestVersion) {
      if (pending) return pending;
      if (requestVersion !== version) return;
      pending = Promise.resolve().then(refresh).then(() => { version += 1; }).finally(() => { pending = null; });
      return pending;
    },
    async settle() { if (pending) await pending.catch(() => {}); },
  };
}

// Do not accept a login response until its cookie-authenticated profile request
// succeeds. The login JSON alone does not prove that the browser saved cookies.
export async function confirmSession(client, credentials) {
  const login = await client.post('/api/v1/users/login', credentials);
  let profile;
  try { profile = await client.get('/api/v1/users/profile'); }
  catch (error) {
    if (error.response?.status === 401) throw new Error('Login accepted, but the browser session was not established. Open LifeDiary on its main application URL and try again.');
    throw error;
  }
  const user = profile.data?.data;
  if (!user?._id || user._id !== login.data?.data?.user?._id) throw new Error('Session could not be confirmed. Please log in again.');
  return user;
}
