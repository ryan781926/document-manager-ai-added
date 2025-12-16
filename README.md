# 文件管理系统

一个基于 React + Express + MySQL 的文件管理系统，支持多专业文件分类管理。

## 功能特性

- ✅ 用户登录认证（默认账号：admin/admin）
- ✅ 左侧导航：主页、暖通、电力、测试、网络
- ✅ 主页显示各专业文件统计
- ✅ 文件上传（支持指定专业和描述）
- ✅ 文件列表展示（文件名、描述、大小、上传时间、上传人）
- ✅ 文件操作：预览、下载、删除
- ✅ 搜索功能（按文件名搜索）
- ✅ 响应式设计

## 技术栈

- **前端**: React 18, React Router, Axios
- **后端**: Express.js, Multer (文件上传)
- **数据库**: MySQL
- **其他**: CORS, dotenv

## 安装步骤

### 1. 安装依赖

```bash
# 安装后端依赖
npm install

# 安装前端依赖
cd client
npm install
cd ..
```

或者使用一键安装：

```bash
npm run install-all
```

### 2. 配置数据库

1. 确保 MySQL 服务已启动

2. 配置数据库连接信息，复制 `.env.example` 为 `.env` 并修改：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=document_manager
PORT=5000
```

3. 初始化数据库（使用 Node.js 脚本，无需手动输入密码）：

```bash
npm run init-db
```

或者手动执行 `server/init.sql` 文件中的 SQL 语句。

### 3. 创建上传目录

```bash
mkdir -p server/uploads
```

### 4. 启动应用

**方式一：分别启动**

```bash
# 终端1：启动后端
npm start
# 或使用开发模式（自动重启）
npm run dev

# 终端2：启动前端
npm run client
```

**方式二：使用两个终端窗口**

后端运行在：http://localhost:5000
前端运行在：http://localhost:3000

## 使用说明

1. 访问 http://localhost:3000
2. 使用默认账号登录：
   - 用户名：admin
   - 密码：admin
3. 在主页查看各专业文件统计
4. 点击左侧专业标签进入对应专业页面
5. 点击"上传文件"按钮上传文件
6. 在文件列表中可以对文件进行预览、下载、删除操作
7. 使用左上角搜索框搜索文件名

## 项目结构

```
documentmanager2/
├── server/                 # 后端代码
│   ├── config/            # 配置文件
│   │   └── db.js         # 数据库配置
│   ├── routes/            # 路由
│   │   ├── auth.js       # 认证路由
│   │   └── files.js      # 文件路由
│   ├── uploads/          # 上传文件存储目录
│   ├── init.sql          # 数据库初始化脚本
│   └── index.js          # 服务器入口
├── client/                # 前端代码
│   ├── public/           # 静态文件
│   └── src/
│       ├── components/   # React 组件
│       │   ├── Login.js
│       │   ├── MainLayout.js
│       │   ├── Home.js
│       │   └── ProfessionPage.js
│       ├── App.js        # 主应用组件
│       └── index.js     # 入口文件
├── .env                  # 环境变量（需自行创建）
├── .env.example          # 环境变量示例
└── package.json          # 项目配置
```

## API 接口

### 认证接口

- `POST /api/auth/login` - 用户登录

### 文件接口

- `GET /api/files/list` - 获取文件列表（支持 profession 和 search 参数）
- `GET /api/files/stats` - 获取各专业文件统计
- `POST /api/files/upload` - 上传文件
- `DELETE /api/files/:id` - 删除文件
- `GET /api/files/download/:id` - 下载文件
- `GET /api/files/preview/:id` - 预览文件

## 注意事项

1. 确保 MySQL 服务正常运行
2. 确保端口 3000 和 5000 未被占用
3. 上传的文件存储在 `server/uploads` 目录
4. 生产环境请修改默认密码并加强安全措施

## 后续扩展

- [ ] 用户权限管理
- [ ] 文件分类标签
- [ ] 文件版本管理
- [ ] 批量上传/下载
- [ ] 文件预览增强（支持更多格式）
- [ ] 日志记录
