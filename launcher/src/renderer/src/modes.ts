import type { Preset } from '../../common/api';

/** The ways a Fabric instance can be set up. */
export const MODES: { id: Preset; name: string; text: string }[] = [
  { id: 'balanced', name: 'Balanced', text: 'DK mods. Keeps clouds, weather and animations, with a comfortable view distance.' },
  { id: 'maxfps', name: 'Max FPS', text: 'DK mods. Fewest particles, no clouds or animations, short view distance.' },
  { id: 'nomods', name: 'No mods', text: 'Plain Fabric with nothing added. You can still add your own with the Mods button.' },
];

export const modeName = (preset: Preset): string => MODES.find((mode) => mode.id === preset)!.name;
