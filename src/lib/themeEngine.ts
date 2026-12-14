import type {DynamicPalette, RemoteTheme, ThemeStyle} from '../types/audio';

export interface ThemeMeta {
  id: ThemeStyle;
  label: string;
  subtitle: string;
  previewTop: string;
  previewMid?: string;
  previewBottom: string;
}

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    id: 'obsidian',
    label: 'Obsidian Dark',
    subtitle: 'Deep midnight gradient',
    previewTop: '#0E111A',
    previewBottom: '#06070B',
  },
  {
    id: 'glassic',
    label: 'Pure Glassic',
    subtitle: 'Real frosted glass blur',
    previewTop: '#243052',
    previewBottom: '#070911',
  },
  {
    id: 'midnight-aurora',
    label: 'Midnight Aurora',
    subtitle: 'Violet indigo atmosphere',
    previewTop: '#21184B',
    previewBottom: '#06070D',
  },
  {
    id: 'sunset-ember',
    label: 'Sunset Ember',
    subtitle: 'Warm amber dusk',
    previewTop: '#3E1720',
    previewBottom: '#070609',
  },
  {
    id: 'emerald-abyss',
    label: 'Emerald Abyss',
    subtitle: 'Deep emerald ocean',
    previewTop: '#0E3431',
    previewBottom: '#05090B',
  },
  {
    id: 'crimson-horizon',
    label: 'Crimson Horizon',
    subtitle: 'Dark obsidian · Crimson accents',
    previewTop: '#07080C',
    previewBottom: '#FB7185',
  },
  {
    id: 'cobalt-horizon',
    label: 'Cobalt Horizon',
    subtitle: 'Dark obsidian · Cobalt accents',
    previewTop: '#06080D',
    previewBottom: '#38BDF8',
  },
  {
    id: 'solid-pitch',
    label: 'Pitch Black',
    subtitle: 'Full solid OLED black',
    previewTop: '#050507',
    previewBottom: '#050507',
  },
  {
    id: 'solid-slate',
    label: 'Graphite Slate',
    subtitle: 'Full solid cool slate',
    previewTop: '#141821',
    previewBottom: '#141821',
  },
  {
    id: 'solid-espresso',
    label: 'Espresso Cocoa',
    subtitle: 'Full solid warm cocoa',
    previewTop: '#16100E',
    previewBottom: '#16100E',
  },
  {
    id: 'dynamic-artwork',
    label: 'Dynamic Colors',
    subtitle: 'Adaptive album art palette',
    previewTop: '#241C30',
    previewBottom: '#07080C',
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
  softGridStyle: string;
  miniPlayerStyle: string;
  solidSurfaceColor: string;
  accent: string;
  accentSecondary: string;
  isGlass: boolean;
}

