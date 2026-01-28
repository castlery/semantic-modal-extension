# Unit 2: Auth Service - 领域模型

## 领域概述

认证服务负责 Microsoft OAuth 认证流程、Token 管理和用户身份验证。

---

## 限界上下文 (Bounded Context)

```
┌─────────────────────────────────────────────────────────────────┐
│                     Auth Context                                 │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │     User     │  │   Session    │  │    Token     │           │
│  │  Aggregate   │  │  Aggregate   │  │  Aggregate   │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 聚合 (Aggregates)

### 1. User 聚合

**聚合根：User**

管理用户身份信息。

```
User (聚合根)
    │
    ├── UserId (值对象)
    ├── MicrosoftId (值对象) - Microsoft 账号唯一标识
    ├── Email (值对象)
    ├── DisplayName
    ├── Avatar (值对象)
    ├── CreatedAt
    └── LastLoginAt
```

**不变量 (Invariants)：**
- User 必须有唯一的 UserId
- MicrosoftId 必须唯一
- Email 必须是有效的邮箱格式

---

### 2. Session 聚合

**聚合根：AuthSession**

管理用户认证会话。

```
AuthSession (聚合根)
    │
    ├── SessionId (值对象)
    ├── UserId
    ├── Status (值对象: Pending/Active/Expired/Revoked)
    ├── CreatedAt
    ├── ExpiresAt
    │
    ├── OAuthState (值对象)
    │       ├── state: string (防 CSRF)
    │       ├── codeVerifier: string (PKCE)
    │       └── redirectUri: string
    │
    └── DeviceInfo (值对象)
            ├── userAgent: string
            ├── ipAddress: string
            └── deviceId: string
```

**不变量 (Invariants)：**
- AuthSession 必须有唯一的 SessionId
- Pending 状态的 Session 必须有 OAuthState
- Active 状态的 Session 必须关联有效的 Token

**状态转换：**
```
Pending → Active → Expired
    ↓        ↓
  Revoked  Revoked
```

---

### 3. Token 聚合

**聚合根：TokenPair**

管理 OAuth Token 对。

```
TokenPair (聚合根)
    │
    ├── TokenId (值对象)
    ├── UserId
    ├── SessionId
    ├── Status (值对象: Active/Refreshing/Expired/Revoked)
    │
    ├── AccessToken (值对象)
    │       ├── token: string (加密存储)
    │       ├── expiresAt: DateTime
    │       └── scopes: string[]
    │
    ├── RefreshToken (值对象)
    │       ├── token: string (加密存储)
    │       └── expiresAt: DateTime
    │
    ├── CreatedAt
    └── LastRefreshedAt
```

**不变量 (Invariants)：**
- TokenPair 必须有唯一的 TokenId
- AccessToken 和 RefreshToken 必须加密存储
- RefreshToken.expiresAt 必须大于 AccessToken.expiresAt
- 只有 Active 状态的 Token 才能用于 API 调用

---

## 值对象 (Value Objects)

### UserId
```
UserId
    └── value: string (UUID)
```

### MicrosoftId
```
MicrosoftId
    └── value: string (Microsoft 账号 OID)
```

### Email
```
Email
    └── value: string
    
    验证规则：
    - 必须包含 @
    - 必须是有效的邮箱格式
```

### Avatar
```
Avatar
    └── url: string (头像 URL)
```

### SessionId
```
SessionId
    └── value: string (UUID)
```

### TokenId
```
TokenId
    └── value: string (UUID)
```

### OAuthState
```
OAuthState
    ├── state: string (随机字符串，防 CSRF)
    ├── codeVerifier: string (PKCE code_verifier)
    └── redirectUri: string
    
    方法：
    - generateCodeChallenge(): string (SHA256 hash of codeVerifier)
```

### AccessToken
```
AccessToken
    ├── token: string (加密)
    ├── expiresAt: DateTime
    └── scopes: string[]
    
    方法：
    - isExpired(): boolean
    - isExpiringSoon(threshold): boolean (默认 5 分钟)
    - decrypt(): string
