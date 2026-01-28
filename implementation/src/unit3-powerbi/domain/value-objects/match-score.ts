export type RecommendLevel = 'high' | 'medium' | 'low';

export interface MatchScore {
  value: number; // 0.0 - 1.0
  level: RecommendLevel;
}

export function createMatchScore(value: number): MatchScore {
  const clampedValue = Math.max(0, Math.min(1, value));
  let level: RecommendLevel;
  
  if (clampedValue > 0.8) {
    level = 'high';
  } else if (clampedValue >= 0.5) {
    level = 'medium';
  } else {
    level = 'low';
  }
  
  return { value: clampedValue, level };
}
