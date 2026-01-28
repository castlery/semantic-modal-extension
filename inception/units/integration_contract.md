# 集成契约 (Integration Contract)

## 概述
本文档定义了各单元之间的 API 集成契约，确保服务间的松耦合和清晰的接口边界。

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                    Chrome Extension (Unit 1)                 │
│                         前端插件                              │
└──────────┬──────────────────┬──────────────────┬────────────┘
           │                  │                  │
           ▼                  ▼                  ▼
┌──────────────────┐ ┌────────────────┐ ┌─────────────────────┐
│  Auth Service    │ │  AI Analysis   │ │  Power BI           │
│  (Unit 2)        │ │  Service       │ │  Integration        │
│  认证服务         │ │  (Unit 4)      │ │  Service (Unit 3)   │
│                  │ │  AI 分析服务    │ │  Power BI 集成服务   │
│  Port: 3001      │ │  Port: 3003    │ │  Port: 3002         │
└──────────────────┘ └────────────────┘ └─────────────────────┘
           │                                      │
           │                                      │
           ▼                                      ▼
┌──────────────────┐                   ┌─────────────────────┐
│  Microsoft       │                   │  Power BI           │
│  Identity        │                   │  REST API           │
│  Platform        │                   │                     │
└──────────────────┘                   └─────────────────────┘
```

---

## Unit 2: Auth Service API

**Base URL:** `http://localhost:3001/api/v1`

### 端点列表

| 方法 | 端点 | 描述 | 调用方 |
|------|------|------|--------|
| POST | `/auth/login` | 发起 OAuth 登录 | Chrome Extension |
| GET | `/auth/callback` | OAuth 回调处理 | Microsoft Identity |
| POST | `/auth/refresh` | 刷新 Token | Chrome Extension |
| POST | `/auth/logout` | 登出 | Chrome Extension |
| GET | `/auth/verify` | 验证 Token | Power BI Integration |

### POST /auth/login
```yaml
Request: null
Response:
  200:
    authUrl: string  # Microsoft OAuth 授权 URL
```

### GET /auth/callback
```yaml
Query:
  code: string       # Authorization Code
  state: string      # 状态验证码
Response:
  200:
    success: boolean
    user:
      id: string
      name: string
      email: string
      avatar: string
    accessToken: string
    refreshToken: string
    expiresAt: number  # Unix timestamp
  401:
    error: string
    message: string
```

### POST /auth/refresh
```yaml
Request:
  refreshToken: string
Response:
  200:
    accessToken: string
    expiresAt: number
  401:
    error: "INVALID_REFRESH_TOKEN"
    message: string
```

### POST /auth/logout
```yaml
Headers:
  Authorization: Bearer <accessToken>
Response:
  200:
    success: boolean
```

### GET /auth/verify
```yaml
Headers:
  Authorization: Bearer <accessToken>
Response:
  200:
    valid: boolean
    user:
      id: string
      name: string
  401:
    valid: false
    error: "TOKEN_EXPIRED" | "INVALID_TOKEN"
```

---

## Unit 3: Power BI Integration Service API

**Base URL:** `http://localhost:3002/api/v1`

### 端点列表

| 方法 | 端点 | 描述 | 调用方 |
|------|------|------|--------|
| GET | `/workspaces` | 获取 Workspace 列表 | Chrome Extension |
| GET | `/workspaces/:id/reports` | 获取报告列表 | Chrome Extension |
| POST | `/workspaces/:id/fields/search` | 搜索字段 | Chrome Extension |
| POST | `/workspaces/:id/query` | 执行数据查询 | Chrome Extension |
| GET | `/export/:queryId/excel` | 导出 Excel | Chrome Extension |
| GET | `/export/:queryId/csv` | 导出 CSV | Chrome Extension |

### GET /workspaces
```yaml
Headers:
  Authorization: Bearer <accessToken>
Response:
  200:
    workspaces:
      - id: string
        name: string
        type: string
  401:
    error: "UNAUTHORIZED"
```

### GET /workspaces/:workspaceId/reports
```yaml
Headers:
  Authorization: Bearer <accessToken>
Params:
  workspaceId: string
Response:
  200:
    reports:
      - id: string
        name: string
        datasetId: string
        createdAt: string  # ISO 8601
        modifiedAt: string
  404:
    error: "WORKSPACE_NOT_FOUND"
```

### POST /workspaces/:workspaceId/fields/search
```yaml
Headers:
  Authorization: Bearer <accessToken>
Params:
  workspaceId: string
Request:
  keywords: string[]      # AI 分析提取的关键词
  expandedKeywords: string[]  # AI 扩展的语义相关关键词（可选）
  matchType: "exact" | "fuzzy"
Response:
  200:
    fields:
      - id: string
        fieldName: string
        displayName: string
        dataType: string
        tableName: string
        datasetId: string
        datasetName: string
        reportId: string
        reportName: string
        description: string | null
        matchScore: number  # 0-1
        isDuplicate: boolean
        recommendReason: string  # AI 推荐理由
        recommendLevel: "high" | "medium" | "low"
    recommendations:
      high: string[]    # 高置信度字段 ID
      medium: string[]  # 中置信度字段 ID
      low: string[]     # 低置信度字段 ID
    duplicateGroups:
      - keyword: string
        fieldIds: string[]
```

