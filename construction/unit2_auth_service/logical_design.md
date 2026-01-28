# Unit 2: Auth Service - 逻辑设计

## 概述

认证服务的逻辑设计，基于 Express.js + MongoDB + 内存 EventEmitter 架构。

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Auth Service (Port: 3001)                        │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                        API Layer (Express.js)                    │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │    │
│  │  │ AuthRouter  │  │HealthRouter│  │  Middleware │              │    │
│  │  └──────┬──────┘  └─────────────┘  └──────┬──────┘              │    │
│  │         │                                  │                     │    │
│  │         │         ┌────────────────────────┘                     │    │
│  │         ▼         ▼                                              │    │
│  │  ┌─────────────────────────────────────────────────────────┐    │    │
│  │  │                  Application Layer                       │    │    │
│  │  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │    │    │
│  │  │  │AuthController│  │TokenController│ │SessionController│  │    │    │
│  │  │  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │    │    │
│  │  └─────────┼─────────────────┼─────────────────┼───────────┘    │    │
│  │            │                 │                 │                 │    │
│  │            ▼                 ▼                 ▼                 │    │
│  │  ┌─────────────────────────────────────────────────────────┐    │    │
│  │  │                    Domain Layer                          │    │    │
│  │  │  ┌────────────┐  ┌──────────────────┐  ┌─────────────┐  │    │    │
│  │  │  │OAuthService│  │TokenMgmtService  │  │SessionMgmtSvc│ │    │    │
│  │  │  └──────┬─────┘  └────────┬─────────┘  └──────┬──────┘  │    │    │
│  │  └─────────┼─────────────────┼──────────────────┼──────────┘    │    │
│  │            │                 │                  │                │    │
│  │            ▼                 ▼                  ▼                │    │
│  │  ┌─────────────────────────────────────────────────────────┐    │    │
│  │  │                Infrastructure Layer                      │    │    │
│  │  │  ┌────────────┐  ┌────────────┐  ┌────────────────────┐ │    │    │
│  │  │  │UserRepo    │  │SessionRepo │  │TokenPairRepo       │ │    │    │
│  │  │  └──────┬─────┘  └──────┬─────┘  └──────┬─────────────┘ │    │    │
│  │  │         │               │               │                │    │    │
│  │  │         └───────────────┼───────────────┘                │    │    │
│  │  │                         ▼                                │    │    │
│  │  │                  ┌────────────┐                          │    │    │
│  │  │                  │  MongoDB   │                          │    │    │
│  │  │                  └────────────┘                          │    │    │
│  │  └─────────────────────────────────────────────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Event Bus (EventEmitter)                    │    │
│  │  Events: UserLoggedIn, TokenRefreshed, SessionExpired, etc.     │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
                    ┌───────────────────────────────┐
                    │  Microsoft Identity Platform  │
                    └───────────────────────────────┘
```

---

## 目录结构

```
auth-service/
├── src/
│   ├── api/                          # API 层
│   │   ├── routes/
│   │   │   ├── auth.routes.ts        # 认证路由
│   │   │   └── health.routes.ts      # 健康检查路由
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts    # 认证控制器
│   │   │   ├── token.controller.ts   # Token 控制器
│   │   │   └── session.controller.ts # 会话控制器
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.ts    # 认证中间件
│   │   │   ├── error.middleware.ts   # 错误处理中间件
│   │   │   └── logging.middleware.ts # 日志中间件
│   │   └── validators/
│   │       └── auth.validator.ts     # 请求验证
│   │
│   ├── application/                  # 应用层
│   │   ├── use-cases/
│   │   │   ├── login.use-case.ts     # 登录用例
│   │   │   ├── callback.use-case.ts  # OAuth 回调用例
│   │   │   ├── refresh.use-case.ts   # Token 刷新用例
│   │   │   ├── logout.use-case.ts    # 登出用例
│   │   │   └── verify.use-case.ts    # Token 验证用例
│   │   └── dtos/
│   │       ├── login.dto.ts
│   │       ├── callback.dto.ts
│   │       └── token.dto.ts
│   │
│   ├── domain/                       # 领域层
│   │   ├── entities/
│   │   │   ├── user.entity.ts
│   │   │   ├── session.entity.ts
│   │   │   └── token-pair.entity.ts
│   │   ├── value-objects/
│   │   │   ├── user-id.vo.ts
│   │   │   ├── email.vo.ts
│   │   │   ├── oauth-state.vo.ts
│   │   │   ├── access-token.vo.ts
│   │   │   └── refresh-token.vo.ts
│   │   ├── services/
│   │   │   ├── oauth.service.ts
│   │   │   ├── token-management.service.ts
│   │   │   └── session-management.service.ts
│   │   ├── events/
│   │   │   ├── user-logged-in.event.ts
│   │   │   ├── token-refreshed.event.ts
│   │   │   └── session-expired.event.ts
│   │   └── repositories/
│   │       ├── user.repository.interface.ts
│   │       ├── session.repository.interface.ts
│   │       └── token-pair.repository.interface.ts
│   │
│   ├── infrastructure/               # 基础设施层
│   │   ├── database/
│   │   │   ├── mongodb.connection.ts
│   │   │   └── models/
│   │   │       ├── user.model.ts
│   │   │       ├── session.model.ts
│   │   │       └── token-pair.model.ts
│   │   ├── repositories/
│   │   │   ├── user.repository.impl.ts
│   │   │   ├── session.repository.impl.ts
│   │   │   └── token-pair.repository.impl.ts
│   │   ├── external/
│   │   │   └── microsoft-oauth.client.ts
│   │   ├── encryption/
│   │   │   └── token-encryption.service.ts
│   │   └── event-bus/
│   │       └── event-emitter.ts
│   │
│   ├── config/
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   └── oauth.config.ts
│   │
│   └── app.ts                        # 应用入口
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── package.json
├── tsconfig.json
└── .env.example
```

---

## 模块设计

### 1. API 层

#### 1.1 路由定义

| 方法 | 路径 | 控制器方法 | 描述 |
|------|------|------------|------|
| POST | /api/v1/auth/login | AuthController.login | 发起登录 |
| GET | /api/v1/auth/callback | AuthController.callback | OAuth 回调 |
| POST | /api/v1/auth/refresh | TokenController.refresh | 刷新 Token |
| POST | /api/v1/auth/logout | SessionController.logout | 登出 |
| GET | /api/v1/auth/verify | TokenController.verify | 验证 Token |
| GET | /api/v1/health | HealthController.check | 健康检查 |

#### 1.2 中间件链

```
Request
    │
    ▼
