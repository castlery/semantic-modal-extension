# Unit 3: Power BI Integration Service - 逻辑设计

## 概述

Power BI 集成服务的逻辑设计，基于 Express.js + MongoDB + 内存 EventEmitter 架构。这是系统的核心服务，负责字段匹配、数据整合和报告导出。

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Power BI Integration Service (Port: 3002)             │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                        API Layer (Express.js)                    │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │WorkspaceRouter│ │ QueryRouter  │  │ ExportRouter │           │    │
│  │  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘           │    │
│  └─────────┼─────────────────┼─────────────────┼───────────────────┘    │
│            │                 │                 │                         │
│            ▼                 ▼                 ▼                         │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Application Layer                           │    │
│  │  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐     │    │
│  │  │WorkspaceUseCases│ │ QueryUseCases  │  │ ExportUseCases │     │    │
│  │  └────────┬───────┘  └────────┬───────┘  └────────┬───────┘     │    │
│  └───────────┼───────────────────┼───────────────────┼─────────────┘    │
│              │                   │                   │                   │
│              ▼                   ▼                   ▼                   │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                        Domain Layer                              │    │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │    │
│  │  │FieldMatchingSvc │  │DataIntegrationSvc│ │QueryExecutionSvc│  │    │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────┘  │    │
│  │  ┌─────────────────┐                                            │    │
│  │  │  ExportService  │                                            │    │
│  │  └─────────────────┘                                            │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                    │                                     │
│                                    ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Infrastructure Layer                         │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │WorkspaceRepo │  │QuerySessionRepo│ │ExportTaskRepo│           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │PowerBIClient │  │ CacheService │  │FileGenerator │           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Event Bus (EventEmitter)                    │    │
│  │  Events: QueryCreated, FieldsMatched, QueryExecuted, etc.       │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
          │                              │
          ▼                              ▼
