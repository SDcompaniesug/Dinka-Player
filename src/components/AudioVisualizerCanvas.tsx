import React, {useEffect, useRef} from 'react';
import {audioEngine} from '../lib/audioEngine';
import type {VisualizerMode} from '../types/audio';

interface AudioVisualizerCanvasProps {
  mode: VisualizerMode;
  isPlaying: boolean;
  coverArtUrl?: string;
  compact?: boolean;
}

export const AudioVisualizerCanvas: React.FC<AudioVisualizerCanvasProps> = ({
  mode,
  isPlaying,
  coverArtUrl,
  compact = false,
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
          const barCount = compact ? 32 : 56;
          const gap = compact ? 2.5 : 4;
          const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);
          const sampleRate = audioEngine.getSampleRate();
          const nyquist = sampleRate / 2;

          for (let i = 0; i < barCount; i++) {
            // Logarithmic frequency mapping from 28Hz to 18kHz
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

            const normalized = isPlaying ? peak / 255 : 0.04;
            const barHeight = Math.max(3, normalized * (height - (compact ? 4 : 18)));

            // Smooth peak hold decay
            if (barHeight > peaksRef.current[i]) {
              peaksRef.current[i] = barHeight;
            } else {
              peaksRef.current[i] = Math.max(
                barHeight,
                peaksRef.current[i] - (compact ? 0.6 : 0.9),
              );
            }

            const x = i * (barWidth + gap);
            const y = height - barHeight;

            const grad = ctx.createLinearGradient(0, y, 0, height);
            grad.addColorStop(0, '#f3d59b');
            grad.addColorStop(0.45, '#d4a359');
            grad.addColorStop(1, 'rgba(212, 163, 89, 0.22)');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, barHeight, [3, 3, 0, 0]);
            ctx.fill();

            if (!compact && peaksRef.current[i] > 5) {
              ctx.fillStyle = 'rgba(244, 244, 245, 0.72)';
              ctx.fillRect(x, height - peaksRef.current[i] - 3, barWidth, 1.5);
            }
          }
        } else if (mode === 'waveform') {
          const midY = height / 2;
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#e5b869';
          ctx.beginPath();

          const step = Math.max(1, Math.floor(timeData.length / width));
          let x = 0;
          for (let i = 0; i < timeData.length; i += step) {
            const v = isPlaying ? (timeData[i] - 128) / 128 : 0;
            const y = midY + v * (height * 0.42);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            x += width / (timeData.length / step);
          }
          ctx.stroke();

          // Subtle mirrored RMS fill
          ctx.lineTo(width, midY);
          ctx.lineTo(0, midY);
          ctx.closePath();
          const fillGrad = ctx.createLinearGradient(0, 0, 0, height);
          fillGrad.addColorStop(0, 'rgba(212, 163, 89, 0.04)');
          fillGrad.addColorStop(0.5, 'rgba(212, 163, 89, 0.18)');
          fillGrad.addColorStop(1, 'rgba(212, 163, 89, 0.04)');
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
  }, [mode, isPlaying, compact]);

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