```

### RefreshToken
```
RefreshToken
    ├── token: string (加密)
    └── expiresAt: DateTime
    
    方法：
    - isExpired(): boolean
    - decrypt(): string
```

### DeviceInfo
```
DeviceInfo
    ├── userAgent: string
    ├── ipAddress: string
    └── deviceId: string
```

---

## 领域事件 (Domain Events)

### User 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| UserCreated | 首次登录创建用户 | userId, microsoftId, email |
| UserLoggedIn | 用户登录成功 | userId, sessionId, loginAt |
| UserLoggedOut | 用户登出 | userId, sessionId, logoutAt |
| UserInfoUpdated | 用户信息更新 | userId, updatedFields |

### Session 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| SessionCreated | 创建认证会话 | sessionId, oauthState |
| SessionActivated | 会话激活（登录成功） | sessionId, userId |
| SessionExpired | 会话过期 | sessionId, expiredAt |
| SessionRevoked | 会话撤销（登出） | sessionId, revokedAt |

### Token 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| TokenPairCreated | Token 对创建 | tokenId, userId, expiresAt |
| TokenRefreshed | Token 刷新成功 | tokenId, newExpiresAt |
| TokenRefreshFailed | Token 刷新失败 | tokenId, errorCode |
| TokenExpired | Token 过期 | tokenId, expiredAt |
| TokenRevoked | Token 撤销 | tokenId, revokedAt |

---

## 领域服务 (Domain Services)

### 1. OAuthService

**职责：** 处理 Microsoft OAuth 认证流程。

**方法：**
```
initiateLogin(deviceInfo) → { authUrl, sessionId }
    1. 创建 AuthSession (Pending 状态)
    2. 生成 OAuthState (state + codeVerifier)
    3. 构建 Microsoft OAuth 授权 URL
    4. 返回授权 URL 和 SessionId

handleCallback(code, state) → { user, tokenPair }
    1. 验证 state 匹配
    2. 使用 code 交换 Token
    3. 获取用户信息
    4. 创建或更新 User
    5. 创建 TokenPair
    6. 激活 AuthSession
    7. 返回用户和 Token

buildAuthUrl(oauthState) → string
    - 构建 Microsoft OAuth 授权 URL
    - 包含 client_id, redirect_uri, scope, state, code_challenge
```

### 2. TokenManagementService

**职责：** 管理 Token 的生命周期。

**方法：**
```
refreshToken(tokenId) → TokenPair
    1. 获取当前 TokenPair
    2. 验证 RefreshToken 未过期
    3. 调用 Microsoft API 刷新 Token
    4. 更新 TokenPair
    5. 发布 TokenRefreshed 事件
    6. 返回新的 TokenPair

verifyToken(accessToken) → { valid, user }
    1. 解密 AccessToken
    2. 验证 Token 签名
    3. 检查是否过期
    4. 返回验证结果和用户信息

revokeToken(tokenId) → void
    1. 获取 TokenPair
    2. 调用 Microsoft API 撤销 Token
    3. 更新状态为 Revoked
    4. 发布 TokenRevoked 事件

scheduleRefresh(tokenPair) → void
    - 计算刷新时间（过期前 5 分钟）
    - 设置定时任务自动刷新
```

### 3. SessionManagementService

**职责：** 管理用户会话。

**方法：**
```
createSession(deviceInfo) → AuthSession
    1. 生成 SessionId
    2. 生成 OAuthState
    3. 创建 AuthSession (Pending)
    4. 发布 SessionCreated 事件
    5. 返回 AuthSession

activateSession(sessionId, userId, tokenId) → AuthSession
    1. 获取 AuthSession
    2. 验证状态为 Pending
    3. 关联 UserId 和 TokenId
    4. 更新状态为 Active
    5. 发布 SessionActivated 事件
    6. 返回更新后的 AuthSession

