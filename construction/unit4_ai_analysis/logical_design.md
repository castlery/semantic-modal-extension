# Unit 4: AI Analysis Service - 逻辑设计

## 概述

AI 分析服务的逻辑设计，基于 Express.js + MongoDB + 内存 EventEmitter 架构。负责解析用户自然语言输入，提取数据字段需求。

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      AI Analysis Service (Port: 3003)                    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                        API Layer (Express.js)                    │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │AnalyzeRouter │  │ ModelRouter  │  │ HealthRouter │           │    │
│  │  └──────┬───────┘  └──────┬───────┘  └──────────────┘           │    │
│  └─────────┼─────────────────┼─────────────────────────────────────┘    │
│            │                 │                                           │
│            ▼                 ▼                                           │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Application Layer                           │    │
│  │  ┌────────────────┐  ┌────────────────┐                         │    │
│  │  │AnalyzeUseCases │  │ ModelUseCases  │                         │    │
│  │  └────────┬───────┘  └────────┬───────┘                         │    │
│  └───────────┼───────────────────┼─────────────────────────────────┘    │
│              │                   │                                       │
│              ▼                   ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                        Domain Layer                              │    │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │    │
│  │  │TextAnalysisSvc  │  │KeywordExtractSvc│  │ModelMgmtSvc     │  │    │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────┘  │    │
│  │  ┌─────────────────┐                                            │    │
│  │  │PromptBuildingSvc│                                            │    │
│  │  └─────────────────┘                                            │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                    │                                     │
│                                    ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Infrastructure Layer                         │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │AnalysisRepo  │  │  ModelRepo   │  │ PromptRepo   │           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  │  ┌──────────────┐  ┌──────────────┐                             │    │
│  │  │ OllamaClient │  │ OpenAIClient │                             │    │
│  │  └──────────────┘  └──────────────┘                             │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Event Bus (EventEmitter)                    │    │
│  │  Events: AnalysisCompleted, ModelSwitched, FallbackTriggered    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
          │                              │
          ▼                              ▼
┌──────────────────┐          ┌──────────────────┐
│  Ollama (Local)  │          │  OpenAI API      │
│  qwen2.5-coder   │          │  (Optional)      │
└──────────────────┘          └──────────────────┘
```


---

## 目录结构

```
ai-analysis-service/
├── src/
│   ├── api/                              # API 层
│   │   ├── routes/
│   │   │   ├── analyze.routes.ts         # 分析路由
│   │   │   ├── model.routes.ts           # 模型管理路由
│   │   │   └── health.routes.ts          # 健康检查
│   │   ├── controllers/
│   │   │   ├── analyze.controller.ts
│   │   │   └── model.controller.ts
│   │   ├── middlewares/
│   │   │   ├── error.middleware.ts
│   │   │   └── logging.middleware.ts
│   │   └── validators/
│   │       └── analyze.validator.ts
│   │
│   ├── application/                      # 应用层
│   │   ├── use-cases/
│   │   │   ├── analyze-text.use-case.ts
│   │   │   ├── get-models.use-case.ts
│   │   │   ├── switch-model.use-case.ts
│   │   │   └── health-check.use-case.ts
│   │   └── dtos/
│   │       ├── analyze.dto.ts
│   │       └── model.dto.ts
│   │
│   ├── domain/                           # 领域层
│   │   ├── aggregates/
│   │   │   ├── analysis/
│   │   │   │   ├── analysis-request.aggregate.ts
│   │   │   │   ├── analysis-result.entity.ts
│   │   │   │   ├── extracted-keyword.entity.ts
│   │   │   │   └── expanded-keyword.entity.ts
│   │   │   ├── model/
│   │   │   │   ├── ai-model.aggregate.ts
│   │   │   │   ├── model-config.vo.ts
│   │   │   │   └── model-metrics.entity.ts
│   │   │   └── prompt/
│   │   │       ├── prompt-template.aggregate.ts
│   │   │       └── output-schema.vo.ts
│   │   ├── value-objects/
│   │   │   ├── analysis-id.vo.ts
│   │   │   ├── input-text.vo.ts
│   │   │   ├── intent.vo.ts
│   │   │   ├── input-clarity.vo.ts
│   │   │   └── confidence.vo.ts
│   │   ├── services/
│   │   │   ├── text-analysis.service.ts
│   │   │   ├── keyword-extraction.service.ts
│   │   │   ├── model-management.service.ts
│   │   │   └── prompt-building.service.ts
│   │   ├── events/
│   │   │   ├── analysis-completed.event.ts
│   │   │   ├── model-switched.event.ts
│   │   │   └── fallback-triggered.event.ts
│   │   └── repositories/
│   │       ├── analysis.repository.interface.ts
│   │       ├── model.repository.interface.ts
│   │       └── prompt.repository.interface.ts
│   │
│   ├── infrastructure/                   # 基础设施层
│   │   ├── database/
│   │   │   ├── mongodb.connection.ts
│   │   │   └── models/
│   │   │       ├── analysis.model.ts
│   │   │       ├── ai-model.model.ts
│   │   │       └── prompt-template.model.ts
│   │   ├── repositories/
│   │   │   ├── analysis.repository.impl.ts
│   │   │   ├── model.repository.impl.ts
│   │   │   └── prompt.repository.impl.ts
│   │   ├── llm-clients/
│   │   │   ├── ollama.client.ts
│   │   │   ├── openai.client.ts
│   │   │   └── llm-client.interface.ts
│   │   ├── fallback/
│   │   │   └── simple-tokenizer.ts
│   │   └── event-bus/
│   │       └── event-emitter.ts
│   │
│   ├── config/
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   └── llm.config.ts
│   │
│   └── app.ts
│
├── prompts/                              # Prompt 模板文件
│   ├── zh/
│   │   └── field-extraction.prompt.txt
│   └── en/
│       └── field-extraction.prompt.txt
│
├── tests/
├── package.json
└── tsconfig.json
```

---

## 模块设计

### 1. API 层

#### 1.1 路由定义

| 方法 | 路径 | 控制器方法 | 描述 |
|------|------|------------|------|
| POST | /api/v1/analyze | AnalyzeController.analyze | 分析用户输入 |
| GET | /api/v1/models | ModelController.list | 获取模型列表 |
| PUT | /api/v1/models/current | ModelController.switch | 切换当前模型 |
| GET | /api/v1/health | HealthController.check | 健康检查 |

---

### 2. 应用层

#### 2.1 核心用例设计

##### AnalyzeTextUseCase
```
输入: { text, language?, context? }
输出: { analysis, model, processingTime }

