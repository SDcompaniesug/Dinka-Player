import React, {useState} from 'react';
import {Plus, RotateCcw, ShieldCheck, Trash2, Waves} from 'lucide-react';
import {EQ_BANDS, FACTORY_EQ_PRESETS} from '../lib/eqPresets';
import type {AudioEngineSettings, EqPreset} from '../types/audio';

interface EqualizerPanelProps {
  settings: AudioEngineSettings;
  customPresets: EqPreset[];
  onChange: (next: AudioEngineSettings) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
}

export const EqualizerPanel: React.FC<EqualizerPanelProps> = ({
  settings,
  customPresets,
  onChange,
  onSaveCustomPreset,
  onDeleteCustomPreset,
}) => {
  const [newPresetName, setNewPresetName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);

  const allPresets = [...FACTORY_EQ_PRESETS, ...customPresets];

  const handleSelectPreset = (preset: EqPreset) => {
    onChange({
      ...settings,
      eqEnabled: true,
      activePresetId: preset.id,
      preamp: preset.preamp,
      gains: [...preset.gains],
    });
  };

  const handleBandChange = (index: number, value: number) => {
    const nextGains = [...settings.gains];
    nextGains[index] = value;
    onChange({
      ...settings,
      eqEnabled: true,
      activePresetId: 'custom',
      gains: nextGains,
    });
  };

  const handleResetFlat = () => {
    onChange({
      ...settings,
      eqEnabled: true,
      activePresetId: 'flat',
      preamp: 0,
      gains: new Array(10).fill(0),
      bassBoost: 0,
      spatialWidth: 0,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    onSaveCustomPreset(trimmed);
    setNewPresetName('');
    setShowSaveInput(false);
  };

  // Build smooth SVG frequency response curve path across the 10 bands
  const svgWidth = 600;
  const svgHeight = 96;
  const points = settings.gains.map((g, i) => {
    const x = 24 + (i / (EQ_BANDS.length - 1)) * (svgWidth - 48);
    const effective = settings.eqEnabled ? g : 0;
    const y = svgHeight / 2 - (effective / 12) * (svgHeight / 2 - 12);
    return {x, y};
  });

  const pathD = points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${svgHeight} L ${points[0].x} ${svgHeight} Z`;

  return (
    <div className="space-y-6">
      {/* Top EQ Header & Master Bypass */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-zinc-100">
            10-Band Parametric Equalizer
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Real-time Web Audio biquad filter bank with soft peak limiter and
            crossfade calibration.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onChange({...settings, eqEnabled: !settings.eqEnabled})
            }
            className={`px-4 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              settings.eqEnabled
                ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {settings.eqEnabled ? 'EQ Active' : 'EQ Bypassed'}
          </button>

          <button
            type="button"
            onClick={handleResetFlat}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Flat</span>
          </button>
        </div>
      </div>

      {/* Sound Profile Presets */}
      <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <span className="text-xs font-medium text-zinc-400">
            Sound Profiles
          </span>
          <button
            type="button"
            onClick={() => setShowSaveInput((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Save Custom Profile</span>
          </button>
        </div>

        {showSaveInput && (
          <form onSubmit={handleSave} className="mb-4 flex items-center gap-2">
            <input
              type="text"
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              placeholder="Profile name (e.g. IEM Reference)"
              className="flex-1 min-w-0 rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/50"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              Save
            </button>
          </form>
        )}

        <div className="flex flex-wrap gap-2">
          {allPresets.map((preset) => {
            const active = settings.activePresetId === preset.id;
            return (
              <div key={preset.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    preset.isCustom ? 'rounded-l-lg' : 'rounded-lg'
                  } ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-zinc-950/70 border-white/[0.08] text-zinc-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {preset.name}
                </button>
                {preset.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomPreset(preset.id)}
                    aria-label={`Delete preset ${preset.name}`}
                    className="px-2 py-1.5 rounded-r-lg border border-l-0 border-white/[0.08] bg-zinc-950/70 text-zinc-500 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Response Curve + 10-Band Fader Bank */}
      <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-4 sm:p-6 space-y-5">
        {/* Frequency Curve Visualization */}
        <div className="relative h-24 w-full rounded-xl bg-zinc-950/90 border border-white/[0.06] overflow-hidden">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="eqCurveFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d4a359" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#d4a359" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            <line
              x1="0"
              y1={svgHeight / 2}
              x2={svgWidth}
              y2={svgHeight / 2}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 4"
            />
            <path d={areaD} fill="url(#eqCurveFill)" />
            <path
              d={pathD}
              fill="none"
              stroke={settings.eqEnabled ? '#e5b869' : '#52525b'}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {points.map((pt, i) => (
              <circle
                key={EQ_BANDS[i].frequency}
                cx={pt.x}
                cy={pt.y}
                r="3.5"
                fill={settings.eqEnabled ? '#f3d59b' : '#71717a'}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute top-2 left-3 text-[11px] font-mono-nums text-zinc-500">
            +12 dB
          </div>
          <div className="pointer-events-none absolute bottom-2 left-3 text-[11px] font-mono-nums text-zinc-500">
            -12 dB
          </div>
        </div>

        {/* 10 Vertical Sliders + Preamp */}
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[600px] grid grid-cols-11 gap-2 items-end">
            {/* Preamp Band */}
            <div className="flex flex-col items-center gap-2 pr-2 border-r border-white/[0.08]">
              <span className="text-[11px] font-mono-nums text-amber-300">
                {settings.preamp > 0 ? `+${settings.preamp.toFixed(1)}` : settings.preamp.toFixed(1)}
              </span>
              <div className="h-36 flex items-center justify-center">
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={settings.preamp}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      preamp: parseFloat(e.target.value),
                    })
                  }
                  aria-label="Preamp gain"
                  className="studio-range w-32 -rotate-90"
                />
              </div>
              <span className="text-[11px] font-medium text-zinc-400">PRE</span>
            </div>

            {/* 10 EQ Frequency Bands */}
            {EQ_BANDS.map((band, idx) => {
              const val = settings.gains[idx] ?? 0;
              return (
                <div
                  key={band.frequency}
                  className="flex flex-col items-center gap-2"
                >
                  <span
                    className={`text-[11px] font-mono-nums ${
                      val !== 0 && settings.eqEnabled
                        ? 'text-zinc-100'
                        : 'text-zinc-500'
                    }`}
                  >
                    {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                  </span>
                  <div className="h-36 flex items-center justify-center">
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={val}
                      onChange={(e) =>
                        handleBandChange(idx, parseFloat(e.target.value))
                      }
                      aria-label={`${band.label} Hz band`}
                      className="studio-range w-32 -rotate-90"
                    />
                  </div>
                  <span className="text-[11px] font-mono-nums text-zinc-400">
                    {band.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* DSP Modules: Bass Boost, Spatializer, Crossfade, Limiter */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-zinc-200">
                Sub-Bass Shelf (92 Hz)
              </span>
              <span className="text-xs font-mono-nums text-amber-300">
                +{settings.bassBoost.toFixed(1)} dB
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={settings.bassBoost}
              onChange={(e) =>
                onChange({
                  ...settings,
                  bassBoost: parseFloat(e.target.value),
                })
              }
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-zinc-200">
                Stereo Stage Spatializer
              </span>
              <span className="text-xs font-mono-nums text-amber-300">
                {settings.spatialWidth}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={2}
              value={settings.spatialWidth}
              onChange={(e) =>
                onChange({
                  ...settings,
                  spatialWidth: parseInt(e.target.value, 10),
                })
              }
              className="studio-range w-full"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-zinc-200">
                <Waves className="w-4 h-4 text-amber-300" />
                <span>Seamless Dual-Deck Crossfade</span>
              </span>
              <span className="text-xs font-mono-nums text-amber-300">
                {settings.crossfadeSeconds === 0
                  ? 'Off (Gapless)'
                  : `${settings.crossfadeSeconds}s`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={settings.crossfadeSeconds}
              onChange={(e) =>
                onChange({
                  ...settings,
                  crossfadeSeconds: parseInt(e.target.value, 10),
                })
              }
              className="studio-range w-full"
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              Equal-power cosine transition blends outgoing and incoming tracks
              without volume dips.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <div>
                <div className="text-sm font-medium text-zinc-200">
                  Soft Clipping Limiter
                </div>
                <div className="text-xs text-zinc-500">
                  Protects headroom during heavy EQ boosts
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({...settings, limiterEnabled: !settings.limiterEnabled})
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                settings.limiterEnabled
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  : 'bg-zinc-950 border-white/10 text-zinc-400'
              }`}
            >
              {settings.limiterEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
