# Unit 2: Auth Service (认证服务)

## 单元概述
独立的认证服务，负责 Microsoft OAuth 认证流程和 Token 管理。

## 职责范围
- Microsoft OAuth 2.0 认证流程
- Access Token / Refresh Token 管理
- Token 验证和刷新
- 用户信息获取
- 权限验证中间件

## 用户故事

---

### US-001: 用户认证
**作为** Power BI 用户  
**我希望** 通过 Microsoft 账号登录插件  
**以便** 安全地访问我有权限的 Power BI 资源

**验收标准：**
- [ ] 提供 Microsoft OAuth 登录入口
- [ ] 支持 Azure AD 账号登录
- [ ] 成功登录后返回用户信息（ID、名称、邮箱、头像）
- [ ] 返回有效的 Access Token
- [ ] Token 安全存储（加密）
- [ ] 登录状态持久化，支持自动刷新 Token
- [ ] Token 过期前自动刷新
- [ ] 支持登出功能，清除所有 Token
- [ ] 遵循 Power BI 数据权限（RLS）
- [ ] 登录失败时返回明确的错误信息

**认证流程：**
1. 用户点击登录按钮
2. 重定向到 Microsoft 登录页面
3. 用户输入凭据并授权
4. 回调接收 Authorization Code
5. 交换 Code 获取 Access Token 和 Refresh Token
6. 存储 Token 并返回用户信息
7. 后续请求携带 Token 访问 Power BI API

**Token 管理：**
- Access Token 有效期：1 小时
- Refresh Token 有效期：90 天
- Token 刷新阈值：过期前 5 分钟自动刷新

**所需 Microsoft Graph / Power BI 权限：**
- `User.Read`：读取用户信息
- `Dataset.Read.All`：读取数据集
- `Report.Read.All`：读取报告
- `Workspace.Read.All`：读取工作区

---

## API 端点

### POST /auth/login
发起 OAuth 登录流程

**Response:**
```json
{
  "authUrl": "https://login.microsoftonline.com/..."
}
```

### GET /auth/callback
OAuth 回调处理

**Query Parameters:**
- `code`: Authorization Code
- `state`: 状态验证

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "user-uuid",
    "name": "张三",
    "email": "zhangsan@company.com",
    "avatar": "https://..."
  },
  "accessToken": "eyJ...",
  "expiresAt": 1234567890
}
```

### POST /auth/refresh
刷新 Access Token

**Request:**
```json
{
  "refreshToken": "eyJ..."
}
```

**Response:**
```json
{
  "accessToken": "eyJ...",
  "expiresAt": 1234567890
}
```

### POST /auth/logout
登出并清除 Token

**Request:**
```json
{
  "accessToken": "eyJ..."
}
```

**Response:**
```json
{
  "success": true
}
```

### GET /auth/verify
验证 Token 有效性

**Headers:**
- `Authorization: Bearer <accessToken>`

**Response:**
```json
{
  "valid": true,
  "user": {
    "id": "user-uuid",
    "name": "张三"
  }
}
```

---

## 技术约束
- Node.js + Express
- Microsoft Authentication Library (MSAL)
- Token 加密存储
- HTTPS 强制

## 依赖服务
- Microsoft Identity Platform
- Azure AD

## 对外暴露
- REST API 端点供 Chrome Extension 和其他服务调用
- Token 验证中间件供其他服务使用