流程:
1. 预处理输入文本
   - 清理特殊字符
   - 检测语言（如果未指定）
2. 获取当前 AI 模型
3. 选择对应语言的 Prompt 模板
4. 构建完整 Prompt
5. 调用 LLM 客户端
6. 解析 LLM 返回的 JSON
7. 提取关键词和意图
8. 判断输入明确程度
9. 如果模糊，生成扩展关键词
10. 创建 AnalysisRequest 记录
11. 发布 AnalysisCompleted 事件
12. 返回分析结果

异常处理:
- 如果 LLM 调用失败，触发降级策略
- 如果 JSON 解析失败，重试一次
```

##### GetModelsUseCase
```
输入: 无
输出: { models, currentModel }

流程:
1. 从 ModelRepository 获取所有模型配置
2. 对每个模型执行快速健康检查
3. 更新模型状态
4. 返回模型列表和当前默认模型
```

##### SwitchModelUseCase
```
输入: { modelId }
输出: { success, currentModel }

流程:
1. 验证目标模型存在
2. 执行目标模型健康检查
3. 如果健康，更新 isDefault 标记
4. 发布 ModelSwitched 事件
5. 返回切换结果
```

---

### 3. 领域层

#### 3.1 文本分析算法

##### TextAnalysisService.analyze()
```
算法流程:

1. 预处理
   inputText = preprocessText(rawText)
   - 去除首尾空格
   - 合并连续空格
   - 移除特殊控制字符

2. 语言检测
   if language not specified:
     language = detectLanguage(inputText)
     - 检测中文字符比例
     - 如果 > 30% 中文字符，判定为 zh
     - 否则判定为 en

3. 构建 Prompt
   template = promptRepo.findActive(language)
   prompt = buildPrompt(template, inputText, context)

4. 调用 LLM
   try:
     response = llmClient.generate(prompt)
     result = parseJSON(response)
   catch:
     // 降级处理
     result = fallbackAnalysis(inputText)

5. 提取关键词
   keywords = extractKeywords(result, context.availableFields)

6. 判断明确程度
   clarity = determineClarity(keywords, inputText)

7. 扩展关键词（如果模糊）
   if clarity == "fuzzy":
     expandedKeywords = expandKeywords(keywords, language)

8. 返回结果
   return {
     intent: result.intent,
     inputClarity: clarity,
     keywords: keywords,
     expandedKeywords: expandedKeywords
   }
```

##### 明确程度判断
```
determineClarity(keywords, inputText):
  preciseCount = 0
  
  for keyword in keywords:
    // 检查关键词是否直接出现在输入中
    if keyword.original in inputText:
      preciseCount++
  
  // 如果超过 70% 的关键词直接出现，判定为精确
  if preciseCount / len(keywords) > 0.7:
    return "precise"
  else:
    return "fuzzy"
