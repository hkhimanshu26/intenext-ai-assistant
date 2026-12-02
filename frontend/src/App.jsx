import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp, Bot, BriefcaseBusiness, Building2, Check, ChevronRight,
  CircleHelp, ExternalLink, FileText, Globe2, Headphones, MessageCircle, Paperclip,
  RotateCcw, Send, ShieldCheck, Sparkles, Trash2, UserRound, X
} from 'lucide-react'
import './App.css'

const companyLogo = 'data:image/webp;base64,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'

const starterQuestions = [
  { icon: Building2, label: 'Explore our services', prompt: 'What services does Intenext offer?', description: 'Web, software and digital solutions' },
  { icon: BriefcaseBusiness, label: 'Careers & internships', prompt: 'What career opportunities are available at Intenext?', description: 'Explore learning and career paths' },
  { icon: CircleHelp, label: 'About Intenext', prompt: 'Tell me about Intenext.', description: 'Company background and expertise' },
]

const quickPrompts = [
  'Web development services',
  'Training programmes',
  'How can I contact Intenext?',
]

// Service names are taken from backend/knowledge/intenext-data.json.
const serviceAreas = [
  'Website design and development',
  'Software development',
  'Digital marketing and SEO',
  'UI/UX and creative design',
  'Mobile application development',
  'Voice IVR',
  'Political and election campaigning',
  'Automation',
  'E-governance',
  'E-commerce',
]

const initialMessage = {
  role: 'assistant',
  content: "Hello! I'm the Intenext Assistant. I can help you explore our services, learn about the company, and find the right way to get in touch. What would you like to know?",
}

function renderInline(text, keyPrefix = 'text') {
  const pattern = /(https?:\/\/[^\s)]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/g
  return text.split(pattern).filter(Boolean).map((part, index) => {
    if (/^https?:\/\//i.test(part)) {
      const cleanUrl = part.replace(/[.,!?;]+$/, '')
      const trailing = part.slice(cleanUrl.length)
      return <span key={keyPrefix + index}><a href={cleanUrl} target="_blank" rel="noreferrer">{cleanUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}<ExternalLink size={12} /></a>{trailing}</span>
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
        return <p className="answer-paragraph" key={index}>
          {lines.map((line, lineIndex) => {
            const labelMatch = line.match(/^([^:]{2,45}):\s*(.*)$/)
            return <span className="answer-line" key={lineIndex}>
              {labelMatch ? <><strong>{labelMatch[1]}:</strong> {renderInline(labelMatch[2], `line-${index}-${lineIndex}-`)}</> : renderInline(line, `line-${index}-${lineIndex}-`)}
            </span>
          })}
        </p>
      })}
    </div>
  )
}

