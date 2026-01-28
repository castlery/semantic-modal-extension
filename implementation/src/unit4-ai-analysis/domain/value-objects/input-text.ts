export type Language = 'zh' | 'en' | 'auto';

export interface InputText {
  rawText: string;
  cleanedText: string;
  language: Language;
}

/**
 * 创建输入文本值对象
 */
export function createInputText(rawText: string, language?: Language): InputText {
  const cleanedText = cleanText(rawText);
  const detectedLanguage = language || detectLanguage(cleanedText);
  
  return {
    rawText,
    cleanedText,
    language: detectedLanguage,
  };
}

/**
 * 清理文本
 */
function cleanText(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')  // 合并连续空格
    .replace(/[\x00-\x1F\x7F]/g, '');  // 移除控制字符
}

/**
 * 检测语言
 */
function detectLanguage(text: string): Language {
  // 简单的中文检测：检查中文字符比例
  const chineseChars = text.match(/[\u4e00-\u9fa5]/g) || [];
  const ratio = chineseChars.length / text.length;
  
  return ratio > 0.3 ? 'zh' : 'en';
}