┌─────────────────┐
│ LoggingMiddleware│  ← 记录请求日志
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ CorsMiddleware  │  ← 处理跨域
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ AuthMiddleware  │  ← 验证 Token (部分路由)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ ValidatorMiddleware│ ← 验证请求参数
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Controller    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ ErrorMiddleware │  ← 统一错误处理
└─────────────────┘
```

---

### 2. 应用层

#### 2.1 用例设计

##### LoginUseCase
```
输入: DeviceInfo
输出: { authUrl: string, sessionId: string }

流程:
1. 调用 SessionManagementService.createSession(deviceInfo)
2. 调用 OAuthService.buildAuthUrl(session.oauthState)
3. 返回授权 URL 和 SessionId
```

##### CallbackUseCase
```
输入: { code: string, state: string }
输出: { user: User, accessToken: string, expiresAt: number }

流程:
1. 调用 SessionManagementService.findByState(state)
2. 验证 Session 状态为 Pending
3. 调用 OAuthService.exchangeToken(code, session.oauthState)
4. 调用 OAuthService.getUserInfo(accessToken)
5. 调用 UserRepository.findOrCreate(userInfo)
6. 调用 TokenManagementService.createTokenPair(tokens)
7. 调用 SessionManagementService.activateSession(sessionId, userId, tokenId)
8. 发布 UserLoggedIn 事件
9. 返回用户信息和 Token
```

##### RefreshUseCase
```
输入: { refreshToken: string }
输出: { accessToken: string, expiresAt: number }

流程:
1. 调用 TokenManagementService.findByRefreshToken(refreshToken)
2. 验证 RefreshToken 未过期
3. 调用 OAuthService.refreshToken(refreshToken)
4. 调用 TokenManagementService.updateTokenPair(tokenId, newTokens)
5. 发布 TokenRefreshed 事件
6. 返回新的 AccessToken
```

##### LogoutUseCase
```
输入: { accessToken: string }
输出: { success: boolean }

流程:
1. 调用 TokenManagementService.findByAccessToken(accessToken)
2. 调用 TokenManagementService.revokeToken(tokenId)
3. 调用 SessionManagementService.revokeSession(sessionId)
4. 发布 UserLoggedOut 事件
5. 返回成功状态
```

##### VerifyUseCase
```
输入: { accessToken: string }
输出: { valid: boolean, user?: User }

流程:
1. 调用 TokenManagementService.verifyToken(accessToken)
2. 如果有效，获取关联的用户信息
3. 返回验证结果
```

---

### 3. 领域层

#### 3.1 实体映射

| 领域实体 | MongoDB Collection | 主要字段 |
|----------|-------------------|----------|
| User | users | _id, microsoftId, email, displayName, avatar, createdAt, lastLoginAt |
| AuthSession | sessions | _id, userId, status, oauthState, deviceInfo, createdAt, expiresAt |
| TokenPair | tokens | _id, userId, sessionId, accessToken, refreshToken, status, createdAt |

#### 3.2 领域服务职责

| 服务 | 职责 | 依赖 |
|------|------|------|
| OAuthService | OAuth 流程处理 | MicrosoftOAuthClient |
| TokenManagementService | Token 生命周期管理 | TokenPairRepository, EncryptionService |
| SessionManagementService | 会话管理 | SessionRepository, EventBus |

---

### 4. 基础设施层

#### 4.1 MongoDB Schema 设计

##### Users Collection
```
{
  _id: ObjectId,
  microsoftId: String (unique, indexed),
  email: String (unique, indexed),
  displayName: String,
  avatar: String,
  createdAt: Date,
  lastLoginAt: Date
}
```

##### Sessions Collection
```
{
  _id: ObjectId,
  userId: ObjectId (indexed),
  status: String (enum: Pending/Active/Expired/Revoked),
  oauthState: {
    state: String (indexed),
    codeVerifier: String,
    redirectUri: String
  },
  deviceInfo: {
    userAgent: String,
    ipAddress: String,
    deviceId: String
  },
  createdAt: Date,
  expiresAt: Date (TTL index)
}
```

##### Tokens Collection
```
{
  _id: ObjectId,
  userId: ObjectId (indexed),
  sessionId: ObjectId (indexed),
  accessToken: String (encrypted),
  accessTokenExpiresAt: Date,
  refreshToken: String (encrypted),
  refreshTokenExpiresAt: Date,
  scopes: [String],
  status: String (enum: Active/Refreshing/Expired/Revoked),
  createdAt: Date,
  lastRefreshedAt: Date
}
```

#### 4.2 外部服务集成

##### MicrosoftOAuthClient
```
职责: 与 Microsoft Identity Platform 交互

