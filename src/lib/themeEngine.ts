import type {DynamicPalette, ThemeStyle} from '../types/audio';

export interface ThemeMeta {
  id: ThemeStyle;
  label: string;
  subtitle: string;
  previewTop: string;
  previewBottom: string;
}

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    id: 'obsidian',
    label: 'Obsidian Dark',
    subtitle: 'Deep matte studio dark',
    previewTop: '#0B0D14',
    previewBottom: '#07080C',
  },
  {
    id: 'glassic',
    label: 'Pure Glassic',
    subtitle: 'Real frosted translucent glass',
    previewTop: '#161B29',
    previewBottom: '#080A10',
  },
  {
    id: 'midnight-aurora',
    label: 'Midnight Aurora',
    subtitle: 'Indigo & violet gradient',
    previewTop: '#181536',
    previewBottom: '#090B14',
  },
  {
    id: 'sunset-ember',
    label: 'Sunset Ember',
    subtitle: 'Warm amber & burgundy gradient',
    previewTop: '#33151B',
    previewBottom: '#0B090D',
  },
  {
    id: 'emerald-abyss',
    label: 'Emerald Abyss',
    subtitle: 'Deep teal & slate gradient',
    previewTop: '#0C2B29',
    previewBottom: '#070C0D',
  },
  {
    id: 'dynamic-artwork',
    label: 'Dynamic Colors',
    subtitle: 'Adapts live to cover & wallpaper',
    previewTop: '#241C30',
    previewBottom: '#090A0E',
  },
];

export const DEFAULT_DYNAMIC_PALETTE: DynamicPalette = {
  primary: '#E5A478',
  secondary: '#9C7BEA',
  surfaceTint: '#1A1E2B',
};

export interface ResolvedThemeTokens {
  backgroundGradient: string;
  cardClass: string;
  accent: string;
  accentSecondary: string;
  isGlass: boolean;
}

export function resolveThemeTokens(
  themeStyle: ThemeStyle,
  dynamicColorsEnabled: boolean,
  dynamic: DynamicPalette,
): ResolvedThemeTokens {
  const accent = dynamicColorsEnabled ? dynamic.primary : '#E5A478';
  const accentSecondary = dynamicColorsEnabled ? dynamic.secondary : '#C9785C';

  switch (themeStyle) {
    case 'obsidian':
      return {
        backgroundGradient: 'linear-gradient(180deg, #0B0D14 0%, #07080C 100%)',
        cardClass: 'bg-[#141722]/95 border border-white/[0.08]',
        accent,
        accentSecondary,
        isGlass: false,
      };
    case 'glassic':
      return {
        backgroundGradient: dynamicColorsEnabled
          ? `linear-gradient(180deg, ${dynamic.surfaceTint} 0%, #080A10 100%)`
          : 'linear-gradient(180deg, #141926 0%, #080A10 100%)',
        cardClass:
          'bg-white/[0.11] backdrop-blur-2xl border border-white/[0.20] shadow-lg shadow-black/25',
        accent: dynamicColorsEnabled ? dynamic.primary : '#F0B48A',
        accentSecondary: dynamicColorsEnabled ? dynamic.secondary : '#A5B4FC',
        isGlass: true,
      };
    case 'midnight-aurora':
      return {
        backgroundGradient: 'linear-gradient(160deg, #181536 0%, #10142A 50%, #090B14 100%)',
        cardClass:
          'bg-[#26214D]/45 backdrop-blur-xl border border-violet-300/[0.18]',
        accent: dynamicColorsEnabled ? dynamic.primary : '#A78BFA',
        accentSecondary: '#60A5FA',
        isGlass: true,
      };
    case 'sunset-ember':
      return {
        backgroundGradient: 'linear-gradient(160deg, #33151B 0%, #1D1019 52%, #0B090D 100%)',
        cardClass:
          'bg-[#3F1E22]/45 backdrop-blur-xl border border-amber-400/[0.20]',
        accent: dynamicColorsEnabled ? dynamic.primary : '#F59E0B',
        accentSecondary: '#FB7185',
        isGlass: true,
      };
    case 'emerald-abyss':
      return {
        backgroundGradient: 'linear-gradient(160deg, #0C2B29 0%, #09181D 52%, #070C0D 100%)',
        cardClass:
          'bg-[#143835]/45 backdrop-blur-xl border border-emerald-400/[0.18]',
        accent: dynamicColorsEnabled ? dynamic.primary : '#34D399',
        accentSecondary: '#2DD4BF',
        isGlass: true,
      };
    case 'dynamic-artwork':
      return {
        backgroundGradient: `linear-gradient(170deg, ${dynamic.surfaceTint} 0%, #0C0E16 60%, #08090D 100%)`,
        cardClass:
          'bg-white/[0.10] backdrop-blur-2xl border border-white/[0.18] shadow-lg shadow-black/30',
        accent: dynamic.primary,
        accentSecondary: dynamic.secondary,
        isGlass: true,
      };
  }
}

export async function extractDynamicPalette(
  imageUrl?: string | null,
): Promise<DynamicPalette> {
  if (!imageUrl) return DEFAULT_DYNAMIC_PALETTE;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(DEFAULT_DYNAMIC_PALETTE);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;
        let bestSat = -1;
        let vibR = 229;
        let vibG = 164;
        let vibB = 120;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (max + min) / 2;
          const sat = max === 0 ? 0 : (max - min) / max;

          rSum += r;
          gSum += g;
          bSum += b;
          count++;

          if (lum > 55 && lum < 220 && sat > bestSat) {
            bestSat = sat;
            vibR = r;
            vibG = g;
            vibB = b;
          }
        }

        if (count === 0) {
          resolve(DEFAULT_DYNAMIC_PALETTE);
          return;
        }

        const avgR = Math.round((rSum / count) * 0.28 + 12);
        const avgG = Math.round((gSum / count) * 0.28 + 14);
        const avgB = Math.round((bSum / count) * 0.28 + 20);

        const lightR = Math.min(255, Math.round(vibR + (255 - vibR) * 0.25));
        const lightG = Math.min(255, Math.round(vibG + (255 - vibG) * 0.25));
        const lightB = Math.min(255, Math.round(vibB + (255 - vibB) * 0.25));

        const secR = Math.min(255, Math.round(vibB * 0.65 + 85));
        const secG = Math.min(255, Math.round(vibR * 0.45 + 90));
        const secB = Math.min(255, Math.round(vibG * 0.75 + 110));

        const toHex = (n: number) =>
          Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');

        resolve({
          primary: `#${toHex(lightR)}${toHex(lightG)}${toHex(lightB)}`,
          secondary: `#${toHex(secR)}${toHex(secG)}${toHex(secB)}`,
          surfaceTint: `#${toHex(avgR)}${toHex(avgG)}${toHex(avgB)}`,
        });
      } catch {
        resolve(DEFAULT_DYNAMIC_PALETTE);
      }
    };
    img.onerror = () => resolve(DEFAULT_DYNAMIC_PALETTE);
    img.src = imageUrl;
  });
}
