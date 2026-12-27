import React from 'react';
import { LogOut, Cloud, Loader2 } from 'lucide-react';

export interface AuthAccountSummary {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

export const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.29a7.18 7.18 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

interface GoogleSignInBarProps {
  account: AuthAccountSummary | null;
  authLoading: boolean;
  syncing: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const GoogleSignInBar: React.FC<GoogleSignInBarProps> = ({
  account,
  authLoading,
  syncing,
  authError,
  onSignIn,
  onSignOut,
}) => {
  return (
    <div className="px-4 sm:px-5 py-3 border-b border-[#263042] bg-[#161c26] shrink-0">
      {account ? (
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {account.photoURL ? (
              <img
                src={account.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full shrink-0 border border-[#3d4a60] object-cover"
              />
            ) : (
              <div className="w-9 h-9 rounded-full shrink-0 bg-[#2a364a] text-[#f8fafc] flex items-center justify-center text-sm font-bold">
                {(account.displayName || 'И').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#f8fafc] truncate">
                {account.displayName}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#94a3b8] truncate">
                {syncing ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-[#60a5fa] shrink-0" />
                    <span>Синхронизация…</span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3 h-3 text-[#34d399] shrink-0" />
                    <span className="truncate">Облако подключено</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="h-10 px-3 rounded-xl bg-[#263042] hover:bg-[#334157] text-[#e2e8f0] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Выйти</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2.5">
            <div className="text-xs text-[#cbd5e1] leading-snug">
              Войдите через Google, чтобы сохранять рекорды и настройки на всех устройствах.
            </div>
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#f1f5f9] disabled:opacity-60 text-[#0f172a] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer shrink-0 shadow-xs"
            >
              {authLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <GoogleGIcon className="w-4 h-4 shrink-0" />
              )}
              <span>Войти</span>
            </button>
          </div>
          {authError && (
            <div className="text-[11px] text-[#fca5a5] leading-snug bg-[#3a1f24] border border-[#7f1d1d]/60 rounded-lg px-2.5 py-1.5">
              {authError}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
