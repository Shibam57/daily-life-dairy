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
