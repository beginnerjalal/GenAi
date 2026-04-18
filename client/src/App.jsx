// ─────────────────────────────────────────────────────────
// FILE: client/src/App.jsx
// PURPOSE: The main React component — the entire chat UI.
//          It calls our Node.js backend, which calls Gemini.
// ─────────────────────────────────────────────────────────
 
import { useState, useRef, useEffect } from 'react';
import './App.css';
 
// The URL of our Node.js backend server
// This is where React sends messages to
const BACKEND_URL = 'http://localhost:5000/api/chat';
 
export default function App() {
 
  // 'messages' stores the chat bubbles shown on screen
  // Each message has: { role: 'user' or 'ai', text: '...' }
  const [messages, setMessages] = useState([]);
 
  // 'history' stores the conversation in Gemini's required format
  // We send this to the backend so the AI remembers the conversation
  const [history, setHistory] = useState([]);
 
  // 'input' is what the user is currently typing
  const [input, setInput] = useState('');
 
  // 'loading' is true while waiting for the AI response
  const [loading, setLoading] = useState(false);
 
  // This ref lets us scroll to the latest message automatically
  const bottomRef = useRef(null);
 
  // Auto-scroll to the bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
 
 
  // ── sendMessage ─────────────────────────────────────────
  // This function runs when the user clicks Send or presses Enter
  async function sendMessage() {
    const userText = input.trim();
 
    // Don't send if the input is empty or we are still waiting
    if (!userText || loading) return;
 
    // 1. Show the user's message in the chat immediately
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
 
    // 2. Clear the text input
    setInput('');
 
    // 3. Show 'Thinking...' placeholder
    setLoading(true);
 
    // 4. Build the new history entry for this message
    const newHistory = [
      ...history,
      { role: 'user', parts: [{ text: userText }] }
    ];
 
    try {
      // 5. Send the message AND the full history to our backend
      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          history: history  // send full conversation so AI remembers
        })
      });
 
      // 6. Parse the JSON response from our backend
      const data = await response.json();
 
      // 7. If the backend returned an error, show it
      if (data.error) {
        setMessages(prev => [...prev, { role: 'error', text: `Error: ${data.error}` }]);
        setLoading(false);
        return;
      }
 
      // 8. Show the AI response in the chat
      setMessages(prev => [...prev, { role: 'ai', text: data.reply }]);
 
      // 9. Update the history with both the user message and AI response
      //    We need this so next message has full context
      setHistory([
        ...newHistory,
        { role: 'model', parts: [{ text: data.reply }] }
      ]);
 
    } catch (err) {
      // Handle network errors (e.g., backend is not running)
      setMessages(prev => [
        ...prev,
        { role: 'error', text: 'Could not reach the server. Is the backend running?' }
      ]);
    }
 
    setLoading(false);
  }
 
 
  // ── handleKeyDown ────────────────────────────────────────
  // Send on Enter key. Shift+Enter = new line (don't send).
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }
 
 
  // ── clearChat ────────────────────────────────────────────
  // Reset everything to start a fresh conversation
  function clearChat() {
    setMessages([]);
    setHistory([]);
  }
 
 
  // ── RENDER ───────────────────────────────────────────────
  return (
    <div className='app'>
      <h1>AI Chat Assistant</h1>
 
      {/* Clear button — only shows if there are messages */}
      {messages.length > 0 && (
        <button className='clear-btn' onClick={clearChat}>
          Clear Chat
        </button>
      )}
 
      {/* Chat message area */}
      <div className='chat-box'>
 
        {/* Show placeholder text if no messages yet */}
        {messages.length === 0 && (
          <p style={{ color: '#999', textAlign: 'center', marginTop: '40px' }}>
            Ask me anything to get started...
          </p>
        )}
 
        {/* Render each message as a bubble */}
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`message ${msg.role}`}
          >
            {msg.text}
          </div>
        ))}
 
        {/* Show 'Thinking...' while waiting for AI */}
        {loading && (
          <div className='message loading'>Thinking...</div>
        )}
 
        {/* Invisible div at the bottom — used for auto-scroll */}
        <div ref={bottomRef} />
      </div>
 
      {/* Input area at the bottom */}
      <div className='input-row'>
        <textarea
          rows={2}
          placeholder='Type your message... (Enter to send, Shift+Enter for new line)'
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