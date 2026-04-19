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

  const bottomRef = useRef(null);

  // auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // save history
  useEffect(() => {
    localStorage.setItem('chatHistory', JSON.stringify(history));
  }, [history]);

  async function sendMessage() {
    const userText = input.trim();
    if (!userText || loading) return;

    // add user + AI thinking bubble
    setMessages(prev => [
      ...prev,
      { role: 'user', text: userText },
      { role: 'ai', text: '', thinking: true }
    ]);

    setInput('');
    setLoading(true);

    let fullReply = '';
    let hasStartedStreaming = false;

    try {
      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText, history })
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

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
              if (!hasStartedStreaming) {
                hasStartedStreaming = true;

                // stop thinking animation
                setMessages(prev => {
                  const updated = [...prev];
                  updated[updated.length - 1].thinking = false;
                  return updated;
                });
              }

              fullReply += parsed.text;

              // update AI message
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

          } catch {}
        }
      }

      // save memory (history)
      setHistory(prev => [
        ...prev,
        { role: 'user', parts: [{ text: userText }] },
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
    <div className="app">
      <h1>AI Chat Assistant</h1>

      {messages.length > 0 && (
        <button className="clear-btn" onClick={clearChat}>
          Clear Chat
        </button>
      )}

      <div className="chat-box">
        {messages.length === 0 && (
          <p style={{ textAlign: 'center', marginTop: '40px', color: '#999' }}>
            Ask me anything to get started...
          </p>
        )}

        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.role}`}>
            {msg.role === 'ai' && msg.thinking ? (
              <div className="thinking">
                <span></span><span></span><span></span>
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

      <div className="input-row">
        <textarea
          rows={2}
          placeholder="Type your message..."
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