```

#### 3.2 关键词扩展算法

##### KeywordExtractionService.expandKeywords()
```
算法流程:

expandKeywords(keywords, language):
  expanded = []
  
  for keyword in keywords:
    // 1. 同义词扩展
    synonyms = getSynonyms(keyword.normalized, language)
    for syn in synonyms:
      expanded.append({
        keyword: syn,
        confidence: keyword.confidence * 0.8,
        type: keyword.type,
        reason: "语义相关：{keyword.original} 的同义词"
      })
    
    // 2. 翻译扩展
    if language == "zh":
      translation = translateToEnglish(keyword.normalized)
      expanded.append({
        keyword: translation,
        confidence: keyword.confidence * 0.7,
        type: keyword.type,
        reason: "'{keyword.original}' 的英文翻译"
      })
    else:
      translation = translateToChinese(keyword.normalized)
      expanded.append({
        keyword: translation,
        confidence: keyword.confidence * 0.7,
        type: keyword.type,
        reason: "'{keyword.original}' 的中文翻译"
      })
    
    // 3. 常见变体
    variants = getCommonVariants(keyword.normalized)
    for variant in variants:
      expanded.append({
        keyword: variant,
        confidence: keyword.confidence * 0.6,
        type: keyword.type,
        reason: "'{keyword.original}' 的常见变体"
      })
  
  return expanded
```

#### 3.3 降级策略

##### FallbackAnalysis
```
当 LLM 不可用时的降级处理:

fallbackAnalysis(inputText):
  // 1. 简单分词
  if isChinese(inputText):
    tokens = segmentChinese(inputText)  // 使用 jieba 或简单规则
  else:
    tokens = inputText.split(/\s+/)
  
  // 2. 过滤停用词
  stopwords = loadStopwords(language)
  keywords = tokens.filter(t => !stopwords.includes(t))
  
  // 3. 构建结果
  return {
    intent: "query",  // 默认意图
    inputClarity: "fuzzy",
    keywords: keywords.map(k => ({
      original: k,
      normalized: k,
      confidence: 0.5,
      type: "unknown",
      reason: "降级模式：简单分词"
    })),
    expandedKeywords: [],
    degraded: true
  }
```

---

### 4. 基础设施层

#### 4.1 MongoDB Schema 设计

##### AnalysisRequests Collection
```
{
  _id: ObjectId,
  analysisId: String (UUID, indexed),
  userId: String,
  inputText: {
    rawText: String,
    cleanedText: String,
    language: String
  },
  context: {
    workspaceId: String,
    availableFields: [String]
  },
  result: {
    intent: {
      type: String,
      confidence: Number
    },
    inputClarity: String,
    keywords: [{
      original: String,
      normalized: String,
      confidence: Number,
      type: String,
      reason: String
    }],
    expandedKeywords: [{
      keyword: String,
      confidence: Number,
      type: String,
      reason: String
    }]
  },
  modelUsed: String,
  processingTime: Number,
  degraded: Boolean,
  createdAt: Date
}
```

##### AIModels Collection
```
{
  _id: ObjectId,
  modelId: String (indexed),
  name: String,
  provider: String (Ollama/OpenAI/Anthropic),
  status: String (Available/Configured/Unavailable/Error),
  isDefault: Boolean,
  config: {
    endpoint: String,
    apiKey: String (encrypted),
    temperature: Number,
    maxTokens: Number,
    timeout: Number
  },
  metrics: {
    lastHealthCheck: Date,
    averageResponseTime: Number,
    successRate: Number,
    totalRequests: Number
  }
}
```

##### PromptTemplates Collection
```
{
  _id: ObjectId,
  templateId: String,
  name: String,
  version: String,
  language: String (zh/en/universal),
  isActive: Boolean,
  systemPrompt: String,
  userPromptTemplate: String,
  variables: [String],
  outputSchema: Object
}
```

#### 4.2 LLM 客户端

##### OllamaClient
```
职责: 与本地 Ollama 服务交互

配置:
- endpoint: http://localhost:11434
- model: qwen2.5-coder:7b

方法:
- generate(prompt, options) → string
- healthCheck() → { status, responseTime }

API 调用:
- POST /api/generate
  {
    "model": "qwen2.5-coder:7b",
    "prompt": "...",
    "stream": false,
    "options": {
      "temperature": 0.3,
      "num_predict": 1000
    }
  }
```

##### OpenAIClient
```
职责: 与 OpenAI API 交互（可选扩展）

配置:
- apiKey: 环境变量
- model: gpt-4 / gpt-3.5-turbo

方法:
- generate(prompt, options) → string
- healthCheck() → { status, responseTime }

