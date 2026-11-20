import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react';
import {
  clearGeminiApiKey,
  getEnvGeminiApiKey,
  getStoredGeminiApiKey,
  saveGeminiApiKey,
} from '../lib/geminiReviewer';

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
  onKeyChanged: () => void;
}

export function ApiKeyModal({ open, onClose, onKeyChanged }: ApiKeyModalProps) {
  const [inputKey, setInputKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setInputKey(getStoredGeminiApiKey());
      setShowKey(false);
      setSavedFeedback(null);
    }
  }, [open]);

  if (!open) return null;

  const hasEnvKey = Boolean(getEnvGeminiApiKey());
  const hasStoredKey = Boolean(getStoredGeminiApiKey());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveGeminiApiKey(inputKey);
    onKeyChanged();
    setSavedFeedback(
      inputKey.trim()
        ? 'Gemini API Key berhasil disimpan di browser ini (localStorage).'
        : 'API Key tersimpan di browser telah dikosongkan.'
    );
  };

  const handleClear = () => {
    clearGeminiApiKey();
    setInputKey('');
    onKeyChanged();
    setSavedFeedback('API Key pada localStorage browser telah dihapus.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-teal-700">
              Eksekusi Langsung Sisi Browser (Tanpa Timeout Server)
            </p>
            <h2 id="api-key-modal-title" className="text-lg font-bold text-slate-900">
              Pengaturan Gemini API Key
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 shrink-0 cursor-pointer"
            aria-label="Tutup pengaturan API key"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          <div className="text-xs text-slate-600 leading-relaxed space-y-2 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <p>
              <strong>Status saat ini:</strong>{' '}
              {hasStoredKey ? (
                <span className="text-emerald-700 font-semibold">
                  Menggunakan API Key dari browser (localStorage)
                </span>
              ) : hasEnvKey ? (
                <span className="text-emerald-700 font-semibold">
                  Menggunakan VITE_GEMINI_API_KEY bawaan environment
                </span>
              ) : (
                <span className="text-amber-700 font-semibold">
                  Belum diatur (wajib diisi agar dapat memanggil Gemini langsung)
                </span>
              )}
            </p>
            <p>
              Pemanggilan Gemini API dijalankan langsung dari browser menggunakan{' '}
              <span className="font-mono">@google/genai</span> sehingga tidak terkena batas
              timeout 10 detik pada serverless function. Gunakan perangkat pribadi atau
              hapus key setelah selesai apabila memakai komputer bersama.
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="gemini-api-key-input"
              className="block text-sm font-semibold text-slate-900"
            >
              Gemini API Key
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="gemini-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                placeholder="AIzaSy..."
                autoComplete="off"
                spellCheck={false}
                className="w-full pl-9 pr-10 py-2.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-teal-700"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                aria-label={showKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Disimpan otomatis secara lokal pada <span className="font-mono">localStorage</span>{' '}
              browser Anda dan tidak dikirim ke server pihak ketiga selain Google Gemini API.
            </p>
          </div>

          {savedFeedback ? (
            <p className="text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
              {savedFeedback}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {hasStoredKey ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Key Tersimpan</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
              >
                Simpan API Key
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
