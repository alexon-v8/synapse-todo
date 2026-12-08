export interface FontOption {
  family: string;
  category: 'cursive' | 'sans-serif' | 'serif' | 'monospace';
  label: string;
  previewText: string;
  isDefault?: boolean;
}

export const DEFAULT_FONT_FAMILY = 'Dancing Script';
const FONT_STORAGE_KEY = 'synapse_font_v1';
const CUSTOM_FONTS_STORAGE_KEY = 'synapse_custom_fonts_v1';

export const CURATED_FONTS: FontOption[] = [
  {
    family: 'Dancing Script',
    category: 'cursive',
    label: 'Dancing Script (Default)',
    previewText: 'Sleek & expressive cursive',
    isDefault: true,
  },
  {
    family: 'Caveat',
    category: 'cursive',
    label: 'Caveat',
    previewText: 'Casual handwritten script',
  },
  {
    family: 'Pacifico',
    category: 'cursive',
    label: 'Pacifico',
    previewText: 'Smooth brush script',
  },
  {
    family: 'Satisfy',
    category: 'cursive',
    label: 'Satisfy',
    previewText: 'Timeless brush cursive',
  },
  {
    family: 'Allura',
    category: 'cursive',
    label: 'Allura',
    previewText: 'Clean flowing calligraphy',
  },
  {
    family: 'Kalam',
    category: 'cursive',
    label: 'Kalam',
    previewText: 'Crisp everyday handwriting',
  },
  {
    family: 'Shadows Into Light',
    category: 'cursive',
    label: 'Shadows Into Light',
    previewText: 'Neat marker handwriting',
  },
  {
    family: 'Inter',
    category: 'sans-serif',
    label: 'Inter',
    previewText: 'Minimalist geometric sans',
  },
  {
    family: 'Plus Jakarta Sans',
    category: 'sans-serif',
    label: 'Plus Jakarta Sans',
    previewText: 'Modern editorial sans',
  },
  {
    family: 'Outfit',
    category: 'sans-serif',
    label: 'Outfit',
    previewText: 'Clean rounded sans',
  },
  {
    family: 'Playfair Display',
    category: 'serif',
    label: 'Playfair Display',
    previewText: 'High-contrast classic serif',
  },
  {
    family: 'Lora',
    category: 'serif',
    label: 'Lora',
    previewText: 'Warm contemporary serif',
  },
  {
    family: 'JetBrains Mono',
    category: 'monospace',
    label: 'JetBrains Mono',
    previewText: 'Precision developer mono',
  },
];

const loadedFonts = new Set<string>(['Dancing Script', 'Inter', 'JetBrains Mono']);

export function getSavedFontFamily(): string {
  try {
    return localStorage.getItem(FONT_STORAGE_KEY) || DEFAULT_FONT_FAMILY;
  } catch {
    return DEFAULT_FONT_FAMILY;
  }
}

export function getSavedCustomFonts(): FontOption[] {
  try {
    const raw = localStorage.getItem(CUSTOM_FONTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomFont(option: FontOption) {
  try {
    const existing = getSavedCustomFonts();
    if (!existing.some((f) => f.family.toLowerCase() === option.family.toLowerCase())) {
      localStorage.setItem(CUSTOM_FONTS_STORAGE_KEY, JSON.stringify([option, ...existing]));
    }
  } catch {
    // ignore storage errors
  }
}

export interface LoadFontResult {
  ok: boolean;
  error?: string;
}

/**
 * Dynamically loads a Google Font stylesheet on-demand and applies it via --app-font.
 */
export async function loadAndApplyFont(
  family: string,
  category: FontOption['category'] = 'cursive'
): Promise<LoadFontResult> {
  const cleanFamily = family.trim();
  if (!cleanFamily) {
    return { ok: false, error: 'Font name cannot be empty.' };
  }

  if (!loadedFonts.has(cleanFamily)) {
    const encoded = encodeURIComponent(cleanFamily).replace(/%20/g, '+');
    const linkId = `synapse-gfont-${cleanFamily.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

    const existingLink = document.getElementById(linkId) as HTMLLinkElement | null;
    if (!existingLink) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700&display=swap`;

      const loaded = await new Promise<boolean>((resolve) => {
        const timer = window.setTimeout(() => resolve(true), 4000);
        link.onload = () => {
          window.clearTimeout(timer);
          resolve(true);
        };
        link.onerror = () => {
          window.clearTimeout(timer);
          link.remove();
          resolve(false);
        };
        document.head.appendChild(link);
      });

      if (!loaded) {
        return {
          ok: false,
          error: `Could not load "${cleanFamily}" from Google Fonts. Check the exact font name or your connection.`,
        };
      }
    }

    loadedFonts.add(cleanFamily);
  }

  const fallback =
    category === 'monospace'
      ? 'monospace'
      : category === 'serif'
      ? 'serif'
      : category === 'sans-serif'
      ? 'sans-serif'
      : 'cursive, sans-serif';

  document.documentElement.style.setProperty('--app-font', `'${cleanFamily}', ${fallback}`);

  try {
    localStorage.setItem(FONT_STORAGE_KEY, cleanFamily);
  } catch {
    // ignore
  }

  if (document.fonts && typeof document.fonts.load === 'function') {
    try {
      await document.fonts.load(`16px "${cleanFamily}"`);
    } catch {
      // font may still load asynchronously via stylesheet
    }
  }

  return { ok: true };
}

export function initSavedFont() {
  const saved = getSavedFontFamily();
  const match = [...CURATED_FONTS, ...getSavedCustomFonts()].find(
    (f) => f.family.toLowerCase() === saved.toLowerCase()
  );
  void loadAndApplyFont(saved, match?.category || 'cursive');
}
