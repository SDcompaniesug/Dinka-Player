import type {EqPreset} from '../types/audio';

export const EQ_BANDS = [
  {frequency: 32, label: '32'},
  {frequency: 64, label: '64'},
  {frequency: 125, label: '125'},
  {frequency: 250, label: '250'},
  {frequency: 500, label: '500'},
  {frequency: 1000, label: '1K'},
  {frequency: 2000, label: '2K'},
  {frequency: 4000, label: '4K'},
  {frequency: 8000, label: '8K'},
  {frequency: 16000, label: '16K'},
] as const;

export const FACTORY_EQ_PRESETS: EqPreset[] = [
  {
    id: 'flat',
    name: 'Flat Reference',
    preamp: 0,
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'audiophile',
    name: 'Audiophile',
    preamp: -1,
    gains: [2.5, 2, 1, 0, -0.5, 0, 1.5, 2.5, 3, 2],
  },
  {
    id: 'warm-analog',
    name: 'Warm Analog',
    preamp: -1.5,
    gains: [3.5, 3, 2, 1, 0.5, -0.5, -1, 0.5, 1.5, 1],
  },
  {
    id: 'basshead',
    name: 'Sub Bass',
    preamp: -3,
    gains: [6.5, 5.5, 4, 2, 0, -0.5, 0.5, 1.5, 2, 1.5],
  },
  {
    id: 'vocal-clarity',
    name: 'Vocal Presence',
    preamp: -1,
    gains: [-2, -1, 0, 1.5, 3, 4, 3.5, 2, 1, 0.5],
  },
  {
    id: 'acoustic',
    name: 'Acoustic Room',
    preamp: -1,
    gains: [2, 1.5, 1, 0.5, 1.5, 2, 2.5, 3, 2.5, 1.5],
  },
  {
    id: 'electronic',
    name: 'Electronic',
    preamp: -2.5,
    gains: [5, 4, 2, 0, -1.5, 0.5, 2, 3.5, 4.5, 4],
  },
  {
    id: 'jazz',
    name: 'Late Night Jazz',
    preamp: -1,
    gains: [2.5, 2, 1, 1.5, -0.5, 1, 2, 2.5, 2, 1.5],
  },
  {
    id: 'rock',
    name: 'Studio Rock',
    preamp: -2,
    gains: [4, 3, 1.5, -1, -1.5, 0.5, 2.5, 3.5, 4, 3],
  },
];