function App() {
  const [messages, setMessages] = useState([initialMessage])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false)
  const [showServiceExplorer, setShowServiceExplorer] = useState(false)
  const [showEnquiryForm, setShowEnquiryForm] = useState(false)
  const [enquiry, setEnquiry] = useState({ name: '', email: '', company: '', service: 'Website design and development', projectType: 'New project', budget: '', timeline: '', referenceUrl: '', details: '', consent: false })
  const [enquiryFiles, setEnquiryFiles] = useState([])
  const [enquirySubmitting, setEnquirySubmitting] = useState(false)
  const [enquiryFeedback, setEnquiryFeedback] = useState({ type: '', message: '' })
  const chatBodyRef = useRef(null)
  const inputRef = useRef(null)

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
        body: JSON.stringify({ message: question, history: nextMessages.slice(-12).map(({ role, content }) => ({ role, content })) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'The assistant could not respond. Please try again.')
      setMessages(current => [...current, { role: 'assistant', content: data.reply }])
    } catch (err) {
      setError(err.message || 'Unable to connect. Check that the backend is running.')
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  async function submitEnquiry(event) {
    event.preventDefault()
    if (!enquiry.consent || enquirySubmitting) return
    setEnquirySubmitting(true)
    setEnquiryFeedback({ type: '', message: '' })
    try {
      const formData = new FormData()
      Object.entries(enquiry).forEach(([key, value]) => formData.append(key, String(value)))
      enquiryFiles.forEach(file => formData.append('attachments', file))
      const apiBase = (import.meta.env.VITE_API_BASE_URL || 'https://intenext-ai-assistant.onrender.com').replace(/\\/$/, '')
      const response = await fetch(`${apiBase}/api/enquiries`, { method: 'POST', body: formData })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Your enquiry could not be submitted. Please try again.')
      setEnquiryFeedback({ type: 'success', message: data.message || 'Your enquiry has been sent to Intenext successfully.' })
      setEnquiry({ name: '', email: '', company: '', service: 'Website design and development', projectType: 'New project', budget: '', timeline: '', referenceUrl: '', details: '', consent: false })
      setEnquiryFiles([])
      const fileInput = document.getElementById('enquiry-attachments')
      if (fileInput) fileInput.value = ''
    } catch (err) {
      setEnquiryFeedback({ type: 'error', message: err.message || 'Unable to submit your enquiry. Please try again.' })
    } finally {
      setEnquirySubmitting(false)
    }
  }

  function addEnquiryFiles(event) {
    const selected = Array.from(event.target.files || [])
    const allowed = /\.(pdf|doc|docx|jpg|jpeg|png|zip)$/i
    const current = [...enquiryFiles]
    for (const file of selected) {
      if (!allowed.test(file.name)) {
        setEnquiryFeedback({ type: 'error', message: 'Only PDF, DOC, DOCX, JPG, PNG and ZIP files are allowed.' })
        continue
      }
      if (file.size > 10 * 1024 * 1024) {
        setEnquiryFeedback({ type: 'error', message: `${file.name} is larger than the 10 MB per-file limit.` })
        continue
      }
      if (current.length >= 5) {
        setEnquiryFeedback({ type: 'error', message: 'You can attach up to 5 files.' })
        break
      }
      if (current.some(item => item.name === file.name && item.size === file.size)) continue
      if (current.reduce((sum, item) => sum + item.size, file.size) > 25 * 1024 * 1024) {
        setEnquiryFeedback({ type: 'error', message: 'The total attachment size cannot exceed 25 MB.' })
        break
      }
      current.push(file)
    }
    setEnquiryFiles(current)
    event.target.value = ''
  }

  function formatFileSize(bytes) {
    return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  function resetChat() {
    setMessages([initialMessage])
    setError('')
    setInput('')
    inputRef.current?.focus()
  }

  const hasConversation = messages.length > 1

  return (
    <main className="app-shell">
      <div className="background-orb orb-one" />
      <div className="background-orb orb-two" />

      <header className="site-header">
        <a className="brand-lockup" href="https://intenext.in/" target="_blank" rel="noreferrer" aria-label="Intenext website">
          <img className="company-logo" src={companyLogo} alt="Intenext Solutions" />
        </a>
        <div className="header-actions">
          <span className="availability"><i /> Assistant online</span>
          <a className="header-link" href="https://intenext.in/" target="_blank" rel="noreferrer">Visit website <ExternalLink size={13} /></a>
          <button className="mobile-info-toggle" onClick={() => setMobileInfoOpen(value => !value)} aria-label="Toggle assistant information">{mobileInfoOpen ? <X size={18} /> : <CircleHelp size={18} />}</button>
        </div>
      </header>

      <div className="workspace">
        <aside className={`welcome-panel ${mobileInfoOpen ? 'welcome-panel-open' : ''}`}>
          <div className="welcome-content">
            <div className="eyebrow"><span className="eyebrow-line" /> YOUR DIGITAL GUIDE</div>
            <h1>Good ideas<br />deserve a <em>conversation.</em></h1>
            <p className="welcome-copy">Get to know Intenext, explore our capabilities and find the right next step for your business or career.</p>

            <div className="feature-stack">
              <div className="feature-item">
                <span className="feature-icon"><MessageCircle size={18} /></span>
                <span><strong>Ask in your own words</strong><small>Natural questions, clear guidance.</small></span>
              </div>
              <div className="feature-item">
                <span className="feature-icon"><ShieldCheck size={18} /></span>
                <span><strong>Grounded company information</strong><small>Answers based on published details.</small></span>
              </div>
              <div className="feature-item">
                <span className="feature-icon"><Headphones size={18} /></span>
                <span><strong>Know what to do next</strong><small>Find useful links and contact details.</small></span>
              </div>
            </div>

            <div className="trust-note"><span className="trust-icon"><Sparkles size={15} /></span><span><strong>Here to make things easier.</strong><small>Explore at your own pace.</small></span></div>
          </div>
          <div className="welcome-footer">
            <span>INTENEXT DIGITAL ASSISTANT</span>
            <span className="footer-dot" />
            <span>ALWAYS READY TO HELP</span>
          </div>
        </aside>

        <section className="assistant-panel" aria-label="Chat with Intenext assistant">
          <div className="assistant-topbar">
            <div className="assistant-identity">
              <div className="assistant-mark"><Bot size={22} /></div>
              <div className="assistant-title-wrap"><span className="chatbot-kicker">LIVE AI CHAT</span><h2>Chat with Intenext</h2><p><span className="online-pulse" /> Ask us anything about Intenext</p></div>
            </div>
            <div className="chat-tools">
              <span className="secure-label"><ShieldCheck size={13} /> Company information</span>
              <button className="tool-button" onClick={resetChat} title="Start a new conversation" aria-label="Start a new conversation"><RotateCcw size={16} /></button>
            </div>
          </div>

          <div className="conversation" ref={chatBodyRef} aria-live="polite">
            <div className="conversation-divider"><span /> <small>YOUR CONVERSATION</small> <span /></div>

            {!hasConversation && (
              <div className="welcome-message">
                <div className="welcome-bot"><Bot size={17} /></div>
                <div className="welcome-message-body">
                  <span className="message-author">INTENEXT ASSISTANT</span>
                  <div className="welcome-bubble">{initialMessage.content}</div>
                  <div className="starter-heading"><Sparkles size={13} /> SUGGESTED STARTING POINTS</div>
                  <div className="starter-grid">
                    {starterQuestions.map(({ icon: Icon, label, prompt, description }) => (
                      <button className="starter-card" key={label} onClick={() => label === 'Explore our services' ? setShowServiceExplorer(value => !value) : sendMessage(prompt)} aria-expanded={label === 'Explore our services' ? showServiceExplorer : undefined}>
                        <span className="starter-icon"><Icon size={17} /></span>
                        <span className="starter-copy"><strong>{label}</strong><small>{description}</small></span>
                        <ChevronRight size={16} className="starter-arrow" />
                      </button>
                    ))}
                  </div>
                  {showServiceExplorer && (
                    <section className="service-explorer" aria-label="Explore Intenext services">
                      <div className="service-explorer-heading">
                        <span><strong>Explore our services</strong><small>Choose a service to learn more.</small></span>
                        <span className="service-count">{serviceAreas.length} AREAS</span>
                      </div>
                      <div className="service-explorer-grid">
                        {serviceAreas.map((service, serviceIndex) => (
                          <button className="service-option" key={service} onClick={() => sendMessage(`Tell me about ${service}.`)}>
                            <span className="service-option-icon"><Globe2 size={15} /></span>
                            <span>{service}</span>
                            <ChevronRight size={14} className="service-option-arrow" />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </div>
            )}

            {messages.slice(hasConversation ? 0 : 1).map((message, index) => (
              <div className={`chat-message ${message.role}`} key={`${index}-${message.role}`}>
                {message.role === 'assistant'
                  ? <div className="message-avatar"><Bot size={16} /></div>
                  : <div className="message-avatar user-avatar"><UserRound size={15} /></div>}
                <div className="message-main">
                  <div className="message-meta"><span>{message.role === 'assistant' ? 'INTENEXT ASSISTANT' : 'YOU'}</span>{message.role === 'assistant' && <span className="message-verified"><Check size={11} /> VERIFIED SOURCE BASE</span>}</div>
                  <div className={`message-bubble ${message.role === 'assistant' ? 'assistant-response' : 'user-response'}`}>
                    {message.role === 'assistant' ? <FormattedAnswer content={message.content} /> : message.content}
                  </div>
                </div>
              </div>
            ))}

            {loading && <div className="chat-message assistant"><div className="message-avatar"><Bot size={16} /></div><div className="message-main"><div className="message-meta"><span>INTENEXT ASSISTANT</span><span className="message-verified">THINKING</span></div><div className="message-bubble assistant-response typing-indicator"><i /><i /><i /></div></div></div>}
            {error && <div className="error-card"><CircleHelp size={16} /><span>{error}</span><button onClick={() => sendMessage(messages[messages.length - 1]?.content || '')}>Try again</button></div>}
          </div>

          {hasConversation && (
            <div className="quick-prompts">
              <span>TRY ASKING</span>
              {quickPrompts.map(prompt => <button key={prompt} onClick={() => sendMessage(prompt)} disabled={loading}>{prompt}<ChevronRight size={13} /></button>)}
              <button onClick={() => setShowEnquiryForm(value => !value)} aria-expanded={showEnquiryForm}><BriefcaseBusiness size={13}/> Project enquiry <ChevronRight size={13}/></button>
            </div>
          )}

          {showEnquiryForm && (
            <form className="enquiry-panel" onSubmit={submitEnquiry}>
              <div className="enquiry-heading"><div><strong>Tell us about your project</strong><small>Share your requirements and attach useful project files.</small></div><button type="button" className="enquiry-close" onClick={() => setShowEnquiryForm(false)} aria-label="Close enquiry form"><X size={17}/></button></div>
              <div className="enquiry-fields">
                <label>Your name<input required maxLength={80} value={enquiry.name} onChange={e => setEnquiry({...enquiry,name:e.target.value})} placeholder="Your full name"/></label>
                <label>Email address<input required type="email" maxLength={160} value={enquiry.email} onChange={e => setEnquiry({...enquiry,email:e.target.value})} placeholder="you@example.com"/></label>
                <label>Company <span>(optional)</span><input maxLength={120} value={enquiry.company} onChange={e => setEnquiry({...enquiry,company:e.target.value})} placeholder="Company or organisation"/></label>
                <label>Service<select value={enquiry.service} onChange={e => setEnquiry({...enquiry,service:e.target.value})}>{serviceAreas.map(item=><option key={item}>{item}</option>)}</select></label>
                <label>Project type<select value={enquiry.projectType} onChange={e => setEnquiry({...enquiry,projectType:e.target.value})}><option>New project</option><option>Redesign or upgrade</option><option>Maintenance or support</option><option>Consultation</option><option>Other</option></select></label>
                <label>Estimated budget<select value={enquiry.budget} onChange={e => setEnquiry({...enquiry,budget:e.target.value})}><option value="">Not decided</option><option>Under ₹25,000</option><option>₹25,000 – ₹50,000</option><option>₹50,000 – ₹1,00,000</option><option>₹1,00,000 – ₹3,00,000</option><option>₹3,00,000+</option><option>Prefer to discuss</option></select></label>
                <label>Expected timeline<select value={enquiry.timeline} onChange={e => setEnquiry({...enquiry,timeline:e.target.value})}><option value="">Flexible / not decided</option><option>As soon as possible</option><option>Within 1 month</option><option>1–3 months</option><option>3–6 months</option><option>More than 6 months</option></select></label>
                <label>Reference URL <span>(optional)</span><input type="url" maxLength={500} value={enquiry.referenceUrl} onChange={e => setEnquiry({...enquiry,referenceUrl:e.target.value})} placeholder="https://example.com"/></label>
                <label className="enquiry-details">Project requirements<textarea required minLength={10} maxLength={1500} value={enquiry.details} onChange={e => setEnquiry({...enquiry,details:e.target.value})} placeholder="Briefly describe what you would like to build..."/></label>
              </div>
              <div className="attachment-field">
                <div className="attachment-field-heading"><span><strong>Project attachments</strong><small>PDF, DOC, DOCX, JPG, PNG or ZIP · Up to 5 files · 10 MB each</small></span><span className="attachment-total">{enquiryFiles.length}/5</span></div>
                <label className="attachment-picker" htmlFor="enquiry-attachments"><Paperclip size={16}/><span>Choose files</span><small>Attach briefs, designs or reference documents</small></label>
                <input id="enquiry-attachments" className="attachment-input" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.zip" multiple onChange={addEnquiryFiles}/>
                {enquiryFiles.length > 0 && <div className="attachment-list">{enquiryFiles.map((file,index)=><div className="attachment-item" key={file.name+file.size}><span className="attachment-file-icon"><FileText size={15}/></span><span className="attachment-file-info"><strong>{file.name}</strong><small>{formatFileSize(file.size)}</small></span><button type="button" onClick={()=>setEnquiryFiles(items=>items.filter((_,i)=>i!==index))} aria-label={`Remove ${file.name}`}><Trash2 size={14}/></button></div>)}</div>}
                <small className="attachment-security"><ShieldCheck size={12}/> Files are stored privately. Intenext receives secure, time-limited download links by email.</small>
              </div>
              <label className="enquiry-consent"><input type="checkbox" required checked={enquiry.consent} onChange={e => setEnquiry({...enquiry,consent:e.target.checked})}/> I agree to share these details and attached files with Intenext so the team can respond to my enquiry.</label>
              {enquiryFeedback.message && <div className={`enquiry-feedback ${enquiryFeedback.type}`} role="status">{enquiryFeedback.message}</div>}
              <div className="enquiry-actions"><span>Your enquiry and attachments will be sent securely to Intenext.</span><button type="submit" disabled={enquirySubmitting || !enquiry.consent}>{enquirySubmitting ? <><span className="enquiry-spinner"/> Sending…</> : <><Send size={14}/> Submit enquiry</>}</button></div>
            </form>
          )}
          <div className="composer-area">
            <form className="message-composer" onSubmit={event => { event.preventDefault(); sendMessage() }}>
              <input ref={inputRef} value={input} onChange={event => setInput(event.target.value)} placeholder="Ask anything about Intenext..." aria-label="Write your message" />
              <span className="composer-hint">Press Enter to send</span>
              <button type="submit" disabled={!input.trim() || loading} aria-label="Send message"><ArrowUp size={19} /></button>
            </form>
            <div className="composer-footnote"><span><ShieldCheck size={12} /> Responses use Intenext’s published information.</span><span>AI responses can make mistakes. Verify important details.</span></div>
          </div>
        </section>
      </div>

      <footer className="app-footer"><span>© {new Date().getFullYear()} Intenext Assistant</span><span>Thoughtful technology. Better conversations.</span><a href="https://intenext.in/Contact" target="_blank" rel="noreferrer">Contact Intenext <ExternalLink size={11} /></a></footer>
    </main>
  )
}

export default App