export function resolveThemeTokens(
  themeStyle: ThemeStyle,
  dynamicColorsEnabled: boolean,
  dynamic: DynamicPalette,
  activeRemoteTheme?: RemoteTheme | null,
): ResolvedThemeTokens {
  if (activeRemoteTheme && activeRemoteTheme.enabled) {
    const remoteAccent = dynamicColorsEnabled
      ? dynamic.primary
      : activeRemoteTheme.accent;
    const remoteSecondary = dynamicColorsEnabled
      ? dynamic.secondary
      : activeRemoteTheme.accentSecondary;
    return {
      backgroundGradient: activeRemoteTheme.isFullSolid
        ? activeRemoteTheme.bgTop
        : `radial-gradient(ellipse 85% 24% at 50% 0%, ${remoteAccent}22 0%, transparent 70%), linear-gradient(180deg, ${activeRemoteTheme.bgTop} 0%, ${activeRemoteTheme.bgMid} 48%, ${activeRemoteTheme.bgBottom} 100%)`,
      cardClass: 'bg-white/[0.06]',
      softGridStyle: activeRemoteTheme.isFullSolid
        ? activeRemoteTheme.solidSurface
        : `linear-gradient(180deg, ${remoteAccent}14 0%, ${activeRemoteTheme.cardSurface}99 100%)`,
      miniPlayerStyle: activeRemoteTheme.isFullSolid
        ? activeRemoteTheme.solidSurface
        : `linear-gradient(135deg, ${activeRemoteTheme.cardSurface} 0%, ${activeRemoteTheme.bgBottom} 100%)`,
      solidSurfaceColor: activeRemoteTheme.solidSurface,
      accent: remoteAccent,
      accentSecondary: remoteSecondary,
      isGlass: false,
    };
  }

  const accent = dynamicColorsEnabled ? dynamic.primary : '#E5A478';
  const accentSecondary = dynamicColorsEnabled ? dynamic.secondary : '#C9785C';

  // Strictly ONLY 1 Glassic theme ('glassic'). All other themes use solid/gradient surfaces.
  switch (themeStyle) {
    case 'obsidian':
      return {
        backgroundGradient: `radial-gradient(ellipse 85% 22% at 50% 0%, ${accent}1A 0%, transparent 70%), linear-gradient(180deg, #0E111A 0%, #090B11 46%, #06070B 100%)`,
        cardClass: 'bg-[#161924]',
        softGridStyle: `linear-gradient(180deg, ${accent}0F 0%, rgba(22,25,36,0.28) 100%)`,
        miniPlayerStyle: `linear-gradient(135deg, #1A1E2C 0%, #121520 100%)`,
        solidSurfaceColor: '#161924',
        accent,
        accentSecondary,
        isGlass: false,
      };
    case 'glassic':
      return {
        backgroundGradient: `radial-gradient(circle at 10% 8%, ${accent}52 0%, transparent 44%), radial-gradient(circle at 92% 40%, ${accentSecondary}44 0%, transparent 46%), radial-gradient(circle at 18% 88%, ${accent}38 0%, transparent 48%), ${
          dynamicColorsEnabled
            ? `linear-gradient(180deg, ${dynamic.surfaceTint} 0%, #0A1022 48%, #050812 100%)`
            : 'linear-gradient(180deg, #101930 0%, #0A1022 48%, #050812 100%)'
        }`,
        cardClass: 'vesper-glass-card',
        softGridStyle:
          'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.035) 100%)',
        miniPlayerStyle:
          'linear-gradient(135deg, rgba(255,255,255,0.20) 0%, rgba(18,26,48,0.58) 55%, rgba(255,255,255,0.12) 100%)',
        solidSurfaceColor: '#131B30',
        accent: dynamicColorsEnabled ? dynamic.primary : '#F0B48A',
        accentSecondary: dynamicColorsEnabled ? dynamic.secondary : '#7DD3FC',
        isGlass: true,
      };
    case 'midnight-aurora':
      return {
        backgroundGradient:
          'radial-gradient(ellipse 85% 24% at 50% 0%, #A78BFA22 0%, transparent 70%), linear-gradient(180deg, #21184B 0%, #101124 46%, #06070D 100%)',
        cardClass: 'bg-[#181730]',
        softGridStyle:
          'linear-gradient(180deg, rgba(167,139,250,0.08) 0%, rgba(24,23,48,0.28) 100%)',
        miniPlayerStyle: 'linear-gradient(135deg, #221E44 0%, #141428 100%)',
        solidSurfaceColor: '#181730',
        accent: dynamicColorsEnabled ? dynamic.primary : '#A78BFA',
        accentSecondary: '#60A5FA',
        isGlass: false,
      };
    case 'sunset-ember':
      return {
        backgroundGradient:
          'radial-gradient(ellipse 85% 24% at 50% 0%, #F59E0B22 0%, transparent 70%), linear-gradient(180deg, #3E1720 0%, #190E15 46%, #070609 100%)',
        cardClass: 'bg-[#1F141A]',
        softGridStyle:
          'linear-gradient(180deg, rgba(245,158,11,0.08) 0%, rgba(31,20,26,0.28) 100%)',
        miniPlayerStyle: 'linear-gradient(135deg, #2B171E 0%, #171014 100%)',
        solidSurfaceColor: '#1F141A',
        accent: dynamicColorsEnabled ? dynamic.primary : '#F59E0B',
        accentSecondary: '#FB7185',
        isGlass: false,
      };
    case 'emerald-abyss':
      return {
        backgroundGradient:
          'radial-gradient(ellipse 85% 24% at 50% 0%, #34D39922 0%, transparent 70%), linear-gradient(180deg, #0E3431 0%, #091A1D 46%, #05090B 100%)',
        cardClass: 'bg-[#102223]',
        softGridStyle:
          'linear-gradient(180deg, rgba(52,211,153,0.08) 0%, rgba(16,34,35,0.28) 100%)',
        miniPlayerStyle: 'linear-gradient(135deg, #132C2C 0%, #0C181A 100%)',
        solidSurfaceColor: '#102223',
        accent: dynamicColorsEnabled ? dynamic.primary : '#34D399',
        accentSecondary: '#2DD4BF',
        isGlass: false,
      };
    case 'crimson-horizon':
      return {
        backgroundGradient:
          'linear-gradient(180deg, #0A070A 0%, #0A070A 52%, rgba(249,115,22,0.06) 82%, #070609 100%)',
        cardClass: 'bg-[#181116]',
        softGridStyle:
          'linear-gradient(180deg, rgba(251,113,133,0.08) 0%, rgba(24,17,22,0.32) 100%)',
        miniPlayerStyle: 'linear-gradient(135deg, #26141C 0%, #130F15 100%)',
        solidSurfaceColor: '#181116',
        accent: dynamicColorsEnabled ? dynamic.primary : '#FB7185',
        accentSecondary: '#F97316',
        isGlass: false,
      };
    case 'cobalt-horizon':
      return {
        backgroundGradient:
          'linear-gradient(180deg, #070910 0%, #070910 52%, rgba(129,140,248,0.06) 82%, #06080D 100%)',
        cardClass: 'bg-[#101724]',
        softGridStyle:
          'linear-gradient(180deg, rgba(56,189,248,0.08) 0%, rgba(16,23,36,0.32) 100%)',
        miniPlayerStyle: 'linear-gradient(135deg, #152236 0%, #0E131D 100%)',
        solidSurfaceColor: '#101724',
        accent: dynamicColorsEnabled ? dynamic.primary : '#38BDF8',
        accentSecondary: '#818CF8',
        isGlass: false,
      };
    case 'solid-pitch':
      return {
        backgroundGradient: '#050507',
        cardClass: 'bg-[#121318]',
        softGridStyle: '#101116',
        miniPlayerStyle: '#121318',
        solidSurfaceColor: '#121318',
        accent,
        accentSecondary: dynamicColorsEnabled ? dynamic.secondary : '#9CA3AF',
        isGlass: false,
      };
    case 'solid-slate':
      return {
        backgroundGradient: '#141821',
        cardClass: 'bg-[#1E2430]',
        softGridStyle: '#1A202B',
        miniPlayerStyle: '#1E2430',
        solidSurfaceColor: '#1E2430',
        accent: dynamicColorsEnabled ? dynamic.primary : '#60A5FA',
        accentSecondary: '#818CF8',
        isGlass: false,
      };
    case 'solid-espresso':
      return {
        backgroundGradient: '#16100E',
        cardClass: 'bg-[#221916]',
        softGridStyle: '#1D1513',
        miniPlayerStyle: '#221916',
        solidSurfaceColor: '#221916',
        accent: dynamicColorsEnabled ? dynamic.primary : '#F59E0B',
        accentSecondary: '#FB7185',
        isGlass: false,
      };
    case 'dynamic-artwork':
      return {
        backgroundGradient: `radial-gradient(ellipse 85% 24% at 50% 0%, ${dynamic.primary}26 0%, transparent 70%), linear-gradient(180deg, ${dynamic.surfaceTint} 0%, #0C0E16 48%, #07080C 100%)`,
        cardClass: 'bg-[#151822]',
        softGridStyle: `linear-gradient(180deg, ${dynamic.primary}12 0%, rgba(21,24,34,0.28) 100%)`,
        miniPlayerStyle: `linear-gradient(135deg, ${dynamic.surfaceTint} 0%, #11141E 100%)`,
        solidSurfaceColor: '#151822',
        accent: dynamic.primary,
        accentSecondary: dynamic.secondary,
        isGlass: false,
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
