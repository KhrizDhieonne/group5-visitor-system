// web/js/auth.js - token storage for the dashboard (load BEFORE api.js)
const Auth = (() => {
  const K = 'g5_token', U = 'g5_user';
  return {
    token: () => sessionStorage.getItem(K),
    user: () => { try { return JSON.parse(sessionStorage.getItem(U)); } catch { return null; } },
    save(res) { sessionStorage.setItem(K, res.token); sessionStorage.setItem(U, JSON.stringify(res.user)); },
    clear() { sessionStorage.removeItem(K); sessionStorage.removeItem(U); },
    // Call at the top of protected pages; sends the person to login if there is no token.
    guard() { if (!this.token()) { location.replace('login.html'); return false; } return true; },
    logout() { this.clear(); location.replace('login.html'); },
  };
})();