┌──────────────────┐          ┌──────────────────┐
│  Auth Service    │          │  Power BI REST   │
│  (Token验证)      │          │      API         │
└──────────────────┘          └──────────────────┘
```

---

## 目录结构

```
powerbi-integration-service/
├── src/
│   ├── api/                              # API 层
│   │   ├── routes/
│   │   │   ├── workspace.routes.ts       # Workspace 路由
│   │   │   ├── query.routes.ts           # 查询路由
│   │   │   ├── export.routes.ts          # 导出路由
│   │   │   └── health.routes.ts          # 健康检查
│   │   ├── controllers/
│   │   │   ├── workspace.controller.ts
│   │   │   ├── field-search.controller.ts
│   │   │   ├── query.controller.ts
│   │   │   └── export.controller.ts
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.ts        # Token 验证
│   │   │   ├── error.middleware.ts
│   │   │   └── logging.middleware.ts
│   │   └── validators/
│   │       ├── field-search.validator.ts
│   │       └── query.validator.ts
│   │
│   ├── application/                      # 应用层
│   │   ├── use-cases/
│   │   │   ├── workspace/
│   │   │   │   ├── get-workspaces.use-case.ts
│   │   │   │   ├── get-reports.use-case.ts
│   │   │   │   └── refresh-workspace.use-case.ts
│   │   │   ├── query/
│   │   │   │   ├── search-fields.use-case.ts
│   │   │   │   ├── select-fields.use-case.ts
│   │   │   │   ├── execute-query.use-case.ts
│   │   │   │   └── get-query-result.use-case.ts
│   │   │   └── export/
│   │   │       ├── create-export.use-case.ts
│   │   │       ├── get-export-status.use-case.ts
│   │   │       └── download-export.use-case.ts
│   │   └── dtos/
│   │       ├── workspace.dto.ts
│   │       ├── field-search.dto.ts
│   │       ├── query.dto.ts
│   │       └── export.dto.ts
│   │
│   ├── domain/                           # 领域层
│   │   ├── aggregates/
│   │   │   ├── workspace/
│   │   │   │   ├── workspace.aggregate.ts
│   │   │   │   ├── dataset.entity.ts
│   │   │   │   ├── table.entity.ts
│   │   │   │   └── field.entity.ts
│   │   │   ├── query/
│   │   │   │   ├── query-session.aggregate.ts
│   │   │   │   ├── field-match.entity.ts
│   │   │   │   ├── integration-plan.vo.ts
│   │   │   │   └── query-result.entity.ts
│   │   │   └── export/
│   │   │       ├── export-task.aggregate.ts
│   │   │       ├── export-config.vo.ts
│   │   │       └── export-result.vo.ts
│   │   ├── value-objects/
│   │   │   ├── workspace-id.vo.ts
│   │   │   ├── dataset-id.vo.ts
│   │   │   ├── field-reference.vo.ts
│   │   │   ├── match-score.vo.ts
│   │   │   └── join-condition.vo.ts
│   │   ├── services/
│   │   │   ├── field-matching.service.ts
│   │   │   ├── data-integration.service.ts
│   │   │   ├── query-execution.service.ts
│   │   │   └── export.service.ts
│   │   ├── events/
│   │   │   ├── query-session-created.event.ts
│   │   │   ├── field-search-completed.event.ts
│   │   │   ├── fields-selected.event.ts
│   │   │   ├── query-executed.event.ts
│   │   │   └── export-completed.event.ts
│   │   └── repositories/
│   │       ├── workspace.repository.interface.ts
│   │       ├── query-session.repository.interface.ts
│   │       └── export-task.repository.interface.ts
│   │
│   ├── infrastructure/                   # 基础设施层
│   │   ├── database/
│   │   │   ├── mongodb.connection.ts
│   │   │   └── models/
│   │   │       ├── workspace.model.ts
│   │   │       ├── query-session.model.ts
│   │   │       └── export-task.model.ts
│   │   ├── repositories/
│   │   │   ├── workspace.repository.impl.ts
│   │   │   ├── query-session.repository.impl.ts
│   │   │   └── export-task.repository.impl.ts
│   │   ├── external/
│   │   │   ├── powerbi-api.client.ts
│   │   │   ├── auth-service.client.ts
│   │   │   └── ai-analysis.client.ts
│   │   ├── cache/
│   │   │   └── memory-cache.service.ts
│   │   ├── file-generator/
│   │   │   ├── excel-generator.ts
│   │   │   └── csv-generator.ts
│   │   └── event-bus/
│   │       └── event-emitter.ts
│   │
│   ├── config/
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   └── powerbi.config.ts
│   │
│   └── app.ts
│
├── exports/                              # 导出文件临时目录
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
| GET | /api/v1/workspaces | WorkspaceController.list | 获取 Workspace 列表 |
| GET | /api/v1/workspaces/:id/reports | WorkspaceController.getReports | 获取报告列表 |
| POST | /api/v1/workspaces/:id/fields/search | FieldSearchController.search | 搜索字段 |
| POST | /api/v1/workspaces/:id/query | QueryController.create | 创建查询 |
| GET | /api/v1/query/:queryId | QueryController.getResult | 获取查询结果 |
| GET | /api/v1/export/:queryId/excel | ExportController.excel | 导出 Excel |
| GET | /api/v1/export/:queryId/csv | ExportController.csv | 导出 CSV |

#### 1.2 认证中间件

```
AuthMiddleware 流程:
1. 从 Header 提取 Bearer Token
2. 调用 Auth Service /auth/verify 验证 Token
3. 如果有效，将 userId 注入 request
4. 如果无效，返回 401 错误
```

---

### 2. 应用层

#### 2.1 核心用例设计

##### SearchFieldsUseCase
```
输入: { workspaceId, keywords, expandedKeywords, matchType }
输出: { fields: FieldMatch[], recommendations, duplicateGroups }

流程:
1. 获取 Workspace 数据（从缓存或 Power BI API）
2. 调用 FieldMatchingService.searchFields()
3. 对每个关键词执行匹配：
   a. 精确匹配
   b. 模糊匹配（Levenshtein 距离）
   c. AI 语义匹配（使用 expandedKeywords）
4. 计算综合 MatchScore
5. 检测重复字段
6. 按置信度分组（high/medium/low）
7. 创建 QuerySession (Searching 状态)
8. 发布 FieldSearchCompleted 事件
9. 返回匹配结果
```

