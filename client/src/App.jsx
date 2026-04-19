import { useState, useRef, useEffect } from 'react';
import './App.css';

const BACKEND_URL = 'https://genai-htu0.onrender.com/api/chat';

export default function App() {

const [messages, setMessages] = useState([]);

  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('chatHistory');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState(
    'You are a helpful AI assistant.'
  );
  const [showSettings, setShowSettings] = useState(false);

  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('chatHistory', JSON.stringify(history));
    }
  }, [messages, history]);

  async function sendMessage() {
    const userText = input.trim();
    if (!userText || loading) return;

    // ✅ ONE AI MESSAGE with thinking state
    setMessages(prev => [
      ...prev,
      { role: 'user', text: userText },
      { role: 'ai', text: '', thinking: true }
    ]);

    setInput('');
    setLoading(true);

    let hasStartedStreaming = false;

    const newHistory = [
      ...history,
      { role: 'user', parts: [{ text: userText }] }
    ];

    try {
      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          history,
          systemPrompt
        })
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullReply = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;

          const data = line.replace('data: ', '').trim();
          if (data === '[DONE]') break;

          try {
            const parsed = JSON.parse(data);

            if (parsed.text) {

              // ✅ FIRST CHUNK → stop thinking
              if (!hasStartedStreaming) {
                hasStartedStreaming = true;

                setMessages(prev => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    thinking: false
                  };
                  return updated;
                });
              }

              fullReply += parsed.text;

              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  role: 'ai',
                  text: fullReply,
                  thinking: false
                };
                return updated;
              });
            }

          } catch { }
        }
      }

      setHistory([
        ...newHistory,
        { role: 'model', parts: [{ text: fullReply }] }
      ]);

    } catch (err) {
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: 'error',
          text: 'Error: ' + err.message
        };
        return updated;
      });
    }

    setLoading(false);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function clearChat() {
    setMessages([]);
    setHistory([]);
    localStorage.removeItem('chatHistory');
  }

  return (
    <div className='app'>
      <h1>AI Chat Assistant</h1>

      {messages.length > 0 && (
        <button className='clear-btn' onClick={clearChat}>
          Clear Chat
        </button>
      )}

      <button
        onClick={() => setShowSettings(!showSettings)}
        style={{
          marginBottom: '8px',
          padding: '6px 14px',
          background: 'none',
          border: '1px solid #ddd',
          borderRadius: '6px',
          cursor: 'pointer',
          fontSize: '13px'
        }}
      >
        {showSettings ? 'Hide Settings' : 'AI Settings'}
      </button>

      {showSettings && (
        <div style={{
          marginBottom: '12px',
          padding: '12px',
          background: '#f8fafc',
          border: '1px solid #ddd',
          borderRadius: '8px'
        }}>
          <label style={{
            fontSize: '13px',
            fontWeight: '600',
            display: 'block',
            marginBottom: '6px'
          }}>
            System Prompt:
          </label>

          <textarea
            rows={3}
            value={systemPrompt}
            onChange={e => setSystemPrompt(e.target.value)}
            style={{
              width: '100%',
              padding: '8px',
              border: '1px solid #ddd',
              borderRadius: '6px',
              fontSize: '13px'
            }}
          />

          <p style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>
            This controls how the AI behaves.
          </p>
        </div>
      )}

      <div className='chat-box'>

        {messages.length === 0 && (
          <p style={{ color: '#999', textAlign: 'center', marginTop: '40px' }}>
            Ask me anything to get started...
          </p>
        )}

        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.role}`}>

            {/* ✅ SAME DIV handles both states */}
            {msg.role === 'ai' && msg.thinking ? (
              <div className="thinking">
                typing<span></span><span></span><span></span>
              </div>
            ) : (
              <div
                dangerouslySetInnerHTML={{
                  __html: msg.text.replace(
                    /(https?:\/\/[^\s]+)/g,
                    '<a href="$1" target="_blank">$1</a>'
                  )
                }}
              />
            )}

          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      <div className='input-row'>
        <textarea
          rows={2}
          placeholder='Type your message...'
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
        />
        <button onClick={sendMessage} disabled={loading || !input.trim()}>
          {loading ? '...' : 'Send'}
        </button>
      </div>
    </div>
  );
}