方法:
- buildAuthorizationUrl(state, codeChallenge, redirectUri) → string
- exchangeCodeForTokens(code, codeVerifier, redirectUri) → TokenResponse
- refreshAccessToken(refreshToken) → TokenResponse
- getUserInfo(accessToken) → UserInfo
- revokeToken(token) → void
```

#### 4.3 加密服务

##### TokenEncryptionService
```
职责: Token 加密存储

方法:
- encrypt(plainText) → encryptedText
- decrypt(encryptedText) → plainText

算法: AES-256-GCM
密钥来源: 环境变量 TOKEN_ENCRYPTION_KEY
```

---

## 事件设计

### 事件定义

| 事件名 | 触发时机 | 数据结构 |
|--------|----------|----------|
| UserLoggedIn | 用户登录成功 | { userId, sessionId, loginAt } |
| UserLoggedOut | 用户登出 | { userId, sessionId, logoutAt } |
| TokenRefreshed | Token 刷新成功 | { tokenId, newExpiresAt } |
| TokenExpired | Token 过期 | { tokenId, expiredAt } |
| SessionExpired | 会话过期 | { sessionId, expiredAt } |

### 事件处理器

| 事件 | 处理器 | 行为 |
|------|--------|------|
| TokenExpired | TokenExpirationHandler | 更新 Token 状态，通知关联 Session |
| SessionExpired | SessionCleanupHandler | 清理过期 Session，撤销关联 Token |

---

## 定时任务

| 任务 | 频率 | 职责 |
|------|------|------|
| TokenAutoRefresh | 每 1 分钟 | 刷新即将过期的 Token |
| SessionCleanup | 每 1 小时 | 清理过期 Session |
| TokenCleanup | 每 1 小时 | 清理过期 Token |

---

## 错误处理

### 错误码定义

| 错误码 | HTTP 状态 | 描述 |
|--------|-----------|------|
| AUTH_001 | 401 | Token 无效 |
| AUTH_002 | 401 | Token 已过期 |
| AUTH_003 | 401 | Refresh Token 无效 |
| AUTH_004 | 400 | OAuth State 不匹配 |
| AUTH_005 | 400 | OAuth Code 无效 |
| AUTH_006 | 500 | Microsoft API 调用失败 |

### 错误响应格式
```
{
  "error": "AUTH_001",
  "message": "Token is invalid",
  "details": {}
}
```

---

## 配置管理

### 环境变量

| 变量名 | 描述 | 示例 |
|--------|------|------|
| PORT | 服务端口 | 3001 |
| MONGODB_URI | MongoDB 连接字符串 | mongodb://localhost:27017/auth |
| MS_CLIENT_ID | Microsoft App Client ID | xxx-xxx-xxx |
| MS_CLIENT_SECRET | Microsoft App Client Secret | xxx |
| MS_TENANT_ID | Microsoft Tenant ID | common |
| MS_REDIRECT_URI | OAuth 回调 URL | http://localhost:3001/api/v1/auth/callback |
| TOKEN_ENCRYPTION_KEY | Token 加密密钥 | 32字节随机字符串 |
| SESSION_EXPIRY | Session 过期时间(秒) | 86400 |
| ACCESS_TOKEN_EXPIRY | Access Token 过期时间(秒) | 3600 |

---

## 依赖关系图

```
┌─────────────────────────────────────────────────────────────────┐
│                        Dependencies                              │
│                                                                  │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐        │
│  │  express    │     │  mongoose   │     │    msal     │        │
│  │  (API)      │     │  (MongoDB)  │     │  (OAuth)    │        │
│  └─────────────┘     └─────────────┘     └─────────────┘        │
│                                                                  │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐        │
│  │   cors      │     │   helmet    │     │   dotenv    │        │
│  │  (CORS)     │     │ (Security)  │     │  (Config)   │        │
│  └─────────────┘     └─────────────┘     └─────────────┘        │
│                                                                  │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐        │
│  │   winston   │     │    joi      │     │   crypto    │        │
│  │  (Logging)  │     │(Validation) │     │(Encryption) │        │
│  └─────────────┘     └─────────────┘     └─────────────┘        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```
