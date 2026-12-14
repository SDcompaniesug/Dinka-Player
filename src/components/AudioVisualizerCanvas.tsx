import React, {useEffect, useRef} from 'react';
import {audioEngine} from '../lib/audioEngine';
import type {VisualizerMode} from '../types/audio';

interface AudioVisualizerCanvasProps {
  mode: VisualizerMode;
  isPlaying: boolean;
  coverArtUrl?: string;
  compact?: boolean;
  accentColor?: string;
  accentSecondary?: string;
}

export const AudioVisualizerCanvas: React.FC<AudioVisualizerCanvasProps> = ({
  mode,
  isPlaying,
  coverArtUrl,
  compact = false,
  accentColor = '#E5A478',
  accentSecondary = '#7DD3FC',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<Float32Array>(new Float32Array(64));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode === 'off') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const renderFrame = () => {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      if (width > 0 && height > 0) {
        ctx.clearRect(0, 0, width, height);

        const freqData = audioEngine.getFrequencyData();
        const timeData = audioEngine.getTimeDomainData();

        if (mode === 'spectrum') {
          const barCount = compact ? 40 : 56;
          const sampleRate = audioEngine.getSampleRate();
          const nyquist = sampleRate / 2;

          if (compact) {
            const centerY = height / 2;
            const slotWidth = width / barCount;
            const barWidth = Math.min(4, Math.max(2, slotWidth * 0.46));
            const tNow = performance.now() / 1000;

            ctx.strokeStyle = `${accentColor}26`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, centerY);
            ctx.lineTo(width, centerY);
            ctx.stroke();

            for (let i = 0; i < barCount; i++) {
              const minLog = Math.log10(32);
              const maxLog = Math.log10(16000);
              const freqLow = Math.pow(
                10,
                minLog + ((maxLog - minLog) * i) / barCount,
              );
              const freqHigh = Math.pow(
                10,
                minLog + ((maxLog - minLog) * (i + 1)) / barCount,
              );
              const binStart = Math.max(
                0,
                Math.floor((freqLow / nyquist) * freqData.length),
              );
              const binEnd = Math.min(
                freqData.length - 1,
                Math.max(
                  binStart,
                  Math.floor((freqHigh / nyquist) * freqData.length),
                ),
              );

              let peak = 0;
              for (let b = binStart; b <= binEnd; b++) {
                if (freqData[b] > peak) peak = freqData[b];
              }

              const fallbackMotion = isPlaying
                ? 0.14 +
                  0.34 *
                    (Math.sin(tNow * 5.2 + i * 0.44) * 0.5 + 0.5) *
                    (Math.cos(tNow * 3.1 - i * 0.65) * 0.5 + 0.5)
                : 0.08;
              const rawNorm = isPlaying ? Math.max(peak / 255, fallbackMotion) : 0.08;
              const normDist = Math.abs(i - (barCount - 1) / 2) / (barCount / 2);
              const envelope = 1 - normDist * normDist * 0.55;
              const targetH = Math.max(3, rawNorm * envelope * (height * 0.9));

              const prevH = peaksRef.current[i] || 3;
              const smoothH =
                targetH > prevH
                  ? prevH + (targetH - prevH) * 0.36
                  : prevH + (targetH - prevH) * 0.18;
              peaksRef.current[i] = smoothH;

              const x = i * slotWidth + (slotWidth - barWidth) / 2;
              const y = centerY - smoothH / 2;

              const grad = ctx.createLinearGradient(0, y, 0, y + smoothH);
              grad.addColorStop(0, accentColor);
              grad.addColorStop(0.5, '#ffffff');
              grad.addColorStop(1, accentSecondary);

              ctx.globalAlpha = 0.35 + envelope * 0.65;
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.roundRect(x, y, barWidth, smoothH, barWidth / 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          } else {
            const gap = 4;
            const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

            for (let i = 0; i < barCount; i++) {
              const minLog = Math.log10(28);
              const maxLog = Math.log10(18000);
              const freqLow = Math.pow(
                10,
                minLog + ((maxLog - minLog) * i) / barCount,
              );
              const freqHigh = Math.pow(
                10,
                minLog + ((maxLog - minLog) * (i + 1)) / barCount,
              );
              const binStart = Math.max(
                0,
                Math.floor((freqLow / nyquist) * freqData.length),
              );
              const binEnd = Math.min(
                freqData.length - 1,
                Math.max(
                  binStart,
                  Math.floor((freqHigh / nyquist) * freqData.length),
                ),
              );

              let peak = 0;
              for (let b = binStart; b <= binEnd; b++) {
                if (freqData[b] > peak) peak = freqData[b];
              }

              const normalized = isPlaying ? peak / 255 : 0.08;
              const barHeight = Math.max(3, normalized * (height - 18));

              if (barHeight > peaksRef.current[i]) {
                peaksRef.current[i] = barHeight;
              } else {
                peaksRef.current[i] = Math.max(barHeight, peaksRef.current[i] - 0.9);
              }

              const x = i * (barWidth + gap);
              const y = height - barHeight;

              const grad = ctx.createLinearGradient(0, y, 0, height);
              grad.addColorStop(0, '#ffffff');
              grad.addColorStop(0.28, accentColor);
              grad.addColorStop(1, 'rgba(255, 255, 255, 0.16)');

              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.roundRect(x, y, barWidth, barHeight, [3, 3, 0, 0]);
              ctx.fill();

              if (peaksRef.current[i] > 5) {
                ctx.fillStyle = 'rgba(244, 244, 245, 0.72)';
                ctx.fillRect(x, height - peaksRef.current[i] - 3, barWidth, 1.5);
              }
            }
          }
        } else if (mode === 'waveform') {
          const midY = height / 2;
          ctx.lineWidth = compact ? 2.2 : 2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = accentColor;
          ctx.beginPath();

          const step = Math.max(1, Math.floor(timeData.length / Math.max(32, width / 3)));
          let x = 0;
          const totalPts = Math.ceil(timeData.length / step);
          const dx = width / Math.max(1, totalPts - 1);
          const tNow = performance.now() / 1000;

          for (let idx = 0, i = 0; i < timeData.length; i += step, idx++) {
            const raw = (timeData[i] - 128) / 128;
            const gentleWave =
              isPlaying && Math.abs(raw) < 0.015
                ? Math.sin(idx * 0.45 - tNow * 6) * 0.22
                : 0;
            const v = isPlaying ? raw + gentleWave : 0;
            const y = midY + v * (height * (compact ? 0.44 : 0.42));
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            x += dx;
          }
          ctx.stroke();

          ctx.lineTo(width, midY);
          ctx.lineTo(0, midY);
          ctx.closePath();
          const fillGrad = ctx.createLinearGradient(0, 0, 0, height);
          fillGrad.addColorStop(0, `${accentColor}0D`);
          fillGrad.addColorStop(0.5, `${accentColor}38`);
          fillGrad.addColorStop(1, `${accentColor}0D`);
          ctx.fillStyle = fillGrad;
          ctx.fill();
        } else if (mode === 'radial') {
          const cx = width / 2;
          const cy = height / 2;
          const baseRadius = Math.min(width, height) * 0.27;
          const maxExtend = Math.min(width, height) * 0.19;
          const spokes = 72;

          // Subtle concentric ring guide
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
          ctx.stroke();

          for (let i = 0; i < spokes; i++) {
            const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
            const bin = Math.floor((i / spokes) * (freqData.length * 0.55));
            const val = isPlaying ? freqData[bin] / 255 : 0.06;
            const len = 4 + val * maxExtend;

            const x1 = cx + Math.cos(angle) * (baseRadius + 4);
            const y1 = cy + Math.sin(angle) * (baseRadius + 4);
            const x2 = cx + Math.cos(angle) * (baseRadius + 4 + len);
            const y2 = cy + Math.sin(angle) * (baseRadius + 4 + len);

            ctx.strokeStyle =
              val > 0.55
                ? '#f3d59b'
                : `rgba(212, 163, 89, ${0.32 + val * 0.68})`;
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [mode, isPlaying, compact, accentColor, accentSecondary]);

  if (mode === 'off') {
    return null;
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-label="Real-time audio frequency visualizer"
      />
      {mode === 'radial' && coverArtUrl && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <img
            src={coverArtUrl}
            alt="Album artwork"
            referrerPolicy="no-referrer"
            className="w-28 h-28 sm:w-36 sm:h-36 rounded-full object-cover border border-amber-400/30 shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
