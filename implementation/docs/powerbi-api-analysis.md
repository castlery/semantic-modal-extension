# Power BI REST API 分析报告

## 概述

根据 Microsoft 官方文档分析，Power BI REST API 提供了完整的能力来获取 Workspace 下的所有 Reports 和 Datasets，并可以查询数据。

## 可用 API 端点

### 1. 获取 Workspaces (Groups)

```
GET https://api.powerbi.com/v1.0/myorg/groups
```

返回用户有权限访问的所有 Workspace 列表。

**响应示例：**
```json
{
  "value": [
    {
      "id": "f089354e-8366-4e18-aea3-4cb4a3a50b48",
      "name": "Sales Analytics",
      "isOnDedicatedCapacity": false
    }
  ]
}
```

### 2. 获取 Workspace 下的 Reports

```
GET https://api.powerbi.com/v1.0/myorg/groups/{groupId}/reports
```

返回指定 Workspace 下的所有报告。

**响应示例：**
```json
{
  "value": [
    {
      "id": "5b218778-e7a5-4d73-8187-f10824047715",
      "name": "SalesMarketing",
      "datasetId": "cfafbeb1-8037-4d0c-896e-a46fb27ff229",
      "webUrl": "https://app.powerbi.com/reports/..."
    }
  ]
}
```

### 3. 获取 Workspace 下的 Datasets

```
GET https://api.powerbi.com/v1.0/myorg/groups/{groupId}/datasets
```

返回指定 Workspace 下的所有数据集。

**响应示例：**
```json
{
  "value": [
    {
      "id": "cfafbeb1-8037-4d0c-896e-a46fb27ff229",
      "name": "Sales Dataset",
      "configuredBy": "user@example.com",
      "isRefreshable": true
    }
  ]
}
```

### 4. 执行 DAX 查询获取表/列信息

```
POST https://api.powerbi.com/v1.0/myorg/groups/{groupId}/datasets/{datasetId}/executeQueries
```

可以执行 DAX 查询来获取数据集的元数据和数据。

**获取表信息：**
```json
{
  "queries": [
    { "query": "EVALUATE INFO.TABLES()" }
  ]
}
```

**获取列信息：**
```json
{
  "queries": [
    { "query": "EVALUATE INFO.COLUMNS()" }
  ]
}
```

**限制：**
- 每次 API 调用只能执行一个查询
- 每个查询只能请求一个表
- 最多返回 100,000 行或 1,000,000 个值
- 每分钟每用户最多 120 个查询请求

## 认证要求

### 所需权限 (Scopes)

- `Workspace.Read.All` - 读取 Workspace
- `Dataset.Read.All` - 读取 Dataset
- `Dataset.ReadWrite.All` - 读写 Dataset（执行查询需要）

### 获取 Access Token

Power BI 使用 Azure AD (Microsoft Entra ID) 进行认证。在 Chrome 扩展中，可以通过以下方式获取 token：

1. **从浏览器存储提取** - 用户登录 Power BI 后，token 会存储在 localStorage/sessionStorage
2. **使用 MSAL.js** - 实现完整的 OAuth 流程

## 实现方案

### 当前实现（演示模式）

使用本地模拟数据，不依赖真实 Power BI API：
- 模拟 Workspace 和 Dataset 数据
- 使用规则引擎 + Qwen AI 进行字段匹配

### 完整实现（生产模式）

1. **Token 提取**：从 Power BI 页面的存储中提取用户的 access token
2. **API 调用**：使用 token 调用 Power BI REST API
3. **数据获取**：
   - 获取用户的 Workspaces
   - 获取每个 Workspace 的 Datasets
   - 使用 DAX 查询获取表和列元数据
4. **字段匹配**：使用 AI 分析用户输入，匹配实际字段

## 注意事项

1. **CORS 限制**：Power BI API 不支持直接从浏览器调用，需要通过后端代理
2. **Token 有效期**：Access token 有过期时间，需要处理刷新
3. **RLS 支持**：API 支持 Row-Level Security，会根据用户权限返回数据
4. **速率限制**：注意 API 调用频率限制

## 参考文档

- [Power BI REST API 概述](https://learn.microsoft.com/en-us/rest/api/power-bi/)
- [Datasets API](https://learn.microsoft.com/en-us/rest/api/power-bi/datasets)
- [Reports API](https://learn.microsoft.com/en-us/rest/api/power-bi/reports)
- [Execute Queries API](https://learn.microsoft.com/en-us/rest/api/power-bi/datasets/execute-queries-in-group)