### POST /workspaces/:workspaceId/query
```yaml
Headers:
  Authorization: Bearer <accessToken>
Params:
  workspaceId: string
Request:
  fields:
    - datasetId: string
      tableName: string
      fieldName: string
  limit: number  # 默认 10000
Response:
  200:
    queryId: string
    data: object[]
    preview: object[]  # 前 100 行
    totalRows: number
    fieldCount: number
  400:
    error: "INVALID_FIELDS"
  500:
    error: "QUERY_FAILED"
    message: string
```

### GET /export/:queryId/excel
```yaml
Headers:
  Authorization: Bearer <accessToken>
Params:
  queryId: string
Response:
  200:
    Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
    Content-Disposition: attachment; filename="report_YYYYMMDD_HHmmss.xlsx"
    Body: binary
  404:
    error: "QUERY_NOT_FOUND"
  410:
    error: "QUERY_EXPIRED"
```

### GET /export/:queryId/csv
```yaml
Headers:
  Authorization: Bearer <accessToken>
Params:
  queryId: string
Response:
  200:
    Content-Type: text/csv; charset=utf-8
    Content-Disposition: attachment; filename="report_YYYYMMDD_HHmmss.csv"
    Body: text
  404:
    error: "QUERY_NOT_FOUND"
```

---

## Unit 4: AI Analysis Service API

**Base URL:** `http://localhost:3003/api/v1`

### 端点列表

| 方法 | 端点 | 描述 | 调用方 |
|------|------|------|--------|
| POST | `/analyze` | 分析用户输入 | Chrome Extension |
| GET | `/models` | 获取可用模型 | Chrome Extension |
| PUT | `/models/current` | 切换模型 | Chrome Extension |
| GET | `/health` | 健康检查 | All |

### POST /analyze
```yaml
Request:
  text: string           # 用户原始输入
  language: "zh" | "en"  # 可选，自动检测
  context:               # 可选，提供上下文
    workspaceId: string
    availableFields: string[]
Response:
  200:
    success: boolean
    analysis:
      intent: "query" | "search" | "export"
      inputClarity: "precise" | "fuzzy"  # 输入明确程度
      keywords:
        - original: string      # 原始关键词
          normalized: string    # 标准化名称
          confidence: number    # 0-1
          type: "measure" | "dimension" | "filter"
          reason: string        # AI 推荐理由
      expandedKeywords:         # 模糊输入时的扩展推荐
        - keyword: string
          confidence: number
          type: string
          reason: string
      filters: object[]
      aggregations: object[]
    model: string
    processingTime: number  # 毫秒
  400:
    error: "EMPTY_INPUT"
  503:
    error: "MODEL_UNAVAILABLE"
    fallback: object  # 降级结果
```

### GET /models
```yaml
Response:
  200:
    models:
      - id: string
        name: string
        provider: "ollama" | "openai" | "anthropic"
        status: "available" | "configured" | "unavailable"
        isDefault: boolean
    currentModel: string
```

### PUT /models/current
```yaml
Request:
  modelId: string
Response:
  200:
    success: boolean
    currentModel: string
  400:
    error: "MODEL_NOT_FOUND"
  503:
    error: "MODEL_UNAVAILABLE"
```

### GET /health
```yaml
Response:
  200:
    status: "healthy" | "degraded"
    model:
      id: string
      status: "available" | "unavailable"
      responseTime: number  # 毫秒
```

---

## 通用约定

### 认证
所有需要认证的 API 使用 Bearer Token：
```
Authorization: Bearer <accessToken>
```

### 错误响应格式
```json
{
  "error": "ERROR_CODE",
  "message": "Human readable message",
  "details": {}
}
```

### 通用错误码
| 错误码 | HTTP 状态 | 描述 |
|--------|-----------|------|
| UNAUTHORIZED | 401 | Token 无效或过期 |
| FORBIDDEN | 403 | 无权限访问资源 |
| NOT_FOUND | 404 | 资源不存在 |
| INTERNAL_ERROR | 500 | 服务器内部错误 |
| SERVICE_UNAVAILABLE | 503 | 服务不可用 |

### 请求头
```
Content-Type: application/json
Accept: application/json
X-Request-ID: <uuid>  # 可选，用于追踪
```

---

## 服务间调用关系

```
Chrome Extension
    │
    ├──► Auth Service
    │       └── Microsoft Identity Platform
    │
    ├──► AI Analysis Service
    │       └── Ollama / OpenAI / Claude
    │
    └──► Power BI Integration Service
            ├── Auth Service (Token 验证)
            └── Power BI REST API
```

### 调用流程示例

**用户查询数据流程：**
1. `Chrome Extension` → `Auth Service` 验证登录状态
2. `Chrome Extension` → `AI Analysis Service` 解析用户输入
3. `Chrome Extension` → `Power BI Integration` 搜索匹配字段
4. 用户选择字段后
5. `Chrome Extension` → `Power BI Integration` 执行查询
6. `Chrome Extension` → `Power BI Integration` 导出文件

---

## 版本管理

API 版本通过 URL 路径管理：
- 当前版本：`/api/v1/`
- 未来版本：`/api/v2/`

版本变更策略：
- 向后兼容的变更：在当前版本添加
- 破坏性变更：创建新版本，旧版本保留 6 个月