##### SelectFieldsUseCase
```
输入: { queryId, selectedFieldIds }
输出: { querySession, integrationPlan }

流程:
1. 获取 QuerySession
2. 验证状态为 Searching
3. 更新 SelectedFields
4. 调用 DataIntegrationService.createIntegrationPlan()
   a. 分析字段所属 Dataset
   b. 如果跨 Dataset，查找公共维度
   c. 生成 JoinConditions
   d. 构建 DAX 查询
5. 更新状态为 Selected
6. 发布 FieldsSelected 事件
7. 返回整合计划
```

##### ExecuteQueryUseCase
```
输入: { queryId }
输出: { queryResult }

流程:
1. 获取 QuerySession
2. 验证状态为 Selected
3. 更新状态为 Executing
4. 调用 QueryExecutionService.executeQuery()
   a. 获取 IntegrationPlan 中的 DAX 查询
   b. 调用 Power BI REST API 执行查询
   c. 处理查询结果
   d. 生成预览数据（前 100 行）
5. 缓存完整结果
6. 更新状态为 Completed
7. 发布 QueryExecuted 事件
8. 返回查询结果
```

##### CreateExportUseCase
```
输入: { queryId, format, config }
输出: { exportTask }

流程:
1. 获取 QuerySession
2. 验证状态为 Completed
3. 创建 ExportTask (Pending 状态)
4. 异步执行：
   a. 获取缓存的查询结果
   b. 根据 format 调用对应生成器
   c. 保存文件到 exports/ 目录
   d. 更新 ExportTask 状态为 Completed
5. 发布 ExportCompleted 事件
6. 返回 ExportTask
```

---

### 3. 领域层

#### 3.1 字段匹配算法

##### FieldMatchingService.searchFields()
```
算法流程:

1. 获取所有字段
   fields = workspace.getAllFields()

2. 对每个关键词 keyword:
   matches = []
   
   for field in fields:
     score = 0
     reason = ""
     
     // 精确匹配 (权重: 1.0)
     if field.name.toLowerCase() == keyword.toLowerCase():
       score = 1.0
       reason = "精确匹配"
     
     // 模糊匹配 (权重: 0.4-0.8)
     else:
       similarity = levenshteinSimilarity(field.name, keyword)
       if similarity > 0.6:
         score = similarity * 0.8
         reason = "名称相似"
     
     // AI 语义匹配 (权重: 来自 AI 置信度)
     if keyword in expandedKeywords:
       aiScore = expandedKeywords[keyword].confidence
       if aiScore > score:
         score = aiScore
         reason = expandedKeywords[keyword].reason
     
     if score > 0.3:
       matches.append({ field, score, reason })

3. 合并结果，去重，排序
4. 检测重复字段（同名不同 Dataset）
5. 返回分组结果
```

##### 相似度计算
```
levenshteinSimilarity(s1, s2):
  distance = levenshteinDistance(s1, s2)
  maxLen = max(len(s1), len(s2))
  return 1 - (distance / maxLen)
```

#### 3.2 数据整合算法

##### DataIntegrationService.createIntegrationPlan()
```
算法流程:

1. 分析选中字段的 Dataset 分布
   datasetGroups = groupByDataset(selectedFields)

2. 如果只有一个 Dataset:
   return {
     primaryDatasetId: datasetId,
     joinConditions: [],
     daxQuery: buildSimpleDAX(fields)
   }

3. 如果有多个 Dataset:
   // 查找公共维度
   commonDimensions = findCommonDimensions(datasetGroups)
   
   if commonDimensions.isEmpty():
     throw Error("无法整合：没有公共维度")
   
   // 选择主 Dataset（字段最多的）
   primaryDataset = selectPrimaryDataset(datasetGroups)
   
   // 生成 Join 条件
   joinConditions = []
   for otherDataset in datasetGroups:
     if otherDataset != primaryDataset:
       commonField = findBestCommonField(primaryDataset, otherDataset, commonDimensions)
       joinConditions.append({
         leftField: { datasetId: primaryDataset, field: commonField },
         rightField: { datasetId: otherDataset, field: commonField },
         joinType: "INNER"
       })
   
   // 构建跨 Dataset DAX 查询
   daxQuery = buildCrossDatasetDAX(primaryDataset, joinConditions, selectedFields)
   
   return { primaryDatasetId, joinConditions, daxQuery }
```

