import os
import json
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from langchain.text_splitter import CharacterTextSplitter
from langchain.vectorstores import FAISS
# 删除 OpenAIEmbeddings 导入，使用 HuggingFace 的本地嵌入模型替代
from langchain.embeddings import HuggingFaceEmbeddings
from ollama import chat, ChatResponse

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)

DOCS_DIR = "./docs"

# 读取 Markdown 文档
def load_docs():
    docs = []
    # 检查 docs 目录是否存在
    if not os.path.exists(DOCS_DIR):
        os.makedirs(DOCS_DIR)
        # 创建一个示例文档
        with open(os.path.join(DOCS_DIR, "example.md"), "w", encoding="utf-8") as f:
            f.write("# 示例文档\n\n这是一个示例文档，用于测试博客聊天系统。")
    
    for filename in os.listdir(DOCS_DIR):
        if filename.endswith(".md"):
            path = os.path.join(DOCS_DIR, filename)
            with open(path, "r", encoding="utf-8") as f:
                content = f.read()
            docs.append({"filename": filename, "content": content})
    return docs

# 向量数据库
def create_vectorstore(docs):
    if not docs:
        # 如果没有文档，创建一个示例文档
        docs = [{"filename": "example.md", "content": "# 示例文档\n\n这是一个示例文档，用于测试博客聊天系统。"}]
        
    splitter = CharacterTextSplitter(chunk_size=500, chunk_overlap=50)
    docs_split = []
    texts, metadatas = [], []
    for doc in docs:
        chunks = splitter.split_text(doc["content"])
        for i, c in enumerate(chunks):
            doc_id = f"{doc['filename']}_{i}"
            docs_split.append({"id": doc_id, "filename": doc["filename"], "content": c, "highlights":[doc_id]})
            texts.append(c)
            metadatas.append(docs_split[-1])
    
    # 使用 HuggingFace 的本地嵌入模型，完全不依赖 OpenAI
    try:
        # 使用轻量级模型以减少内存占用
        embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
    except Exception as e:
        # 如果模型下载失败，使用另一个备选模型
        print(f"模型加载失败: {e}，尝试使用备选模型...")
        embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    
    vectorstore = FAISS.from_texts(texts, embeddings, metadatas=metadatas)
    return vectorstore, docs_split

docs = load_docs()
vectorstore, sources_list = create_vectorstore(docs)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    while True:
        try:
            data = await websocket.receive_text()
            data_json = json.loads(data)
            query = data_json.get("query", "")
            if not query: continue

            # 向量检索
            retriever = vectorstore.as_retriever()
            docs_for_query = retriever.get_relevant_documents(query)
            context_text = "\n".join([d.page_content for d in docs_for_query])

            # Ollama 问答 - 完全不使用 OpenAI
            prompt = f"根据下面文档内容回答问题，并在回答中提供可引用段落ID：\n\n{context_text}\n\n问题：{query}"
            try:
                # 使用 chat 函数调用 Ollama API
                response: ChatResponse = chat(
                    model="llama2",  # 确保本地已下载此模型
                    messages=[
                        {'role': 'user', 'content': prompt},
                    ],
                    stream=False
                )
                # 发送回答
                await websocket.send_json({"token": response.message.content})
            except Exception as e:
                # 发送错误信息
                await websocket.send_json({"token": f"Ollama 调用错误：{str(e)}"})
        except Exception as e:
            # 捕获其他可能的错误
            await websocket.send_json({"token": f"系统错误：{str(e)}"})
            break
        finally:
            # 返回相关文档
            await websocket.send_json({"sources": sources_list})
