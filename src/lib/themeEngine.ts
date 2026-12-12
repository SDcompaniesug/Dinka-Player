import type {DynamicPalette, ThemeStyle} from '../types/audio';

export interface ThemeMeta {
  id: ThemeStyle;
  label: string;
  previewTop: string;
  previewBottom: string;
}

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    id: 'obsidian',
    label: 'Obsidian Dark',
    previewTop: '#0D1018',
    previewBottom: '#06070B',
  },
  {
    id: 'glassic',
    label: 'Pure Glassic',
    previewTop: '#161D2E',
    previewBottom: '#070910',
  },
  {
    id: 'midnight-aurora',
    label: 'Midnight Aurora',
    previewTop: '#1C1740',
    previewBottom: '#070912',
  },
  {
    id: 'sunset-ember',
    label: 'Sunset Ember',
    previewTop: '#3A161D',
    previewBottom: '#09070B',
  },
  {
    id: 'emerald-abyss',
    label: 'Emerald Abyss',
    previewTop: '#0D3330',
    previewBottom: '#060B0C',
  },
  {
    id: 'dynamic-artwork',
    label: 'Dynamic Colors',
    previewTop: '#241C30',
    previewBottom: '#08090D',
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
        backgroundGradient: `radial-gradient(ellipse 85% 24% at 50% 0%, ${accent}1F 0%, transparent 70%), radial-gradient(ellipse 90% 30% at 50% 100%, ${accentSecondary}1A 0%, transparent 72%), linear-gradient(180deg, #0D1018 0%, #06070B 100%)`,
        cardClass: 'bg-[#151822]/90',
        accent,
        accentSecondary,
        isGlass: false,
      };
    case 'glassic':
      return {
        backgroundGradient: `radial-gradient(ellipse 85% 24% at 50% 0%, ${accent}24 0%, transparent 70%), radial-gradient(ellipse 90% 30% at 50% 100%, ${accentSecondary}1F 0%, transparent 72%), ${
          dynamicColorsEnabled
            ? `linear-gradient(180deg, ${dynamic.surfaceTint} 0%, #070910 100%)`
            : 'linear-gradient(180deg, #161D2E 0%, #070910 100%)'
        }`,
        cardClass: 'bg-white/[0.09] backdrop-blur-2xl shadow-lg shadow-black/20',
        accent: dynamicColorsEnabled ? dynamic.primary : '#F0B48A',
        accentSecondary: dynamicColorsEnabled ? dynamic.secondary : '#A5B4FC',
        isGlass: true,
      };
    case 'midnight-aurora':
      return {
        backgroundGradient: `radial-gradient(ellipse 85% 24% at 50% 0%, #A78BFA26 0%, transparent 70%), radial-gradient(ellipse 90% 30% at 50% 100%, #60A5FA22 0%, transparent 72%), linear-gradient(160deg, #1C1740 0%, #10142A 50%, #070912 100%)`,
        cardClass: 'bg-[#292356]/45 backdrop-blur-xl',
        accent: dynamicColorsEnabled ? dynamic.primary : '#A78BFA',
        accentSecondary: '#60A5FA',
        isGlass: true,
      };
    case 'sunset-ember':
      return {
        backgroundGradient: `radial-gradient(ellipse 85% 24% at 50% 0%, #F59E0B26 0%, transparent 70%), radial-gradient(ellipse 90% 30% at 50% 100%, #FB718522 0%, transparent 72%), linear-gradient(160deg, #3A161D 0%, #1D1019 52%, #09070B 100%)`,
        cardClass: 'bg-[#462025]/45 backdrop-blur-xl',
        accent: dynamicColorsEnabled ? dynamic.primary : '#F59E0B',
        accentSecondary: '#FB7185',
        isGlass: true,
      };
    case 'emerald-abyss':
      return {
        backgroundGradient: `radial-gradient(ellipse 85% 24% at 50% 0%, #34D39926 0%, transparent 70%), radial-gradient(ellipse 90% 30% at 50% 100%, #2DD4BF22 0%, transparent 72%), linear-gradient(160deg, #0D3330 0%, #09181D 52%, #060B0C 100%)`,
        cardClass: 'bg-[#163E3A]/45 backdrop-blur-xl',
        accent: dynamicColorsEnabled ? dynamic.primary : '#34D399',
        accentSecondary: '#2DD4BF',
        isGlass: true,
      };
    case 'dynamic-artwork':
      return {
        backgroundGradient: `radial-gradient(ellipse 85% 24% at 50% 0%, ${dynamic.primary}28 0%, transparent 70%), radial-gradient(ellipse 90% 30% at 50% 100%, ${dynamic.secondary}24 0%, transparent 72%), linear-gradient(170deg, ${dynamic.surfaceTint} 0%, #0C0E16 60%, #08090D 100%)`,
        cardClass: 'bg-white/[0.10] backdrop-blur-2xl shadow-lg shadow-black/25',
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