##### 公共维度查找
```
findCommonDimensions(datasetGroups):
  commonFields = []
  
  // 获取所有 Dataset 的字段
  allFieldSets = datasetGroups.map(d => d.fields)
  
  // 查找名称和类型都相同的字段
  for field in allFieldSets[0]:
    isCommon = true
    for otherFieldSet in allFieldSets[1:]:
      if not hasMatchingField(otherFieldSet, field.name, field.dataType):
        isCommon = false
        break
    if isCommon:
      commonFields.append(field)
  
  // 优先选择日期、ID 类型的字段
  return sortByPriority(commonFields, ["Date", "ID", "Key"])
```

---

### 4. 基础设施层

#### 4.1 MongoDB Schema 设计

##### Workspaces Collection (缓存)
```
{
  _id: ObjectId,
  workspaceId: String (Power BI ID, indexed),
  name: String,
  type: String,
  datasets: [{
    datasetId: String,
    name: String,
    tables: [{
      tableName: String,
      fields: [{
        fieldId: String,
        fieldName: String,
        displayName: String,
        dataType: String,
        description: String,
        fieldType: String (Measure/Dimension)
      }]
    }]
  }],
  cachedAt: Date,
  expiresAt: Date (TTL index)
}
```

##### QuerySessions Collection
```
{
  _id: ObjectId,
  queryId: String (UUID, indexed),
  userId: String (indexed),
  workspaceId: String,
  status: String (Pending/Searching/Selected/Executing/Completed/Failed/Expired),
  searchRequest: {
    keywords: [String],
    expandedKeywords: [{
      keyword: String,
      confidence: Number,
      reason: String
    }],
    matchType: String
  },
  fieldMatches: [{
    matchId: String,
    fieldReference: {
      datasetId: String,
      tableName: String,
      fieldName: String
    },
    matchScore: Number,
    recommendLevel: String,
    recommendReason: String,
    isSelected: Boolean
  }],
  selectedFields: [{
    datasetId: String,
    tableName: String,
    fieldName: String
  }],
  integrationPlan: {
    primaryDatasetId: String,
    joinConditions: [{
      leftField: Object,
      rightField: Object,
      joinType: String
    }],
    daxQuery: String
  },
  queryResult: {
    data: [Object],
    preview: [Object],
    totalRows: Number,
    fieldCount: Number,
    executedAt: Date
  },
  createdAt: Date,
  expiresAt: Date (TTL index)
}
```

##### ExportTasks Collection
```
{
  _id: ObjectId,
  exportId: String (UUID, indexed),
  queryId: String (indexed),
  userId: String,
  format: String (Excel/CSV),
  status: String (Pending/Processing/Completed/Failed/Expired),
  config: {
    fileName: String,
    includeHeaders: Boolean,
    encoding: String
  },
  result: {
    filePath: String,
    fileSize: Number,
    downloadUrl: String,
    generatedAt: Date
  },
  createdAt: Date,
  expiresAt: Date (TTL index)
}
```

#### 4.2 外部服务客户端

##### PowerBIApiClient
```
职责: 与 Power BI REST API 交互

方法:
- getWorkspaces(accessToken) → Workspace[]
- getReports(accessToken, workspaceId) → Report[]
- getDatasets(accessToken, workspaceId) → Dataset[]
- getDatasetSchema(accessToken, datasetId) → SemanticModel
- executeDAXQuery(accessToken, datasetId, daxQuery) → QueryResult

Power BI API 端点:
- GET /v1.0/myorg/groups (获取 Workspace)
- GET /v1.0/myorg/groups/{groupId}/reports (获取报告)
- GET /v1.0/myorg/groups/{groupId}/datasets (获取数据集)
- POST /v1.0/myorg/datasets/{datasetId}/executeQueries (执行 DAX)
```

##### AuthServiceClient
```
职责: 与 Auth Service 交互

方法:
- verifyToken(accessToken) → { valid, user }
```

##### AIAnalysisClient
```
职责: 与 AI Analysis Service 交互

方法:
- analyze(text, context) → AnalysisResult
```

#### 4.3 文件生成器

##### ExcelGenerator
```
职责: 生成 Excel 文件

依赖: exceljs

方法:
- generate(data, config) → filePath

流程:
1. 创建 Workbook
2. 添加 Worksheet
3. 设置列标题
4. 填充数据行
5. 格式化数据类型（日期、数字）
6. 保存到 exports/ 目录
7. 返回文件路径
```

