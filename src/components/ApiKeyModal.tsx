import { useEffect, useState } from 'react';
import { Cpu, Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react';
import {
  clearGeminiApiKey,
  DEFAULT_CUSTOM_MODEL_ID,
  getEnvGeminiApiKey,
  getStoredCustomModelId,
  getStoredGeminiApiKey,
  getUseCustomModelDefault,
  saveCustomModelId,
  saveGeminiApiKey,
  setUseCustomModelDefault,
} from '../lib/geminiReviewer';

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
  onSettingsSaved: (opts: { customModelId: string; useCustomAsDefault: boolean }) => void;
}

export function ApiKeyModal({ open, onClose, onSettingsSaved }: ApiKeyModalProps) {
  const [inputKey, setInputKey] = useState('');
  const [customModelInput, setCustomModelInput] = useState(DEFAULT_CUSTOM_MODEL_ID);
  const [useCustomDefault, setUseCustomDefault] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setInputKey(getStoredGeminiApiKey());
      setCustomModelInput(getStoredCustomModelId());
      setUseCustomDefault(getUseCustomModelDefault());
      setShowKey(false);
      setSavedFeedback(null);
    }
  }, [open]);

  if (!open) return null;

  const hasEnvKey = Boolean(getEnvGeminiApiKey());
  const hasStoredKey = Boolean(getStoredGeminiApiKey());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedModel = customModelInput.trim() || DEFAULT_CUSTOM_MODEL_ID;
    saveGeminiApiKey(inputKey);
    saveCustomModelId(cleanedModel);
    setUseCustomModelDefault(useCustomDefault);
    setCustomModelInput(cleanedModel);

    onSettingsSaved({
      customModelId: cleanedModel,
      useCustomAsDefault: useCustomDefault,
    });

    setSavedFeedback(
      inputKey.trim()
        ? `Pengaturan disimpan: API Key (${inputKey.trim() ? 'localStorage' : 'env'}) & Custom Model "${cleanedModel}".`
        : `Custom Model "${cleanedModel}" disimpan (API Key localStorage dikosongkan).`
    );
  };

  const handleClearKey = () => {
    clearGeminiApiKey();
    setInputKey('');
    onSettingsSaved({
      customModelId: customModelInput.trim() || DEFAULT_CUSTOM_MODEL_ID,
      useCustomAsDefault: useCustomDefault,
    });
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
              Eksekusi Langsung Sisi Browser · Auto-Discovery Model
            </p>
            <h2 id="api-key-modal-title" className="text-lg font-bold text-slate-900">
              Pengaturan Gemini API Key &amp; Model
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
              <strong>Status API Key:</strong>{' '}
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
              Pemanggilan Gemini API berjalan langsung dari browser tanpa melewati
              serverless function, disertai <strong>Auto-Discovery</strong> otomatis ke{' '}
              <span className="font-mono">v1beta/models</span> apabila model mengembalikan
              error 404.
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
              Disimpan di <span className="font-mono">localStorage</span> browser Anda.
              Hapus setelah selesai apabila memakai komputer bersama.
            </p>
          </div>

          <div className="space-y-2 pt-1 border-t border-slate-200">
            <label
              htmlFor="custom-model-id-input"
              className="block text-sm font-semibold text-slate-900"
            >
              Custom Model ID (Opsional)
            </label>
            <div className="relative">
              <Cpu className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="custom-model-id-input"
                type="text"
                value={customModelInput}
                onChange={(e) => setCustomModelInput(e.target.value)}
                placeholder={DEFAULT_CUSTOM_MODEL_ID}
                autoComplete="off"
                spellCheck={false}
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-teal-700"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={useCustomDefault}
                onChange={(e) => setUseCustomDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
              />
              <span>
                Aktifkan Custom Model ID ini secara default pada dropdown halaman awal
              </span>
            </label>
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
                onClick={handleClearKey}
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
                Simpan Pengaturan
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
