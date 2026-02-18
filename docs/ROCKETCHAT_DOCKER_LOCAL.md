# Rocket.Chat 本地 Docker 测试部署

用于在本地用 Docker 快速起一个 Rocket.Chat 服务，配合 yudao-ui-admin-app 做 IM 联调。

---

## 方式一：最简 docker-compose（推荐本地测试）

在任意目录新建 `docker-compose.yml`，内容如下：

```yaml
# Apple Silicon (M1/M2/M3) 需为各服务加 platform: linux/amd64
services:
  mongo:
    image: mongo:6
    platform: linux/amd64   # Mac ARM 必加，否则 no matching manifest for linux/arm64
    restart: unless-stopped
    volumes:
      - rocketchat-mongo-data:/data/db
    environment:
      MONGO_INITDB_REPLICA_SET: rs0
    command: mongod --replSet rs0 --bind_ip_all

  rocketchat:
    image: registry.rocket.chat/rocketchat/rocket.chat:latest
    platform: linux/amd64   # Mac ARM 必加
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      ROOT_URL: http://localhost:3000
      MONGO_URL: mongodb://mongo:27017/rocketchat?replicaSet=rs0
      MONGO_OPLOG_URL: mongodb://mongo:27017/local?replicaSet=rs0
    depends_on:
      - mongo

volumes:
  rocketchat-mongo-data:
```

**注意**：MongoDB 需以副本集方式启动，Rocket.Chat 才能正常连。首次启动后需进 mongo 容器执行一次 `rs.initiate()`（见下）。

### 1. 启动

```bash
cd /path/to/your/dir
docker compose up -d
```

### 2. 初始化 MongoDB 副本集（首次必须）

Mongo 起来后执行：

```bash
docker compose exec mongo mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo:27017'}]})"
```

看到 `ok: 1` 后，重启 Rocket.Chat 让它们重连：

```bash
docker compose restart rocketchat
```

### 3. 访问

- 浏览器打开：**http://localhost:3000**
- 按页面向导创建管理员账号并完成初始化

### 4. 停止与清理

```bash
docker compose down
# 删除数据卷（清空所有数据）：
docker compose down -v
```

---

## 方式二：使用官方 rocketchat-compose 仓库

适合需要和官方保持一致的场景。

### 1. 克隆并配置

```bash
git clone --depth 1 https://github.com/RocketChat/rocketchat-compose.git
cd rocketchat-compose
cp .env.example .env
```

编辑 `.env`，本地测试可只改/确认：

```plaintext
RELEASE=7.5.0
DOMAIN=localhost
ROOT_URL=http://localhost:3000
```

（若没有 `RELEASE` 可先不设，用默认镜像。）

### 2. 只起数据库 + Rocket.Chat（不要 Traefik、监控）

```bash
docker compose -f compose.database.yml -f compose.yml up -d
```

### 3. 初始化 MongoDB 副本集（若官方 compose 里 mongo 未自动初始化）

```bash
docker compose exec mongo mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo:27017'}]})"
docker compose restart rocketchat
```

### 4. 访问

打开 **http://localhost:3000**，按向导完成管理员与工作区设置。

---

## App 与模拟器访问本机 Rocket.Chat

- **浏览器 / 本机 App**：直接用 `http://localhost:3000` 即可。
- **iOS 模拟器**：一般也可用 `http://localhost:3000`。
- **Android 模拟器**：本机需用 `10.0.2.2`，即 `http://10.0.2.2:3000`（与 yudao 的 API 同理）。
- **真机**：手机和电脑需在同一局域网，把 `localhost` 换成电脑局域网 IP，例如 `http://192.168.1.100:3000`，并在 `.env` 里把 `ROOT_URL` 改成同一地址。

---

## 获取 API 测试用 Token（用于联调 REST API）

1. 在浏览器登录 Rocket.Chat（http://localhost:3000）。
2. 点击头像 → **My Account** → **Personal Access Tokens**。
3. 新建 Token，勾选所需权限（如 `chat:sendMessage`、`rooms:read` 等），生成后复制 **Token** 和 **UserId**。
4. 请求 RC REST API 时在 Header 里带：
   - `X-Auth-Token: <Token>`
   - `X-User-Id: <UserId>`

即可在 Postman 或 yudao-ui-admin-app 里用该 Token 调接口做“即时送达”前的功能测试。

---

## 参考

- [Rocket.Chat Docker 官方文档](https://docs.rocket.chat/deploy-with-docker-docker-compose)
- [rocketchat-compose 仓库](https://github.com/RocketChat/rocketchat-compose)
