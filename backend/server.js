import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const knowledgePath = path.join(__dirname, 'knowledge', 'intenext-data.json')

const configuredOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean)
  .map(value => {
    try { return new URL(value).origin } catch { return value.replace(/\\/$/, '') }
  })

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true)
    let isAllowedVercelDeployment = false
    try {
      const parsed = new URL(origin)
      isAllowedVercelDeployment = parsed.protocol === 'https:' && parsed.hostname.endsWith('.vercel.app')
    } catch {
      isAllowedVercelDeployment = false
    }
    const isAllowedLocalhost = origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173'
    callback(null, configuredOrigins.includes(origin) || isAllowedVercelDeployment || isAllowedLocalhost)
  },
}))
app.use(express.json({ limit: '1mb' }))

const normalise = value => String(value || '').toLowerCase().replace(/[^a-z0-9+ ]/g, ' ').replace(/\\s+/g, ' ').trim()

function answerFromKnowledge(message, history, knowledge) {
  const q = normalise(message)
  const previousUserMessage = [...history].reverse().find(item => item?.role === 'user' && typeof item.content === 'string')
  const previous = normalise(previousUserMessage?.content)
  const has = (...terms) => terms.some(term => q.includes(normalise(term)))
  const link = (label, url) => `${label}: ${url}`

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\\b/.test(q)) {
    return "Hello! I'm the Intenext Assistant. I can help with company information, services, training, careers and contact details. What would you like to explore?"
  }

  if (has('career', 'job', 'jobs', 'vacancy', 'vacancies', 'hiring', 'internship', 'intern')) {
    const roles = knowledge.careers_and_internships.internship_areas_listed.map(item => item.role).join(', ')
    return `Intenext's official website describes career and internship pathways, including ${roles}. The internship page describes practical learning, real-world projects, mentorship and collaboration, with opportunities based at the Patna office. Current openings can change, so I can't confirm that a particular role is open right now.\\n\\n${link('Careers', knowledge.careers_and_internships.careers_page)}\\n${link('Internships', knowledge.careers_and_internships.internship_page)}`
  }

  if (has('training', 'course', 'courses', 'learn', 'class', 'classes', 'certification')) {
    const programmes = knowledge.training.programmes.map(item => `${item.name}: ${item.topics.slice(0, 6).join(', ')}`).join('\\n')
    return `Intenext describes practical training programmes for students, graduates, professionals and organisations. Published programmes include:\\n\\n${programmes}\\n\\nThe website also mentions expert trainers, practical projects, certification, classroom and online options, and placement assistance. Fees, duration and upcoming batch dates are not confirmed in the available information.\\n\\n${link('Training page', knowledge.official_source_pages.training)}`
  }

  if (has('contact', 'phone', 'email', 'address', 'location', 'office', 'reach', 'call')) {
    const c = knowledge.contact
    return `You can contact Intenext through these published details:\\n\\nPhone: ${c.phone}\\nEmail: ${c.email}\\nOffice: ${c.office_address}\\n\\n${link('Contact page', c.contact_page)}`
  }

  if (has('service', 'services', 'offer', 'offering', 'what do you do', 'solution', 'solutions')) {
    const services = knowledge.services.map(item => `• ${item.name} — ${item.description}`).join('\\n')
    return `Intenext Solutions describes services across web, software and digital technology, including:\\n\\n${services}\\n\\nTell me about your requirement and I can point you to the most relevant service.\\n\\n${link('Official website', knowledge.website)}`
  }

  if (has('who are you', 'about intenext', 'about the company', 'company', 'founded', 'founder', 'mission', 'vision')) {
    const c = knowledge.company_overview
    return `${c.description}\\n\\nLocation: ${c.location}\\nFounder: ${c.founder}\\nMission: ${c.mission}\\n\\n${link('About Intenext', knowledge.official_source_pages.about)}`
  }

  if (has('price', 'pricing', 'cost', 'fee', 'fees', 'how much', 'duration', 'schedule', 'batch')) {
    return "I don't have verified current pricing, fees, duration or schedule information. These details can change, so please confirm them directly with Intenext.\\n\\n" + link('Contact Intenext', knowledge.contact.contact_page)
  }

  if (has('portfolio', 'project', 'projects', 'client', 'clients', 'case study', 'case studies', 'work')) {
    return `${knowledge.portfolio_and_client_information.portfolio_page_status}\\n\\n${link('Clients', knowledge.official_source_pages.clients)}\\n${link('Portfolio', knowledge.official_source_pages.portfolio)}`
  }

  // Small follow-up resolver: reuse the previous topic when the visitor asks a short continuation.
  if (q.length < 45 && previous) {
    if (has('more', 'tell me more', 'details', 'what about them', 'and these')) {
      if (has('it', 'them', 'those', 'more', 'details')) {
        if (previous.includes('career') || previous.includes('intern')) return answerFromKnowledge('career opportunities', [], knowledge)
        if (previous.includes('training') || previous.includes('course')) return answerFromKnowledge('training courses', [], knowledge)
        if (previous.includes('service')) return answerFromKnowledge('services', [], knowledge)
      }
    }
  }

  return `I can currently answer questions using Intenext's published company information. Try asking about services, careers and internships, training programmes, company background or contact details. If your question needs information that isn't in the verified knowledge available to me, please contact Intenext directly.\\n\\n${link('Official website', knowledge.website)}`
}

app.get('/api/health', (_req, res) => {
  res.json({ service: 'Intenext Assistant API', status: 'ok', mode: 'knowledge' })
})

app.post('/api/chat', async (req, res) => {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : ''
    const history = Array.isArray(req.body.history) ? req.body.history : []
    if (!message) return res.status(400).json({ error: 'Please enter a message.' })
    if (message.length > 4000) return res.status(400).json({ error: 'Please keep your message under 4,000 characters.' })

    const knowledge = JSON.parse(await fs.readFile(knowledgePath, 'utf8'))
    const reply = answerFromKnowledge(message, history, knowledge)
    return res.json({ reply, mode: 'knowledge' })
  } catch (error) {
    console.error('Knowledge assistant error:', error)
    return res.status(500).json({ error: 'The assistant could not read its knowledge base. Please try again shortly.' })
  }
})

app.listen(PORT, () => {
  console.log(`Intenext Assistant API running on port ${PORT} (knowledge mode)`)
})
