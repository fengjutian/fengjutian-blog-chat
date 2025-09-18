
          
# 博客聊天系统

一个基于 FastAPI 和 React 的博客聊天系统，允许用户通过聊天界面查询和互动博客内容。

## 技术栈

### 后端
- Python
- FastAPI
- WebSocket
- LangChain
- FAISS 向量存储
- Ollama LLM

### 前端
- React + TypeScript
- Vite
- React Markdown
- WebSocket
- Tailwind CSS
- react-syntax-highlighter

## 项目结构

```
├── backend/             # 后端代码
│   ├── main.py          # 主程序入口
│   ├── requirements.txt # Python 依赖
│   └── docs/            # Markdown 文档存储目录
├── frontend/            # 前端代码
│   ├── src/             # React 源代码
│   │   ├── components/  # React 组件
│   │   ├── App.tsx      # 应用主组件
│   │   └── main.tsx     # 前端入口
│   ├── package.json     # Node.js 依赖
│   └── vite.config.ts   # Vite 配置
└── README.md            # 项目说明文档
```

## 功能特点

### 后端功能
- 自动加载 docs 目录下的 Markdown 文档
- 使用 LangChain 将文档分割并创建向量索引
- 提供 WebSocket 接口处理用户查询
- 通过 FAISS 向量检索相关文档内容
- 使用 Ollama LLM 生成基于检索内容的回答
- 支持跨域请求

### 前端功能
- 三栏式布局：聊天问答区、搜索区和文档展示区
- 实时聊天交互，支持 Markdown 渲染和代码高亮
- 文档内容搜索功能
- 引用段落展开/收起功能
- 点击查看原始文档，并高亮相关段落
- 响应式设计，适配不同屏幕尺寸

## 快速开始

### 后端启动

1. 安装依赖

```bash
cd backend
pip install -r requirements.txt
```

2. 准备文档

将 Markdown 格式的博客文章放入 `backend/docs` 目录

3. 启动服务器

```bash
uvicorn main:app --reload
```

服务器将在 http://localhost:8000 启动

### 前端启动

1. 安装依赖

```bash
cd frontend
npm install
```

2. 启动开发服务器

```bash
npm run dev
```

前端将在 http://localhost:5173 启动

## 工作原理

1. **文档处理流程**：
   - 后端启动时自动加载 docs 目录下的所有 Markdown 文件
   - 使用 CharacterTextSplitter 将文档分割成适合向量存储的小块
   - 使用 OpenAIEmbeddings 创建文档向量
   - 将向量和文档元数据存储在 FAISS 向量数据库中

2. **问答流程**：
   - 前端通过 WebSocket 发送用户查询
   - 后端使用向量检索找到最相关的文档片段
   - 将检索到的内容作为上下文传递给 Ollama LLM
   - LLM 生成回答并通过 WebSocket 流式返回
   - 前端接收并展示回答和相关文档引用

## 配置说明

### 后端配置
- `DOCS_DIR`：文档存储目录，默认为 `./docs`
- WebSocket 端点：`/ws`
- CORS 配置：允许所有来源的请求
- Ollama 模型：默认使用 llama2 模型
- 向量嵌入：使用 OpenAIEmbeddings
- 文档分割：chunk_size=500, chunk_overlap=50

### 前端配置
- WebSocket 连接：`ws://localhost:8000/ws`
- Markdown 渲染：支持 GFM (GitHub Flavored Markdown)
- 代码高亮：使用 Prism 和 oneDark 主题

## 使用方法

1. 在左侧聊天栏输入问题并提交
2. 查看机器人的回答和引用的文档片段
3. 点击"展开引用段落"查看完整引用内容
4. 点击"查看原文档"在右侧面板查看完整文档
5. 使用搜索框搜索特定内容
6. 点击搜索结果跳转到对应文档位置

## 开发说明

### 后端开发
- 如需使用不同的 LLM 模型，请修改 `ollama_client.completion` 中的 `model` 参数
- 如需调整向量检索的精度，可以修改 `vectorstore.as_retriever()` 的参数
- 如需更改文档分割策略，可以修改 `CharacterTextSplitter` 的配置

### 前端开发
- 组件结构：主应用使用 `QAThreeColumn` 组件实现三栏布局
- 状态管理：使用 React Hooks 管理组件状态
- WebSocket 连接：在组件挂载时建立，卸载时关闭

## 注意事项
- 确保 Ollama 服务已在本地运行
- 确保 docs 目录包含有效的 Markdown 文件
- 目前系统使用 OpenAIEmbeddings，如需使用其他嵌入模型需相应修改代码
- WebSocket 连接依赖于前后端服务同时运行

## License

MIT License
        