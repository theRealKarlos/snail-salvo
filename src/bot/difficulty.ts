export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultySettings {
  angleError: number;
  powerError: number;
  pickFrom: number;
  walks: number[];
}

export const DIFFICULTIES: Record<Difficulty, DifficultySettings> = {
  easy: { angleError: 0.14, powerError: 0.12, pickFrom: 8, walks: [0] },
  normal: { angleError: 0.05, powerError: 0.05, pickFrom: 3, walks: [0] },
  hard: { angleError: 0.008, powerError: 0.008, pickFrom: 1, walks: [0, -60, 60] },
};
