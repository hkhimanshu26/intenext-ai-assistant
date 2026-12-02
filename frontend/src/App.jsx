import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Bot, BriefcaseBusiness, Building2, ChevronRight, CircleHelp, Globe2, MessageCircle, RotateCcw, Sparkles, UserRound, ExternalLink } from 'lucide-react'
import './App.css'

const starterQuestions = [
  { icon: Building2, label: 'What does Intenext do?', prompt: 'Tell me about Intenext and its services.' },
  { icon: BriefcaseBusiness, label: 'Explore careers', prompt: 'What career opportunities are available at Intenext?' },
  { icon: CircleHelp, label: 'How can you help me?', prompt: 'How can Intenext help my business?' },
]

const initialMessage = {
  role: 'assistant',
  content: "Hello! I'm the Intenext AI Assistant. I can help you explore our services, learn about the company, and find the right way to get in touch. What would you like to know?",
}

function renderInline(text, keyPrefix = 'text') {
  const pattern = /(https?:\/\/[^\s)]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/g
  return text.split(pattern).filter(Boolean).map((part, index) => {
    if (/^https?:\/\//i.test(part)) {
      const cleanUrl = part.replace(/[.,!?;]+$/, '')
      const trailing = part.slice(cleanUrl.length)
      return <span key={keyPrefix + index}><a href={cleanUrl} target="_blank" rel="noreferrer">{cleanUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}<ExternalLink size={11} /></a>{trailing}</span>
    }
    if (/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(part)) {
      return <a key={keyPrefix + index} href={`mailto:${part}`}>{part}</a>
    }
    return part
  })
}

function FormattedAnswer({ content }) {
  const blocks = String(content || '').split(/\n\s*\n/).map(block => block.trim()).filter(Boolean)
  return (
    <div className="formatted-answer">
      {blocks.map((block, index) => {
        const lines = block.split('\n').map(line => line.trim()).filter(Boolean)
        const isList = lines.length > 0 && lines.every(line => /^[•*-]\s+/.test(line))
        if (isList) {
          return <ul className="answer-list" key={index}>{lines.map((line, itemIndex) => <li key={itemIndex}>{renderInline(line.replace(/^[•*-]\s+/, ''), `list-${index}-${itemIndex}-`)}</li>)}</ul>
        }
        return (
          <p className="answer-paragraph" key={index}>
            {lines.map((line, lineIndex) => {
              const labelMatch = line.match(/^([^:]{2,45}):\s*(.*)$/)
              return <span className="answer-line" key={lineIndex}>
                {labelMatch ? <><strong>{labelMatch[1]}:</strong> {renderInline(labelMatch[2], `line-${index}-${lineIndex}-`)}</> : renderInline(line, `line-${index}-${lineIndex}-`)}
              </span>
            })}
          </p>
        )
      })}
    </div>
  )
}

function App() {
  const [messages, setMessages] = useState([initialMessage])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const chatBodyRef = useRef(null)

  useEffect(() => {
    if (chatBodyRef.current) chatBodyRef.current.scrollTo({ top: chatBodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading, error])

  async function sendMessage(text = input) {
    const question = text.trim()
    if (!question || loading) return
    const nextMessages = [...messages, { role: 'user', content: question }]
    setMessages(nextMessages)
    setInput('')
    setError('')
    setLoading(true)

    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL || 'https://intenext-ai-assistant.onrender.com').replace(/\/$/, '')
      const response = await fetch(`${apiBase}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          history: nextMessages.slice(-12).map(({ role, content }) => ({ role, content })),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'The assistant could not respond. Please try again.')
      setMessages(current => [...current, { role: 'assistant', content: data.reply }])
    } catch (err) {
      setError(err.message || 'Unable to connect. Check that the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  function resetChat() {
    setMessages([initialMessage])
    setError('')
    setInput('')
  }

  return (
    <main className="page-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="topbar">
        <a className="brand" href="#" aria-label="Intenext Assistant home">
          <span className="brand-mark">i</span>
          <span>intenext<span className="brand-dot">.</span></span>
        </a>
        <div className="topbar-right"><span className="status-dot" /> AI ASSISTANT <span className="topbar-divider" /> <Globe2 size={15} /> English</div>
      </header>

      <section className="main-layout">
        <aside className="intro-panel">
          <div className="eyebrow"><Sparkles size={14} /> YOUR DIGITAL GUIDE</div>
          <h1>Ideas start<br />with a <span>conversation.</span></h1>
          <p className="intro-copy">Discover how Intenext can help you move your ideas forward. Ask about our services, expertise, careers, or anything else you’d like to know.</p>
          <div className="intro-points">
            <div><span className="point-icon"><MessageCircle size={17} /></span><span><strong>Ask naturally</strong><small>Just type what you want to know.</small></span></div>
            <div><span className="point-icon"><Bot size={17} /></span><span><strong>Get helpful guidance</strong><small>Explore information in one place.</small></span></div>
            <div><span className="point-icon"><UserRound size={17} /></span><span><strong>Find the next step</strong><small>Know how to connect with our team.</small></span></div>
          </div>
          <div className="side-note"><span className="note-line" /> Built to make your first conversation easier.</div>
        </aside>

        <section className="chat-card" aria-label="Chat with Intenext assistant">
          <div className="chat-header">
            <div className="assistant-avatar"><Bot size={22} /></div>
            <div className="chat-heading"><strong>Intenext Assistant</strong><span><i /> Here to help you</span></div>
            <button className="icon-button" onClick={resetChat} title="Start a new conversation" aria-label="Start a new conversation"><RotateCcw size={17} /></button>
          </div>

          <div className="chat-body" ref={chatBodyRef} aria-live="polite">
            <div className="date-label"><span /> YOUR CONVERSATION <span /></div>
            {messages.map((message, index) => (
              <div className={`message-row ${message.role}`} key={`${index}-${message.role}`}>
                {message.role === 'assistant' && <div className="message-avatar"><Bot size={15} /></div>}
                <div className="message-content">
                  <div className="message-name">{message.role === 'assistant' ? 'INTENEXT ASSISTANT' : 'YOU'}</div>
                  <div className={`bubble ${message.role === 'assistant' ? 'assistant-bubble' : ''}`}>
                    {message.role === 'assistant' ? <FormattedAnswer content={message.content} /> : message.content}
                  </div>
                </div>
                {message.role === 'user' && <div className="user-avatar"><UserRound size={15} /></div>}
              </div>
            ))}
            {loading && <div className="message-row assistant"><div className="message-avatar"><Bot size={15} /></div><div className="message-content"><div className="message-name">INTENEXT ASSISTANT</div><div className="bubble typing"><span /><span /><span /></div></div></div>}
            {error && <div className="error-message">{error}</div>}
          </div>

          {messages.length === 1 && <div className="suggestions"><span className="suggestion-label">YOU CAN START WITH</span>{starterQuestions.map(({ icon: Icon, label, prompt }) => <button key={label} className="suggestion" onClick={() => sendMessage(prompt)}><Icon size={16} /><span>{label}</span><ChevronRight size={15} /></button>)}</div>}

          <form className="composer" onSubmit={e => { e.preventDefault(); sendMessage() }}>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Write your message..." aria-label="Write your message" />
            <button type="submit" disabled={!input.trim() || loading} aria-label="Send message"><ArrowUp size={19} /></button>
          </form>
          <div className="disclaimer">Responses are based on Intenext’s published information. Please verify important details.</div>
        </section>
      </section>
      <footer className="footer"><span>© {new Date().getFullYear()} Intenext Assistant</span><span>Thoughtful technology. Better conversations.</span></footer>
    </main>
  )
}

export default App