##### CSVGenerator
```
职责: 生成 CSV 文件

方法:
- generate(data, config) → filePath

流程:
1. 创建写入流
2. 写入 UTF-8 BOM
3. 写入标题行
4. 逐行写入数据（处理特殊字符转义）
5. 关闭流
6. 返回文件路径
```

#### 4.4 缓存服务

##### MemoryCacheService
```
职责: 内存缓存管理

方法:
- get(key) → value
- set(key, value, ttl) → void
- delete(key) → void
- has(key) → boolean

缓存策略:
- Workspace 数据: TTL 5 分钟
- 查询结果: TTL 30 分钟
- 导出文件: TTL 1 小时
```

---

## 事件设计

### 事件定义

| 事件名 | 触发时机 | 数据结构 |
|--------|----------|----------|
| QuerySessionCreated | 创建查询会话 | { queryId, userId, workspaceId } |
| FieldSearchCompleted | 字段搜索完成 | { queryId, matchCount, duplicateCount } |
| FieldsSelected | 用户确认字段 | { queryId, selectedFieldIds } |
| IntegrationPlanCreated | 整合计划生成 | { queryId, primaryDatasetId, joinCount } |
| QueryExecuted | 查询执行完成 | { queryId, totalRows, executionTime } |
| QueryFailed | 查询失败 | { queryId, errorCode, errorMessage } |
| ExportTaskCreated | 创建导出任务 | { exportId, queryId, format } |
| ExportCompleted | 导出完成 | { exportId, filePath, fileSize } |

### 事件处理器

| 事件 | 处理器 | 行为 |
|------|--------|------|
| QueryExecuted | QueryResultCacheHandler | 缓存查询结果 |
| ExportCompleted | ExportNotificationHandler | 通知前端下载就绪 |
| QueryFailed | QueryErrorHandler | 记录错误日志，清理资源 |

---

## 定时任务

| 任务 | 频率 | 职责 |
|------|------|------|
| WorkspaceCacheRefresh | 每 5 分钟 | 刷新 Workspace 缓存 |
| QuerySessionCleanup | 每 30 分钟 | 清理过期查询会话 |
| ExportFileCleanup | 每 1 小时 | 清理过期导出文件 |

---

## 错误处理

### 错误码定义

| 错误码 | HTTP 状态 | 描述 |
|--------|-----------|------|
| PBI_001 | 404 | Workspace 不存在 |
| PBI_002 | 404 | 查询会话不存在 |
| PBI_003 | 400 | 无效的字段选择 |
| PBI_004 | 400 | 无法整合：没有公共维度 |
| PBI_005 | 500 | DAX 查询执行失败 |
| PBI_006 | 500 | Power BI API 调用失败 |
| PBI_007 | 410 | 查询结果已过期 |
| PBI_008 | 410 | 导出文件已过期 |

---

## 配置管理

### 环境变量

| 变量名 | 描述 | 示例 |
|--------|------|------|
| PORT | 服务端口 | 3002 |
| MONGODB_URI | MongoDB 连接字符串 | mongodb://localhost:27017/powerbi |
| AUTH_SERVICE_URL | Auth Service 地址 | http://localhost:3001 |
| AI_SERVICE_URL | AI Service 地址 | http://localhost:3003 |
| POWERBI_API_URL | Power BI API 地址 | https://api.powerbi.com |
| WORKSPACE_CACHE_TTL | Workspace 缓存时间(秒) | 300 |
| QUERY_RESULT_TTL | 查询结果缓存时间(秒) | 1800 |
| EXPORT_FILE_TTL | 导出文件保留时间(秒) | 3600 |
| MAX_EXPORT_ROWS | 最大导出行数 | 10000 |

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
│  │  exceljs    │     │  fast-csv   │     │ node-cache  │        │
│  │  (Excel)    │     │   (CSV)     │     │  (Cache)    │        │
│  └─────────────┘     └─────────────┘     └─────────────┘        │
│                                                                  │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐        │
│  │  fastest-   │     │    uuid     │     │   winston   │        │
│  │  levenshtein│     │   (UUID)    │     │  (Logging)  │        │
│  └─────────────┘     └─────────────┘     └─────────────┘        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```
