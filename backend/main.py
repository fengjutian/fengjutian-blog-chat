import os, json
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from langchain.text_splitter import CharacterTextSplitter
from langchain.vectorstores import FAISS
from langchain.embeddings import OpenAIEmbeddings
from ollama import Ollama

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)

DOCS_DIR = "./docs"

# 读取 Markdown 文档
def load_docs():
    docs = []
    for filename in os.listdir(DOCS_DIR):
        if filename.endswith(".md"):
            path = os.path.join(DOCS_DIR, filename)
            with open(path, "r", encoding="utf-8") as f:
                content = f.read()
            docs.append({"filename": filename, "content": content})
    return docs

# 向量数据库
def create_vectorstore(docs):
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
    embeddings = OpenAIEmbeddings()
    vectorstore = FAISS.from_texts(texts, embeddings, metadatas=metadatas)
    return vectorstore, docs_split

docs = load_docs()
vectorstore, sources_list = create_vectorstore(docs)
ollama_client = Ollama()

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    while True:
        data = await websocket.receive_text()
        data_json = json.loads(data)
        query = data_json.get("query", "")
        if not query: continue

        # 向量检索
        retriever = vectorstore.as_retriever()
        docs_for_query = retriever.get_relevant_documents(query)
        context_text = "\n".join([d.page_content for d in docs_for_query])

        # Ollama 问答
        prompt = f"根据下面文档内容回答问题，并在回答中提供可引用段落ID：\n\n{context_text}\n\n问题：{query}"
        response = ollama_client.completion(model="llama2", prompt=prompt, stream=False)

        # 发送回答
        await websocket.send_json({"token": response["completion"]})

        # 返回相关文档
        await websocket.send_json({"sources": sources_list})
