import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AccountOverlay } from './components/AccountOverlay';
import { auth, googleProvider } from './firebase';
import {
  type AccountProfile,
  ensureUserAccount,
  readLocalSave,
  syncGameSave,
  updateAccountDisplayName,
} from './services/accountService';
import { type ElementArenaSave, formatAuthError, sanitizeSave } from './utils/saveData';

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const currentUserRef = useRef<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [gameState, setGameState] = useState<string>('char');
  const [currentSave, setCurrentSave] = useState<ElementArenaSave>(() => readLocalSave());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const pushSaveToGame = useCallback((save: ElementArenaSave) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'ea:applySave', data: sanitizeSave(save) }, window.location.origin);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      currentUserRef.current = user;
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      setBusy(true);
      try {
        const syncedProfile = await ensureUserAccount(user, readLocalSave());
        if (currentUserRef.current?.uid === user.uid) {
          setProfile(syncedProfile);
          setCurrentSave(syncedProfile.save);
          pushSaveToGame(syncedProfile.save);
        }
      } catch (err) {
        console.error('Account sync failed:', err);
        setError('Hesap verileri yüklenemedi. Lütfen tekrar deneyin.');
      } finally {
        setBusy(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [pushSaveToGame]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as { type?: string; state?: string; data?: unknown } | null;
      if (!payload || typeof payload !== 'object') return;

      if (payload.type === 'ea:ready') {
        if (typeof payload.state === 'string') {
          setGameState(payload.state);
        }
        if (payload.data) {
          const clean = sanitizeSave(payload.data);
          setCurrentSave(clean);
        }
        if (profile) {
          pushSaveToGame(profile.save);
        }
        return;
      }

      if (payload.type === 'ea:state' && typeof payload.state === 'string') {
        setGameState(payload.state);
        return;
      }

      if (payload.type === 'ea:save' && payload.data) {
        const clean = sanitizeSave(payload.data);
        setCurrentSave(clean);
        const uid = currentUserRef.current?.uid;
        if (uid) {
          void syncGameSave(uid, clean)
            .then((saved) => {
              setProfile((prev) => (prev && prev.uid === uid ? { ...prev, save: saved } : prev));
            })
            .catch((err) => {
              console.error('Cloud save failed:', err);
            });
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [profile, pushSaveToGame]);

  const handleSignIn = useCallback(async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setNotice('Hesabın bağlandı ve ilerlemen eşitlendi.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signOut(auth);
      setProfile(null);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }, []);

  const handleSaveDisplayName = useCallback(
    async (name: string): Promise<boolean> => {
      const uid = currentUserRef.current?.uid;
      if (!uid) return false;
      setError(null);
      setNotice(null);
      setBusy(true);
      try {
        const savedName = await updateAccountDisplayName(uid, name);
        setProfile((prev) => (prev && prev.uid === uid ? { ...prev, displayName: savedName } : prev));
        setNotice('Oyuncu adı güncellendi.');
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Oyuncu adı kaydedilemedi.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  return (
    <main className="fixed inset-0 h-full w-full overflow-hidden bg-[#1b1533]">
      <iframe
        ref={iframeRef}
        src="/element-arena.html"
        title="Element Arena"
        className="h-full w-full border-0"
        allow="autoplay; fullscreen"
      />
      <AccountOverlay
        visible={gameState !== 'play'}
        authReady={authReady}
        profile={profile}
        currentSave={currentSave}
        busy={busy}
        error={error}
        notice={notice}
        onClearMessages={() => {
          setError(null);
          setNotice(null);
        }}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSaveDisplayName={handleSaveDisplayName}
      />
    </main>
  );
}