logout(sessionId) → void
    1. 获取 AuthSession
    2. 撤销关联的 Token
    3. 更新状态为 Revoked
    4. 发布 SessionRevoked 事件
    5. 发布 UserLoggedOut 事件
```

---

## 仓储 (Repositories)

### UserRepository
```
接口：
- findById(userId) → User
- findByMicrosoftId(microsoftId) → User
- findByEmail(email) → User
- save(user) → void
- updateLastLogin(userId, loginAt) → void
```

### AuthSessionRepository
```
接口：
- findById(sessionId) → AuthSession
- findByUserId(userId) → AuthSession[]
- findByState(state) → AuthSession
- save(authSession) → void
- delete(sessionId) → void
- findExpired() → AuthSession[]
```

### TokenPairRepository
```
接口：
- findById(tokenId) → TokenPair
- findByUserId(userId) → TokenPair[]
- findBySessionId(sessionId) → TokenPair
- save(tokenPair) → void
- delete(tokenId) → void
- findExpiringSoon(threshold) → TokenPair[]
```

---

## 策略 (Policies)

### 1. TokenAutoRefreshPolicy

**触发事件：** 定时任务（每 1 分钟）

**行为：**
1. 查找即将过期的 Token（5 分钟内）
2. 对每个 Token 执行刷新
3. 如果刷新失败，发布 TokenRefreshFailed 事件

### 2. SessionCleanupPolicy

**触发事件：** 定时任务（每 1 小时）

**行为：**
1. 查找所有过期的 Session
2. 更新状态为 Expired
3. 清理关联的 Token
4. 发布 SessionExpired 事件

### 3. SingleSessionPolicy

**触发事件：** SessionActivated

**行为：**
1. 检查用户是否有其他活跃 Session
2. 如果有，可选择：
   - A) 允许多设备登录（当前策略）
   - B) 撤销旧 Session（单设备登录）

---

## 安全考虑

### Token 存储
- AccessToken 和 RefreshToken 使用 AES-256 加密存储
- 加密密钥从环境变量读取
- 不在日志中记录 Token 明文

### PKCE 流程
- 使用 PKCE (Proof Key for Code Exchange) 增强安全性
- code_verifier 使用 43-128 字符的随机字符串
- code_challenge 使用 SHA256 哈希

### State 验证
- OAuth state 参数防止 CSRF 攻击
- state 使用 UUID v4 生成
- 验证 state 匹配后立即删除

---

## 领域模型图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Auth Domain                                    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                       User Aggregate                             │    │
│  │  ┌───────────┐    ┌─────────────┐    ┌───────────┐              │    │
│  │  │   User    │───►│ MicrosoftId │    │   Email   │              │    │
│  │  │  (Root)   │    │(Value Obj)  │    │(Value Obj)│              │    │
│  │  └───────────┘    └─────────────┘    └───────────┘              │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Session Aggregate                            │    │
│  │  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐          │    │
│  │  │ AuthSession │───►│ OAuthState  │    │ DeviceInfo  │          │    │
│  │  │   (Root)    │    │(Value Obj)  │    │(Value Obj)  │          │    │
│  │  └─────────────┘    └─────────────┘    └─────────────┘          │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Token Aggregate                             │    │
│  │  ┌───────────┐    ┌─────────────┐    ┌──────────────┐           │    │
│  │  │ TokenPair │───►│ AccessToken │    │ RefreshToken │           │    │
│  │  │  (Root)   │    │(Value Obj)  │    │ (Value Obj)  │           │    │
│  │  └───────────┘    └─────────────┘    └──────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Domain Services                              │    │
│  │  ┌───────────────┐  ┌──────────────────────┐                    │    │
│  │  │  OAuthService │  │TokenManagementService│                    │    │
│  │  └───────────────┘  └──────────────────────┘                    │    │
│  │  ┌─────────────────────────┐                                    │    │
│  │  │SessionManagementService │                                    │    │
│  │  └─────────────────────────┘                                    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```
