import { useEffect, useRef, useState } from 'react';
import { LogOut, User as UserIcon, X } from 'lucide-react';
import type { AccountProfile } from '../services/accountService';
import { DISPLAY_NAME_MAX, type ElementArenaSave, validateDisplayName } from '../utils/saveData';

interface AccountOverlayProps {
  visible: boolean;
  authReady: boolean;
  profile: AccountProfile | null;
  currentSave: ElementArenaSave;
  busy: boolean;
  error: string | null;
  notice: string | null;
  onClearMessages: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveDisplayName: (name: string) => Promise<boolean>;
}

export function AccountOverlay({
  visible,
  authReady,
  profile,
  currentSave,
  busy,
  error,
  notice,
  onClearMessages,
  onSignIn,
  onSignOut,
  onSaveDisplayName,
}: AccountOverlayProps) {
  const [open, setOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (profile) {
      setNameInput(profile.displayName);
    }
  }, [profile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!visible && !open) return null;

  const handleToggle = () => {
    setLocalError(null);
    onClearMessages();
    setOpen((prev) => !prev);
  };

  const handleSubmitName = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    onClearMessages();
    const checked = validateDisplayName(nameInput);
    if (!checked.valid) {
      setLocalError(checked.error || 'Geçersiz oyuncu adı.');
      return;
    }
    const ok = await onSaveDisplayName(checked.value);
    if (ok) {
      setNameInput(checked.value);
    }
  };

  const totalWins = currentSave.w[0] + currentSave.w[1] + currentSave.w[2] + currentSave.w[3];

  return (
    <>
      {visible && (
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={open}
          aria-controls="ea-account-modal"
          className={`fixed left-3 top-3 z-40 flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-2 text-base font-bold transition-colors ${
            profile
              ? 'border-[#6d55b0] bg-[#171126e8] text-[#f2ecff] hover:border-[#ffe08a]'
              : 'border-[#e6b04a] bg-[#e6b04a] text-[#1d1206] hover:bg-[#f0bf62]'
          }`}
          style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))' }}
        >
          <UserIcon className="h-4 w-4 shrink-0" />
          <span className="max-w-[160px] truncate">
            {!authReady ? 'Hesap...' : profile ? profile.displayName : 'Hesap Aç / Giriş Yap'}
          </span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0919]/75 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            id="ea-account-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ea-account-title"
            className="w-full max-w-[360px] rounded-[14px] border border-[#6d55b0] bg-[#171126f2] p-[18px] text-[#f2ecff] shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="ea-account-title" className="text-2xl font-bold leading-none">
                {profile ? 'Hesabım' : 'Hesap Aç / Giriş Yap'}
              </h2>
              <button
                type="button"
                aria-label="Hesap penceresini kapat"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#4a3b73] bg-[#2a2142] text-[#f2ecff] hover:border-[#ffe08a]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!profile ? (
              <div className="flex flex-col gap-3">
                <p className="text-base font-medium leading-snug text-[#f2ecff]/85">
                  Hesabını açarak galibiyetlerini, rekorlarını ve açtığın kılıçları hesabında
                  güvenle sakla.
                </p>

                <button
                  type="button"
                  disabled={busy || !authReady}
                  onClick={() => void onSignIn()}
                  className="w-full cursor-pointer rounded-lg border-2 border-[#e6b04a] bg-[#e6b04a] px-4 py-2.5 text-center text-lg font-bold text-[#1d1206] hover:bg-[#f0bf62] disabled:cursor-default disabled:opacity-50"
                >
                  {busy ? 'Bağlanıyor...' : 'Google ile Hesap Aç / Giriş Yap'}
                </button>

                <p className="text-sm font-medium text-[#f2ecff]/65">
                  İlk kez giriş yaptığında hesabın otomatik olarak oluşturulur.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <form onSubmit={(e) => void handleSubmitName(e)} className="flex flex-col gap-2">
                  <label htmlFor="ea-display-name" className="text-sm font-bold text-[#f2ecff]/85">
                    Oyuncu Adı
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="ea-display-name"
                      type="text"
                      value={nameInput}
                      maxLength={DISPLAY_NAME_MAX}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="h-10 min-w-0 flex-1 rounded-md border border-[#4a3b73] bg-[#2a2142] px-3 text-base font-medium text-[#f2ecff] outline-none focus:border-[#ffe08a]"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-10 shrink-0 cursor-pointer rounded-md border-2 border-[#e6b04a] bg-[#e6b04a] px-3 text-base font-bold text-[#1d1206] disabled:opacity-50"
                    >
                      Kaydet
                    </button>
                  </div>
                </form>

                {profile.email && (
                  <div className="rounded-lg border border-[#4a3b73] bg-[#2a2142]/70 px-3 py-2 text-sm">
                    <span className="block font-bold text-[#f2ecff]/70">E-posta</span>
                    <span className="block truncate font-medium">{profile.email}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg border border-[#4a3b73] bg-[#2a2142]/60 px-3 py-2">
                    <span className="block text-[#f2ecff]/70">En Yüksek Skor</span>
                    <strong className="text-lg font-bold text-[#ffe08a]">{currentSave.hs}</strong>
                  </div>
                  <div className="rounded-lg border border-[#4a3b73] bg-[#2a2142]/60 px-3 py-2">
                    <span className="block text-[#f2ecff]/70">Rekor Kat</span>
                    <strong className="text-lg font-bold text-[#ffe08a]">{currentSave.best}</strong>
                  </div>
                  <div className="rounded-lg border border-[#4a3b73] bg-[#2a2142]/60 px-3 py-2">
                    <span className="block text-[#f2ecff]/70">Toplam Galibiyet</span>
                    <strong className="text-lg font-bold">{totalWins}</strong>
                  </div>
                  <div className="rounded-lg border border-[#4a3b73] bg-[#2a2142]/60 px-3 py-2">
                    <span className="block text-[#f2ecff]/70">Şampiyonluk</span>
                    <strong className="text-lg font-bold">{currentSave.champ}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void onSignOut().then(() => setOpen(false));
                  }}
                  className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-[#4a3b73] bg-[#2a2142] px-3 py-2 text-base font-bold text-[#f2ecff] hover:border-[#e8455a] disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Çıkış Yap</span>
                </button>
              </div>
            )}

            {(localError || error) && (
              <p
                role="alert"
                className="mt-3 rounded-md border border-[#e8455a]/70 bg-[#e8455a]/15 px-3 py-2 text-sm font-medium text-[#ff9aa8]"
              >
                {localError || error}
              </p>
            )}
            {notice && !localError && !error && (
              <p
                role="status"
                className="mt-3 rounded-md border border-[#7dffb2]/50 bg-[#7dffb2]/10 px-3 py-2 text-sm font-medium text-[#7dffb2]"
              >
                {notice}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
