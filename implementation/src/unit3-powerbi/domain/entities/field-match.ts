import { FieldReference } from '../value-objects/field-reference';
import { MatchScore, RecommendLevel } from '../value-objects/match-score';

export interface FieldMatch {
  matchId: string;
  fieldReference: FieldReference;
  fieldName: string;
  displayName: string;
  dataType: string;
  tableName: string;
  datasetName: string;
  description?: string;
  matchScore: MatchScore;
  recommendLevel: RecommendLevel;
  recommendReason: string;
  isSelected: boolean;
  isDuplicate: boolean;
}

export function createFieldMatch(params: {
  matchId: string;
  fieldReference: FieldReference;
  fieldName: string;
  displayName: string;
  dataType: string;
  tableName: string;
  datasetName: string;
  matchScore: MatchScore;
  recommendReason: string;
  description?: string;
  isDuplicate?: boolean;
}): FieldMatch {
  return {
    ...params,
    recommendLevel: params.matchScore.level,
    isSelected: false,
    isDuplicate: params.isDuplicate ?? false,
  };
}
