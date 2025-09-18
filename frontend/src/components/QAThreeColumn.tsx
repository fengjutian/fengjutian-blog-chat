import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface Message { type: "user" | "bot"; content: string; sources?: SourceSnippet[]; }
interface SourceSnippet { id: string; filename: string; content: string; snippet: string; highlights?: string[]; }

const QAThreeColumn: React.FC = () => {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sources, setSources] = useState<SourceSnippet[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ docId: string; paragraphId: string; snippet: string }[]>([]);
  const ws = useRef<WebSocket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ws.current = new WebSocket("ws://localhost:8000/ws");
    ws.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if ("token" in data) {
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last && last.type === "bot") {
            return [...prev.slice(0, -1), { ...last, content: last.content + data.token }];
          } else return prev;
        });
      }
      if ("sources" in data) setSources(data.sources);
    };
    return () => ws.current?.close();
  }, []);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const handleSubmit = () => {
    if (!query || !ws.current) return;
    setMessages(prev => [...prev, { type: "user", content: query }, { type: "bot", content: "" }]);
    ws.current.send(JSON.stringify({ query }));
    setQuery("");
  };

  const handleSearch = () => {
    const results: typeof searchResults = [];
    sources.forEach((doc) => {
      const paragraphs = doc.content.split("\n").filter(p => p.trim());
      paragraphs.forEach((p, idx) => {
        if (p.toLowerCase().includes(searchQuery.toLowerCase())) {
          results.push({ docId: doc.id, paragraphId: `${doc.id}_${idx}`, snippet: p });
        }
      });
    });
    setSearchResults(results);
  };

  const openSource = (docId: string, highlightId?: string) => {
    setActiveDocId(docId);
    if (highlightId) {
      setTimeout(() => {
        const el = document.getElementById(highlightId);
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
        el?.classList.add("bg-yellow-300");
        setTimeout(() => el?.classList.remove("bg-yellow-300"), 2000);
      }, 100);
    }
  };

  const Snippet: React.FC<{ snippet: string; fullId: string }> = ({ snippet, fullId }) => {
    const [expanded, setExpanded] = useState(false);
    return (
      <div className="mt-1">
        <button className="text-blue-600 underline" onClick={() => setExpanded(!expanded)}>
          {expanded ? "收起引用段落" : "展开引用段落"}
        </button>
        {expanded && (
          <div className="mt-1 p-2 border-l-2 border-gray-400 bg-gray-100 rounded">
            <ReactMarkdown children={snippet} remarkPlugins={[remarkGfm]} />
            <button className="text-blue-600 underline mt-1" onClick={() => openSource(fullId.split("_")[0], fullId)}>
              查看原文档
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-screen lg:flex-row flex-col">
      {/* 左侧聊天栏 */}
      <div className="lg:w-1/3 w-full border-r p-4 flex flex-col bg-gray-50">
        <h2 className="text-xl font-bold mb-2">聊天问答</h2>
        <div className="flex-1 overflow-y-auto p-2 bg-white rounded shadow">
          {messages.map((msg, idx) => (
            <div key={idx} className={`mb-2 p-2 rounded ${msg.type==="user"?"bg-blue-100 text-blue-800 text-right":"bg-gray-100 text-gray-900"}`}>
              {msg.type==="user" ? msg.content : <>
                <ReactMarkdown
                  children={msg.content}
                  remarkPlugins={[remarkGfm]}
                  components={{
                    code({ node, inline, className, children, ...props }) {
                      const match = /language-(\w+)/.exec(className || "");
                      return !inline && match ? (
                        <SyntaxHighlighter style={oneDark} language={match[1]} PreTag="div" {...props}>
                          {String(children).replace(/\n$/, "")}
                        </SyntaxHighlighter>
                      ) : (
                        <code className={className} {...props}>{children}</code>
                      );
                    }
                  }}
                />
                {msg.sources?.map(s => <Snippet key={s.id} snippet={s.snippet} fullId={s.id} />)}
              </>}
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>
        <textarea className="border p-2 mt-2 rounded resize-none" rows={3} value={query} onChange={e => setQuery(e.target.value)} placeholder="输入你的问题"/>
        <button className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded mt-2 w-full" onClick={handleSubmit}>提交</button>
      </div>

      {/* 右侧文档栏 */}
      <div className="lg:w-2/3 w-full flex flex-col p-4 bg-gray-100">
        {/* 搜索框 */}
        <div className="mb-2 flex gap-2">
          <input type="text" className="border p-2 flex-1 rounded" placeholder="搜索文档内容" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
          <button className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded" onClick={handleSearch}>搜索</button>
        </div>

        {/* 搜索结果 */}
        {searchResults.length>0 && <div className="mb-2 p-2 border rounded bg-white max-h-32 overflow-y-auto shadow-inner">
          <strong>搜索结果:</strong>
          <ul>
            {searchResults.map((r,idx)=>(
              <li key={idx}>
                <button className="text-blue-600 underline" onClick={()=>openSource(r.docId,r.paragraphId)}>
                  {r.snippet.length>80?r.snippet.slice(0,80)+"...":r.snippet}
                </button>
              </li>
            ))}
          </ul>
        </div>}

        {/* 文档显示 */}
        <div className="flex-1 overflow-y-auto p-2 bg-white rounded shadow-inner">
          {sources.map(s => s.id===activeDocId && <div key={s.id}>
            <h2 className="text-lg font-bold mb-2">{s.filename}</h2>
            <ReactMarkdown children={s.content} remarkPlugins={[remarkGfm]} components={{
              p({node,children,...props}){
                const paragraphId = `${s.id}_${Math.random().toString(36).substr(2,6)}`;
                const isHighlighted = s.highlights?.includes(paragraphId);
                return <p id={paragraphId} {...props} className={isHighlighted?"bg-yellow-200 p-1 rounded my-1":"my-1"}>{children}</p>;
              },
              code({node,inline,className,children,...props}){
                const match=/language-(\w+)/.exec(className||"");
                return !inline && match?<SyntaxHighlighter style={oneDark} language={match[1]} PreTag="div" {...props}>{String(children).replace(/\n$/,"")}</SyntaxHighlighter>:<code className={className} {...props}>{children}</code>;
              }
            }}/>
          </div>)}
        </div>
      </div>
    </div>
  );
};

export default QAThreeColumn;
