import React, { useState, useEffect } from 'react';
import { X, Sun, Moon, Type, Download, Check, Search } from 'lucide-react';
import {
  CURATED_FONTS,
  getSavedFontFamily,
  getSavedCustomFonts,
  loadAndApplyFont,
  saveCustomFont,
  type FontOption,
} from '../../services/fontStore';

interface AppearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  onSetTheme: (theme: 'dark' | 'light') => void;
}

export const AppearanceModal: React.FC<AppearanceModalProps> = ({
  isOpen,
  onClose,
  theme,
  onSetTheme,
}) => {
  const [activeFont, setActiveFont] = useState<string>(getSavedFontFamily());
  const [customFonts, setCustomFonts] = useState<FontOption[]>(getSavedCustomFonts());
  const [customFontInput, setCustomFontInput] = useState('');
  const [customCategory, setCustomCategory] = useState<FontOption['category']>('cursive');
  const [filterCat, setFilterCat] = useState<'all' | FontOption['category']>('all');
  const [loadingFont, setLoadingFont] = useState<string | null>(null);
  const [fontError, setFontError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveFont(getSavedFontFamily());
      setCustomFonts(getSavedCustomFonts());
      setFontError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const allFonts = [...customFonts, ...CURATED_FONTS];
  const filteredFonts =
    filterCat === 'all' ? allFonts : allFonts.filter((f) => f.category === filterCat);

  const handleSelectFont = async (font: FontOption) => {
    setFontError(null);
    setLoadingFont(font.family);
    const res = await loadAndApplyFont(font.family, font.category);
    if (res.ok) {
      setActiveFont(font.family);
    } else if (res.error) {
      setFontError(res.error);
    }
    setLoadingFont(null);
  };

  const handleLoadCustomFont = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = customFontInput.trim();
    if (!name) return;
    setFontError(null);
    const newFont: FontOption = {
      family: name,
      category: customCategory,
      label: name,
      previewText: 'Loaded from Google Fonts',
    };
    setLoadingFont(name);
    const res = await loadAndApplyFont(name, customCategory);
    if (res.ok) {
      saveCustomFont(newFont);
      setCustomFonts(getSavedCustomFonts());
      setActiveFont(name);
      setCustomFontInput('');
    } else if (res.error) {
      setFontError(res.error);
    }
    setLoadingFont(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Appearance & Font Store
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch theme or load free fonts on-demand from Google Fonts.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Theme Mode */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Color Mode
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onSetTheme('dark')}
                className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border text-sm font-medium transition-all ${
                  theme === 'dark'
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>Dark Mode</span>
              </button>
              <button
                type="button"
                onClick={() => onSetTheme('light')}
                className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border text-sm font-medium transition-all ${
                  theme === 'light'
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>Light Mode</span>
              </button>
            </div>
          </div>

          {/* Online Font Store: Load Any Google Font */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" />
              <span>Online Font Store (Google Fonts)</span>
            </label>
            <form onSubmit={handleLoadCustomFont} className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customFontInput}
                  onChange={(e) => setCustomFontInput(e.target.value)}
                  placeholder="Enter any Google Font (e.g. Lobster, Great Vibes)"
                  className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as FontOption['category'])}
                className="bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="cursive">Cursive</option>
                <option value="sans-serif">Sans</option>
                <option value="serif">Serif</option>
                <option value="monospace">Mono</option>
              </select>
              <button
                type="submit"
                disabled={!customFontInput.trim() || !!loadingFont}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
              >
                {loadingFont ? 'Loading...' : 'Load Font'}
              </button>
            </form>
            {fontError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{fontError}</p>
            )}
          </div>

          {/* Curated Font Catalog */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5" />
                <span>Available Fonts</span>
              </span>
              <div className="flex items-center gap-1 text-[11px]">
                {(['all', 'cursive', 'sans-serif', 'serif', 'monospace'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`px-2.5 py-1 rounded-lg capitalize transition-colors ${
                      filterCat === cat
                        ? 'bg-slate-900 dark:bg-slate-800 text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {cat === 'sans-serif' ? 'Sans' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredFonts.map((font) => {
                const isSelected = activeFont.toLowerCase() === font.family.toLowerCase();
                const isLoading = loadingFont === font.family;
                return (
                  <button
                    key={font.family}
                    type="button"
                    onClick={() => void handleSelectFont(font)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/60 dark:bg-[#0c1018]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {font.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {isLoading ? 'Loading from Google Fonts...' : font.previewText}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppearanceModal;
