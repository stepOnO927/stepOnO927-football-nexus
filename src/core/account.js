// Email OTP and browser session. Only the public project key is embedded in the build.
(function (NX) {
  'use strict';
  const config = NX.PUBLIC_AUTH || {};
  const configured = Boolean(config.url && config.key) && typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
  const key = 'football-nexus:session:' + (configured ? location.pathname : '').replace(/index\.html$/, '') + ':' + config.url;
  const current = () => {
    if (!configured) return null;
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  };
  function remember(data) {
    if (!data.user?.id || !data.access_token || !data.refresh_token) throw new Error('登录服务未返回有效账号');
    const session = { user: data.user.id, email: data.user.email, access: data.access_token, refresh: data.refresh_token, expires: Date.now() + data.expires_in * 1000 };
    localStorage.setItem(key, JSON.stringify(session));
    return session;
  }

  async function request(path, options = {}) {
    if (navigator.onLine === false) throw Object.assign(new Error('当前离线'), { offline: true });
    let response;
    const headers = { apikey: config.key, ...options.headers };
    if (options.token) headers.Authorization = 'Bearer ' + options.token;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    try {
      response = await fetch(config.url + path, {
        method: options.method || 'GET', headers, cache: 'no-store',
        signal: AbortSignal.timeout(12000), body: JSON.stringify(options.body),
      });
    } catch (_) { throw Object.assign(new Error('连接云端失败'), { offline: true }); }
    const data = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error('云端请求失败'), {
      status: response.status, code: data?.error_code || data?.code,
      offline: response.status === 408 || response.status === 429 || response.status >= 500,
    });
    return data;
  }

  let refreshing;
  async function token(user, force = false) {
    const previous = current();
    if (!previous || previous.user !== user) throw new Error('请重新登录');
    if (!force && previous.expires > Date.now() + 60000) return previous.access;
    if (refreshing?.user !== user) {
      const refresh = async () => {
        const latest = current();
        if (!latest || latest.user !== user) throw new Error('请重新登录');
        if (latest.access !== previous.access) return latest.access;
        try {
          const data = await request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: latest.refresh } });
          if (current()?.refresh !== latest.refresh || data.user?.id !== user) throw new Error('登录会话已变更');
          return remember(data).access;
        } catch (error) {
          if ([400, 401, 403].includes(error.status) && current()?.refresh === latest.refresh) {
            localStorage.removeItem(key);
            window.dispatchEvent(new Event('nx-account-change'));
          }
          throw error;
        }
      };
      const promise = (navigator.locks ? navigator.locks.request(key, refresh) : refresh())
        .finally(() => { if (refreshing?.promise === promise) refreshing = null; });
      refreshing = { user, promise };
    }
    return refreshing.promise;
  }

  const cleanEmail = email => email.trim().toLowerCase();
  const sendCode = email => request('/auth/v1/otp', { method: 'POST', body: { email: cleanEmail(email), create_user: true } });
  async function verify(email, code) {
    return remember(await request('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: cleanEmail(email), token: code.trim() } }));
  }
  async function signOut() {
    const session = current();
    localStorage.removeItem(key);
    if (session) await request('/auth/v1/logout?scope=local', { method: 'POST', token: session.access }).catch(() => {});
  }
  async function saveRequest(user, query, options) {
    const call = async force => request('/rest/v1/football_nexus_saves' + query, { ...options, token: await token(user, force) });
    let result;
    try { result = await call(false); } catch (error) {
      if (error.status !== 401) throw error;
      result = await call(true);
    }
    if (current()?.user !== user) throw new Error('登录会话已变更');
    // A gateway can reply 200 with an HTML error page. Never acknowledge a write on that basis.
    if (!Array.isArray(result)) throw Object.assign(new Error('云存档返回无效，稍后重试'), { offline: true });
    return result;
  }

  NX.Account = { configured, current, sendCode, verify, signOut, saveRequest, scope: key };
})(globalThis.NX = globalThis.NX || {});
