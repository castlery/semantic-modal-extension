/**
 * AI Analysis Service - API Server
 * Port: 3003
 * 支持 Qwen 大模型和规则引擎
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { TextAnalysisService } from '../unit4-ai-analysis/domain/services/text-analysis.service';
import { QwenClient } from '../unit4-ai-analysis/infrastructure/qwen-client';

const app = express();
const PORT = 3003;

// Qwen API 配置
const QWEN_API_KEY = 'sk-da8abbcb3893477cae7f08ba7a7cb065';

// Middleware
app.use(cors());
app.use(express.json());

// 初始化服务
const textAnalysisService = new TextAnalysisService();
const qwenClient = new QwenClient({ 
  apiKey: QWEN_API_KEY,
  model: 'qwen-turbo',
});

// 当前使用的模型
let currentModel = 'qwen';

// 日志中间件
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ============================================
// API Routes
// ============================================

// 分析用户输入
app.post('/api/v1/analyze', async (req: Request, res: Response) => {
  const { text, language, context } = req.body;
  console.log('[API] /analyze called with:', { text, language, model: currentModel });

  if (!text || text.trim() === '') {
    console.log('[API] Error: Empty text');
    return res.status(400).json({ 
      error: 'AI_001', 
      message: '输入文本不能为空' 
    });
  }

  try {
    let result;
    const startTime = Date.now();

    if (currentModel === 'qwen') {
      console.log('[API] Using Qwen model...');
      // 使用 Qwen 大模型
      const qwenResult = await qwenClient.analyzeFieldRequest(
        text, 
        context?.availableFields
      );
      
      result = {
        analysisId: `qwen-${Date.now()}`,
        intent: { type: qwenResult.intent || 'query', confidence: 0.9 },
        inputClarity: qwenResult.inputClarity || 'fuzzy',
        keywords: (qwenResult.keywords || []).map((k: any) => ({
          original: k.original,
          normalized: k.normalized,
          confidence: k.confidence || 0.8,
          type: k.type || 'unknown',
          reason: k.reason || 'AI 分析',
        })),
        expandedKeywords: [],
        modelUsed: 'qwen-turbo',
        processingTime: Date.now() - startTime,
        degraded: false,
      };
    } else {
      console.log('[API] Using rule-based model...');
      // 使用规则引擎
      result = textAnalysisService.analyze({
        text,
        language,
        context: {
          availableFields: context?.availableFields || [],
        },
      });
    }

    console.log('[API] Analysis result:', JSON.stringify(result, null, 2));
    res.json(result);
  } catch (error: any) {
    console.error('[API] Analysis error:', error);
    
    // 降级到规则引擎
    console.log('[API] Falling back to rule-based model...');
    try {
      const fallbackResult = textAnalysisService.analyze({
        text,
        language,
        context: {
          availableFields: context?.availableFields || [],
        },
      });
      res.json({
        ...fallbackResult,
        degraded: true,
        degradeReason: error.message,
      });
    } catch (fallbackError) {
      res.status(500).json({ 
        error: 'AI_004', 
        message: '分析处理失败: ' + error.message 
      });
    }
  }
});

// 对话接口 (用于 Modal 中的对话)
app.post('/api/v1/chat', async (req: Request, res: Response) => {
  const { message, history } = req.body;
  console.log('[API] /chat called with:', { message, historyLength: history?.length });

  if (!message || message.trim() === '') {
    return res.status(400).json({ error: 'EMPTY_MESSAGE' });
  }

  try {
    const messages = [
      { 
        role: 'system' as const, 
        content: '你是一个 Power BI 数据分析助手，帮助用户查询和分析数据。请用简洁友好的方式回答问题。' 
      },
      ...(history || []).map((h: any) => ({
        role: h.role as 'user' | 'assistant',
        content: h.content,
      })),
      { role: 'user' as const, content: message },
    ];

    const response = await qwenClient.chat(messages);
    console.log('[API] Chat response:', response.substring(0, 100) + '...');

    res.json({
      message: response,
      timestamp: Date.now(),
    });
  } catch (error: any) {
    console.error('[API] Chat error:', error);
    res.status(500).json({ 
      error: 'CHAT_ERROR', 
      message: error.message 
    });
  }
});

// 获取可用模型列表
app.get('/api/v1/models', (_req: Request, res: Response) => {
  console.log('[API] /models called');
  res.json({
    models: [
      {
        modelId: 'qwen',
        name: 'Qwen Turbo',
        provider: 'Alibaba Cloud',
        status: 'Available',
        isDefault: currentModel === 'qwen',
      },
      {
        modelId: 'rule-based',
        name: '规则引擎 (内置)',
        provider: 'Built-in',
        status: 'Available',
        isDefault: currentModel === 'rule-based',
      },
    ],
    currentModel,
  });
});

// 切换模型
app.put('/api/v1/models/current', (req: Request, res: Response) => {
  const { modelId } = req.body;
  console.log('[API] Switching model to:', modelId);
  
  if (!['qwen', 'rule-based'].includes(modelId)) {
    return res.status(400).json({
      error: 'AI_005',
      message: '不支持的模型',
    });
  }

  currentModel = modelId;
  console.log('[API] Model switched to:', currentModel);

  res.json({
    success: true,
    currentModel,
  });
});

// 健康检查
app.get('/api/v1/health', async (_req: Request, res: Response) => {
  console.log('[API] /health called');
  
  let qwenStatus = 'unknown';
  try {
    const health = await qwenClient.healthCheck();
    qwenStatus = health.status;
  } catch (e) {
    qwenStatus = 'error';
  }

  res.json({ 
    status: 'healthy', 
    service: 'ai-analysis', 
    port: PORT,
    currentModel,
    qwenStatus,
  });
});

// 错误处理
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API] Unhandled error:', err);
  res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`\n🤖 AI Analysis Service running on http://localhost:${PORT}`);
  console.log(`   Current model: ${currentModel}`);
  console.log(`   Health check: http://localhost:${PORT}/api/v1/health`);
  console.log(`   Analyze: POST http://localhost:${PORT}/api/v1/analyze`);
  console.log(`   Chat: POST http://localhost:${PORT}/api/v1/chat\n`);
});

export default app;
