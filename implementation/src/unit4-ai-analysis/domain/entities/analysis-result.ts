import { Intent, InputClarity } from '../value-objects/intent';
import { ExtractedKeyword, ExpandedKeyword } from './extracted-keyword';

export interface AnalysisResult {
  analysisId: string;
  intent: Intent;
  inputClarity: InputClarity;
  keywords: ExtractedKeyword[];
  expandedKeywords: ExpandedKeyword[];
  modelUsed: string;
  processingTime: number;
  degraded: boolean;
}

export function createAnalysisResult(params: {
  analysisId: string;
  intent: Intent;
  inputClarity: InputClarity;
  keywords: ExtractedKeyword[];
  expandedKeywords: ExpandedKeyword[];
  modelUsed: string;
  processingTime: number;
  degraded?: boolean;
}): AnalysisResult {
  return {
    ...params,
    degraded: params.degraded ?? false,
  };
}
