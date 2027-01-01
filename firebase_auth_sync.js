/**
 * NCERTZero v5.2 — Firebase Google Sign-In & Firestore Cloud Sync
 * - Graceful offline fallback (never breaks offline PWA / APK)
 * - Google Sign-In (Popup with automatic Redirect fallback on mobile/TWA)
 * - Syncs BioScope, ChemScope, PhyScope progress + Pro status to Firestore users/{uid}
 */
(function () {
  const FB_SDK_VER = '10.14.1';
  const SYNC_META_KEY = 'ncertzero_cloud_sync_meta_v1';
  const PRO_KEY = 'ncert_atlas_pro_license_v1';
  const CLOUD_PRO_FLAG = 'ncertzero_cloud_pro_uid_v1';
  const USER_CACHE_KEY = 'ncertzero_auth_user_cache_v1';
  const SYNC_PREFIXES = [
    'ncertzero_',
    'bioscope_',
    'chemscope_',
    'physcope_',
    'bio_',
    'chem_',
    'phy_'
  ];
  const SYNC_EXCLUDE = new Set([
    SYNC_META_KEY,
    'ncert_atlas_device_id_v1',
    CLOUD_PRO_FLAG
  ]);

  let fbReady = false;
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  function readCachedUser() {
    try {
      const u = JSON.parse(localStorage.getItem(USER_CACHE_KEY) || 'null');
      return (u && u.uid) ? u : null;
    } catch (_) { return null; }
  }
  function saveCachedUser(user) {
    try {
      if (user && user.uid) {
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || '',
          photoURL: user.photoURL || ''
        }));
      } else {
        localStorage.removeItem(USER_CACHE_KEY);
      }
    } catch (_) {}
  }

  let currentUser = readCachedUser();
  let fbAuthResolved = false;
  let syncInProgress = false;

  function isConfigValid(cfg) {
    return Boolean(
      cfg &&
      typeof cfg.apiKey === 'string' && cfg.apiKey.trim().length > 10 &&
      typeof cfg.authDomain === 'string' && cfg.authDomain.trim().length > 4 &&
      typeof cfg.projectId === 'string' && cfg.projectId.trim().length > 2
    );
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector('script[src="' + src + '"]')) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  function collectLocalProgress() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || SYNC_EXCLUDE.has(k)) continue;
        if (SYNC_PREFIXES.some((p) => k.startsWith(p))) {
          const v = localStorage.getItem(k);
          if (v !== null && v.length < 180000) data[k] = v;
        }
      }
    } catch (_) {}
    return data;
  }

  function applyCloudProgress(cloudProgress) {
    if (!cloudProgress || typeof cloudProgress !== 'object') return false;
    let changed = false;
    try {
      Object.keys(cloudProgress).forEach((k) => {
        if (SYNC_EXCLUDE.has(k)) return;
        if (!SYNC_PREFIXES.some((p) => k.startsWith(p))) return;
        const incoming = cloudProgress[k];
        if (typeof incoming !== 'string') return;
        const existing = localStorage.getItem(k);
        if (existing !== incoming) {
          // Prefer longer JSON payload when merging progress sets so no solved items are lost
          if (!existing || incoming.length >= existing.length) {
            localStorage.setItem(k, incoming);
            changed = true;
          }
        }
      });
    } catch (_) {}
    return changed;
  }

  function unlockLocalProFromCloud(uid) {
    try {
      if (!window.AtlasLicense) return;
      if (window.AtlasLicense.isPro()) return;
      const devId = window.AtlasLicense.getDeviceId();
      if (typeof window.AtlasLicense.unlockWithCloudGrant === 'function') {
        window.AtlasLicense.unlockWithCloudGrant(uid);
      } else {
        localStorage.setItem(CLOUD_PRO_FLAG, uid);
      }
    } catch (_) {}
  }

  function getLastSyncText() {
    try {
      const m = JSON.parse(localStorage.getItem(SYNC_META_KEY) || 'null');
      if (!m || !m.at) return 'Not synced yet';
      const d = new Date(m.at);
      return 'Synced ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return 'Not synced yet';
    }
  }

  function setLastSyncNow() {
    try {
      localStorage.setItem(SYNC_META_KEY, JSON.stringify({ at: Date.now() }));
    } catch (_) {}
  }

  async function syncWithFirestore(showFeedback) {
    if (!fbDb || !currentUser || syncInProgress) return;
    if (!navigator.onLine) {
      if (showFeedback && typeof window.showToast === 'function') {
        window.showToast('Offline — will sync automatically when back online');
      }
      return;
    }
    syncInProgress = true;
    updateAccountUI();
    try {
      const docRef = fbDb.collection('users').doc(currentUser.uid);
      const snap = await docRef.get();
      const cloud = snap.exists ? snap.data() : {};

      // 1. Pull cloud progress & Pro status
      const localChanged = applyCloudProgress(cloud.progress || {});
      const localPro = Boolean(window.AtlasLicense && window.AtlasLicense.isPro());
      const cloudPro = Boolean(cloud.isPro);

      if (cloudPro && !localPro) {
        unlockLocalProFromCloud(currentUser.uid);
      }

      // 2. Push merged local progress & Pro status back to Firestore
      const mergedProgress = collectLocalProgress();
      const finalPro = localPro || cloudPro;
      await docRef.set(
        {
          email: currentUser.email || '',
          displayName: currentUser.displayName || '',
          photoURL: currentUser.photoURL || '',
          isPro: finalPro,
          deviceId: window.AtlasLicense ? window.AtlasLicense.getDeviceId() : '',
          progress: mergedProgress,
          updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
      );

      setLastSyncNow();
      if (localChanged && typeof window.refreshHubStats === 'function') {
        window.refreshHubStats();
      }
      if (showFeedback && typeof window.showToast === 'function') {
        window.showToast('Cloud progress synced!');
      }
    } catch (err) {
      console.warn('[NCERTZero Firebase Sync]', err);
      if (showFeedback && typeof window.showToast === 'function') {
        window.showToast('Sync error: ' + (err && err.message ? err.message : 'Check Firestore rules'));
      }
    } finally {
      syncInProgress = false;
      updateAccountUI();
    }
  }

  async function ensureFirebaseInit() {
    if (fbReady) return true;
    const cfg = window.NCERTZERO_FIREBASE_CONFIG;
    if (!isConfigValid(cfg)) return false;
    if (!navigator.onLine) return false;

    try {
      const base = 'https://www.gstatic.com/firebasejs/' + FB_SDK_VER;
      await loadScript(base + '/firebase-app-compat.js');
      await loadScript(base + '/firebase-auth-compat.js');
      await loadScript(base + '/firebase-firestore-compat.js');

      if (!window.firebase) return false;
      fbApp = window.firebase.apps && window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(cfg);
      fbAuth = window.firebase.auth();
      fbDb = window.firebase.firestore();
      // Lock LOCAL persistence so sign-in survives app close / PWA restart
      try {
        await fbAuth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);
      } catch (_) {}
      fbReady = true;

      // Handle redirect login completion on mobile/TWA before auth state settles
      try {
        const redir = await fbAuth.getRedirectResult();
        if (redir && redir.user) {
          currentUser = redir.user;
          saveCachedUser(redir.user);
          updateAccountUI();
        }
      } catch (_) {}

      fbAuth.onAuthStateChanged((user) => {
        fbAuthResolved = true;
        if (user) {
          currentUser = user;
          saveCachedUser(user);
          updateAccountUI();
          syncWithFirestore(false);
        } else {
          currentUser = null;
          saveCachedUser(null);
          updateAccountUI();
        }
      });
      return true;
    } catch (err) {
      console.warn('[NCERTZero Firebase Init]', err);
      return false;
    }
  }

  async function signInWithGoogle() {
    const cfg = window.NCERTZERO_FIREBASE_CONFIG;
    if (!isConfigValid(cfg)) {
      openAccountModal(true);
      return;
    }
    if (!navigator.onLine) {
      if (typeof window.showToast === 'function') window.showToast('Connect to the internet to sign in with Google');
      return;
    }
    const ok = await ensureFirebaseInit();
    if (!ok || !fbAuth) {
      if (typeof window.showToast === 'function') window.showToast('Could not load Firebase SDK');
      return;
    }
    try {
      await fbAuth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);
    } catch (_) {}
    const provider = new window.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const cred = await fbAuth.signInWithPopup(provider);
      if (cred && cred.user) {
        currentUser = cred.user;
        saveCachedUser(cred.user);
        updateAccountUI();
      }
      closeAccountModal();
      if (typeof window.showToast === 'function') window.showToast('Signed in with Google!');
    } catch (err) {
      if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
        await fbAuth.signInWithRedirect(provider);
      } else if (err && err.code !== 'auth/popup-closed-by-user') {
        const msg = err.code === 'auth/unauthorized-domain'
          ? 'Add this domain in Firebase Console -> Auth -> Authorized domains'
          : (err.message || 'Sign-in failed');
        if (typeof window.showToast === 'function') window.showToast(msg);
      }
    }
  }

  async function signOutGoogle() {
    try {
      if (fbAuth) await fbAuth.signOut();
    } catch (_) {}
    currentUser = null;
    saveCachedUser(null);
    closeAccountModal();
    updateAccountUI();
    if (typeof window.showToast === 'function') window.showToast('Signed out');
  }

  function ensureAccountModalDOM() {
    if (document.getElementById('nz-auth-modal')) return;
    const wrap = document.createElement('div');
    wrap.id = 'nz-auth-modal';
    wrap.className = 'hidden fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4';
    wrap.innerHTML = `
      <div class="nz-modal-card surface-card rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-xl surface-subtle flex items-center justify-center">
              <svg class="w-4 h-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 01-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 01-10.67-3.76H1.39v3.09A12 12 0 0012 24z"/><path fill="#FBBC05" d="M5.39 14.33a7.2 7.2 0 010-4.66V6.58H1.39a12 12 0 000 10.84l4-3.09z"/><path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 001.39 6.58l4 3.09A7.16 7.16 0 0112 4.75z"/></svg>
            </span>
            <div>
              <h3 class="text-sm font-bold font-display">Google Account &amp; Cloud Sync</h3>
              <p class="text-[11px] text-muted">Sync progress &amp; Pro across devices</p>
            </div>
          </div>
          <button type="button" id="nz-auth-close" class="w-8 h-8 rounded-xl surface-subtle flex items-center justify-center text-muted hover:opacity-80 cursor-pointer" aria-label="Close">&times;</button>
        </div>

        <div id="nz-auth-body" class="space-y-3"></div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || e.target.closest('#nz-auth-close')) closeAccountModal();
    });
  }

  function openAccountModal(needsConfig) {
    ensureAccountModalDOM();
    const modal = document.getElementById('nz-auth-modal');
    const body = document.getElementById('nz-auth-body');
    const cfgOk = isConfigValid(window.NCERTZERO_FIREBASE_CONFIG);

    if (!cfgOk || needsConfig) {
      body.innerHTML = `
        <div class="p-3.5 rounded-2xl surface-subtle space-y-2 text-xs leading-relaxed">
          <div class="font-bold text-amber-500">Firebase Config Not Added Yet</div>
          <p class="text-muted">Open <code class="px-1.5 py-0.5 rounded bg-black/15 dark:bg-white/10 font-mono text-[11px]">firebase_config.js</code> in your NCERTZero folder and paste your Firebase Web App config keys.</p>
          <p class="text-muted">See <code class="px-1.5 py-0.5 rounded bg-black/15 dark:bg-white/10 font-mono text-[11px]">FIREBASE_SETUP_GUIDE.txt</code> inside the ZIP for step-by-step instructions.</p>
        </div>
        <button type="button" id="nz-auth-ok-btn" class="w-full py-2.5 rounded-xl accent-bg text-slate-950 text-xs font-bold cursor-pointer">Got it</button>
      `;
      body.querySelector('#nz-auth-ok-btn').addEventListener('click', closeAccountModal);
    } else if (currentUser) {
      const pic = currentUser.photoURL
        ? `<img src="${currentUser.photoURL}" alt="" class="w-11 h-11 rounded-2xl object-cover border border-white/10 shrink-0" referrerpolicy="no-referrer" />`
        : `<div class="w-11 h-11 rounded-2xl accent-soft flex items-center justify-center font-bold text-sm shrink-0">${(currentUser.displayName || 'U')[0].toUpperCase()}</div>`;
      body.innerHTML = `
        <div class="p-3.5 rounded-2xl surface-subtle flex items-center gap-3">
          ${pic}
          <div class="min-w-0">
            <div class="text-sm font-bold truncate">${currentUser.displayName || 'Student'}</div>
            <div class="text-[11px] text-muted truncate">${currentUser.email || ''}</div>
            <div class="text-[10px] text-emerald-500 font-semibold mt-0.5">${syncInProgress ? 'Syncing...' : getLastSyncText()}</div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" id="nz-btn-sync-now" class="py-2.5 rounded-xl accent-bg text-slate-950 text-xs font-bold cursor-pointer active:scale-95 transition">Sync Now</button>
          <button type="button" id="nz-btn-signout" class="py-2.5 rounded-xl surface-subtle text-rose-500 text-xs font-bold cursor-pointer active:scale-95 transition">Sign Out</button>
        </div>
      `;
      body.querySelector('#nz-btn-sync-now').addEventListener('click', () => syncWithFirestore(true));
      body.querySelector('#nz-btn-signout').addEventListener('click', signOutGoogle);
    } else {
      body.innerHTML = `
        <p class="text-xs text-muted leading-relaxed">Sign in with Google to automatically back up your solved PYQs, revised chapters, streak, and Pro status across devices.</p>
        <button type="button" id="nz-btn-google-go" class="w-full py-2.5 px-4 rounded-xl bg-white text-slate-900 border border-slate-200 hover:bg-slate-50 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition shadow-xs">
          <svg class="w-4 h-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 01-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 01-10.67-3.76H1.39v3.09A12 12 0 0012 24z"/><path fill="#FBBC05" d="M5.39 14.33a7.2 7.2 0 010-4.66V6.58H1.39a12 12 0 000 10.84l4-3.09z"/><path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 001.39 6.58l4 3.09A7.16 7.16 0 0112 4.75z"/></svg>
          <span>Continue with Google</span>
        </button>
      `;
      body.querySelector('#nz-btn-google-go').addEventListener('click', signInWithGoogle);
    }

    modal.classList.remove('hidden');
  }

  function closeAccountModal() {
    const modal = document.getElementById('nz-auth-modal');
    if (modal) modal.classList.add('hidden');
  }

  function updateAccountUI() {
    const btn = document.getElementById('nz-google-auth-btn');
    if (!btn) return;
    if (currentUser) {
      const first = (currentUser.displayName || 'Account').split(' ')[0];
      const avatar = currentUser.photoURL
        ? `<img src="${currentUser.photoURL}" alt="" class="w-5 h-5 rounded-full object-cover" referrerpolicy="no-referrer" />`
        : `<span class="w-5 h-5 rounded-full accent-bg text-slate-950 text-[10px] font-bold flex items-center justify-center">${first[0].toUpperCase()}</span>`;
      btn.innerHTML = `${avatar}<span class="hidden sm:inline max-w-[78px] truncate">${first}</span>${syncInProgress ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>' : '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>'}`;
      btn.title = currentUser.email || 'Google Account';
    } else {
      btn.innerHTML = `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 01-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 01-10.67-3.76H1.39v3.09A12 12 0 0012 24z"/><path fill="#FBBC05" d="M5.39 14.33a7.2 7.2 0 010-4.66V6.58H1.39a12 12 0 000 10.84l4-3.09z"/><path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 001.39 6.58l4 3.09A7.16 7.16 0 0112 4.75z"/></svg><span>Sign in</span>`;
      btn.title = 'Sign in with Google & Sync';
    }
  }

  window.NCERTZeroAuth = {
    openModal: () => openAccountModal(false),
    signIn: signInWithGoogle,
    signOut: signOutGoogle,
    syncNow: () => syncWithFirestore(true),
    getUser: () => currentUser
  };

  document.addEventListener('DOMContentLoaded', () => {
    updateAccountUI();
    ensureFirebaseInit();
    window.addEventListener('online', () => {
      ensureFirebaseInit().then((ok) => {
        if (ok && currentUser && fbAuth && fbAuth.currentUser) syncWithFirestore(false);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (!fbReady) ensureFirebaseInit();
        else if (currentUser && fbAuth && fbAuth.currentUser) syncWithFirestore(false);
      }
    });
  });
})();