API 调用:
- POST /v1/chat/completions
```

#### 4.3 Prompt 模板

##### 中文 Prompt 模板
```
你是一个 Power BI 数据分析助手。请分析用户的数据需求，提取他们想要查询的字段。

用户输入："{user_input}"

可用字段参考（如有）：{available_fields}

请以 JSON 格式返回，格式如下：
{
  "intent": "query|search|export",
  "keywords": [
    {
      "original": "用户原始表达",
      "normalized": "标准化字段名",
      "confidence": 0.95,
      "type": "measure|dimension|filter",
      "reason": "匹配理由"
    }
  ],
  "filters": [],
  "aggregations": []
}

注意：
1. 尽量将用户表达映射到可用字段
2. 如果用户表达模糊，提供多个可能的匹配
3. confidence 表示匹配的置信度（0-1）
4. reason 解释为什么推荐这个字段
```

##### 英文 Prompt 模板
```
You are a Power BI data analysis assistant. Analyze the user's data requirements and extract the fields they want to query.

User input: "{user_input}"

Available fields (if any): {available_fields}

Return in JSON format:
{
  "intent": "query|search|export",
  "keywords": [
    {
      "original": "user's original expression",
      "normalized": "standardized field name",
      "confidence": 0.95,
      "type": "measure|dimension|filter",
      "reason": "matching reason"
    }
  ],
  "filters": [],
  "aggregations": []
}
```

---

## 事件设计

### 事件定义

| 事件名 | 触发时机 | 数据结构 |
|--------|----------|----------|
| AnalysisRequested | 收到分析请求 | { analysisId, userId, inputText } |
| AnalysisCompleted | 分析完成 | { analysisId, keywordCount, inputClarity } |
| AnalysisFailed | 分析失败 | { analysisId, errorCode, errorMessage } |
| ModelHealthChecked | 模型健康检查完成 | { modelId, status, responseTime } |
| ModelSwitched | 切换当前模型 | { oldModelId, newModelId } |
| FallbackTriggered | 触发降级 | { primaryModelId, reason } |

### 事件处理器

| 事件 | 处理器 | 行为 |
|------|--------|------|
| AnalysisFailed | FallbackHandler | 触发降级分析 |
| ModelHealthChecked | MetricsUpdateHandler | 更新模型指标 |

---

## 定时任务

| 任务 | 频率 | 职责 |
|------|------|------|
| ModelHealthCheck | 每 1 分钟 | 检查所有模型可用性 |
| MetricsAggregation | 每 5 分钟 | 聚合模型性能指标 |

---

## 错误处理

### 错误码定义

| 错误码 | HTTP 状态 | 描述 |
|--------|-----------|------|
| AI_001 | 400 | 输入文本为空 |
| AI_002 | 503 | 模型不可用 |
| AI_003 | 500 | LLM 调用超时 |
| AI_004 | 500 | JSON 解析失败 |
| AI_005 | 400 | 模型不存在 |
| AI_006 | 503 | 所有模型不可用（降级模式） |

---

## 配置管理

### 环境变量

| 变量名 | 描述 | 示例 |
|--------|------|------|
| PORT | 服务端口 | 3003 |
| MONGODB_URI | MongoDB 连接字符串 | mongodb://localhost:27017/ai |
| OLLAMA_ENDPOINT | Ollama 服务地址 | http://localhost:11434 |
| OLLAMA_MODEL | 默认 Ollama 模型 | qwen2.5-coder:7b |
| OPENAI_API_KEY | OpenAI API Key（可选） | sk-xxx |
| OPENAI_MODEL | OpenAI 模型（可选） | gpt-4 |
| LLM_TIMEOUT | LLM 调用超时(ms) | 30000 |
| LLM_TEMPERATURE | 生成温度 | 0.3 |
| HEALTH_CHECK_INTERVAL | 健康检查间隔(ms) | 60000 |

---

## 依赖关系图

```
┌─────────────────────────────────────────────────────────────────┐
│                        Dependencies                              │
│                                                                  │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐        │
│  │  express    │     │  mongoose   │     │   axios     │        │
│  │  (API)      │     │  (MongoDB)  │     │  (HTTP)     │        │
│  └─────────────┘     └─────────────┘     └─────────────┘        │
│                                                                  │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐        │
│  │   openai    │     │    uuid     │     │   winston   │        │
│  │  (OpenAI)   │     │   (UUID)    │     │  (Logging)  │        │
│  └─────────────┘     └─────────────┘     └─────────────┘        │
│                                                                  │
│  ┌─────────────┐     ┌─────────────┐                            │
│  │   nodejieba │     │    joi      │                            │
│  │ (中文分词)   │     │(Validation) │                            │
│  └─────────────┘     └─────────────┘                            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```
