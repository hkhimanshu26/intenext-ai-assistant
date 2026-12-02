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
    try { return new URL(value).origin } catch { return value }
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

const normalise = value => String(value || '')
  .toLowerCase()
  .replace(/[^a-z0-9+ ]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

const includesAny = (text, phrases) => phrases.some(phrase => text.includes(phrase))
const formatList = items => items.map(item => '• ' + item).join('\n')
const makeLink = (label, url) => label + ': ' + url

function answerFromKnowledge(message, history, knowledge) {
  const q = normalise(message)
  const safeHistory = Array.isArray(history) ? history : []
  // The frontend includes the current question as the final history item.
  // Exclude it before looking up the previous user topic, while remaining
  // compatible with clients that send history without the current question.
  const lastHistoryItem = safeHistory[safeHistory.length - 1]
  const historyWithoutCurrent = lastHistoryItem &&
    lastHistoryItem.role === 'user' &&
    typeof lastHistoryItem.content === 'string' &&
    normalise(lastHistoryItem.content) === q
      ? safeHistory.slice(0, -1)
      : safeHistory
  const previousUserMessages = historyWithoutCurrent
    .filter(item => item && item.role === 'user' && typeof item.content === 'string')
    .map(item => normalise(item.content))
  const previous = previousUserMessages[previousUserMessages.length - 1] || ''
  const services = knowledge.services || []
  const contact = knowledge.contact || {}
  const serviceTopics = [
    { keys: ['website', 'web design', 'web development', 'web developer', 'website development'], name: 'Website design and development' },
    { keys: ['software', 'custom software', 'enterprise software', 'application development'], name: 'Software development' },
    { keys: ['digital marketing', 'seo', 'social media', 'online marketing', 'ppc'], name: 'Digital marketing and SEO' },
    { keys: ['ui ux', 'ui', 'ux', 'graphic design', 'creative design', 'branding'], name: 'UI/UX and creative design' },
    { keys: ['mobile app', 'mobile application', 'android app', 'ios app', 'app development'], name: 'Mobile application development' },
    { keys: ['ivr', 'voice', 'voice call', 'interactive voice'], name: 'Voice IVR' },
    { keys: ['election', 'political campaign', 'campaigning', 'voter'], name: 'Political and election campaigning' },
    { keys: ['automation', 'automate', 'workflow'], name: 'Automation' },
    { keys: ['e governance', 'egovernance', 'government portal', 'e office', 'eoffice'], name: 'E-governance' },
    { keys: ['e commerce', 'ecommerce', 'online store', 'online shopping'], name: 'E-commerce' }
  ]

  const findService = text => {
    const match = serviceTopics.find(topic => includesAny(text, topic.keys))
    if (!match) return null
    return services.find(item => normalise(item.name) === normalise(match.name)) || null
  }

  const service = findService(q)
  const followUp = q.length < 70 && includesAny(q, [
    'more', 'tell me more', 'explain', 'details', 'what about', 'how about',
    'pricing', 'price', 'cost', 'fee', 'fees', 'how much', 'duration',
    'eligibility', 'apply', 'application', 'where', 'contact'
  ])

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return "Hello! I'm the Intenext Assistant. I can help you explore our services, company information, training programmes, careers and contact details. What would you like to know?"
  }

  if (includesAny(q, ['who are you', 'what is intenext', 'about intenext', 'about the company', 'company background', 'founder', 'mission', 'vision'])) {
    const company = knowledge.company_overview
    return [
      company.description,
      'Location: ' + company.location,
      'Founder: ' + company.founder,
      'Mission: ' + company.mission,
      makeLink('About Intenext', knowledge.official_source_pages.about)
    ].join('\n\n')
  }

  if (service) {
    return [
      service.name + ': ' + service.description,
      'Intenext can discuss the scope based on your organisation’s requirements. The public information does not establish a standard price or delivery timeline for every project.',
      makeLink('Explore Intenext', knowledge.website),
      makeLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['all services', 'list services', 'services', 'solutions', 'what do you offer', 'what services', 'what do you do', 'offerings'])) {
    return [
      'Intenext lists the following service areas:',
      formatList(services.map(item => item.name + ' — ' + item.description)),
      'If you share what you are trying to build or improve, I can point you to a relevant service.',
      makeLink('Official website', knowledge.website)
    ].join('\n\n')
  }

  if (includesAny(q, ['career', 'job', 'jobs', 'vacancy', 'vacancies', 'hiring', 'internship', 'intern', 'apply for job', 'opening', 'openings'])) {
    const career = knowledge.careers_and_internships
    const roles = career.internship_areas_listed || []
    return [
      'Intenext’s website describes these internship areas:',
      formatList(roles.map(item => item.role + ' — ' + item.details)),
      career.internship_page_published_details,
      career.important_note,
      makeLink('Careers', career.careers_page),
      makeLink('Internships', career.internship_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['training', 'course', 'courses', 'learn', 'class', 'classes', 'certification', 'training programme', 'training program'])) {
    const training = knowledge.training
    const programmes = (training.programmes || []).map(item =>
      item.name + ': ' + item.topics.join(', ')
    )
    return [
      training.overview,
      'Published programmes:',
      formatList(programmes),
      'Published features: ' + (training.published_features || []).join(', ') + '.',
      training.important_note,
      makeLink('Training page', knowledge.official_source_pages.training)
    ].join('\n\n')
  }

  if (includesAny(q, ['contact', 'phone', 'telephone', 'email', 'address', 'location', 'office', 'reach', 'call'])) {
    return [
      'You can contact Intenext using the published details:',
      'Phone: ' + contact.phone,
      'Email: ' + contact.email,
      'Office: ' + contact.office_address,
      makeLink('Contact page', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['price', 'pricing', 'cost', 'fee', 'fees', 'how much', 'budget', 'quotation', 'quote'])) {
    // Resolve pricing against the most recent specific topic anywhere in the
    // conversation, not only the immediately preceding short follow-up.
    const serviceContext = [...previousUserMessages].reverse().map(findService).find(Boolean)
    const trainingContext = [...previousUserMessages].reverse().find(item =>
      includesAny(item, ['training', 'course', 'class', 'certification'])
    )
    if (serviceContext) {
      return 'I don’t have verified standard pricing for ' + serviceContext.name + '. The cost depends on your requirements and project scope. Please request a quotation directly from Intenext.\n\n' + makeLink('Contact Intenext', contact.contact_page)
    }
    if (trainingContext) {
      return 'I don’t have verified current course fees. Please confirm the fee, duration and next batch directly with Intenext.\n\n' + makeLink('Training page', knowledge.official_source_pages.training) + '\n' + makeLink('Contact Intenext', contact.contact_page)
    }
    return 'I don’t have verified current pricing, fees or quotations. These depend on the service and requirements. Please contact Intenext for current details.\n\n' + makeLink('Contact Intenext', contact.contact_page)
  }

  if (includesAny(q, ['portfolio', 'project', 'projects', 'client', 'clients', 'case study', 'case studies', 'previous work', 'work'])) {
    const portfolio = knowledge.portfolio_and_client_information
    return [
      portfolio.portfolio_page_status,
      makeLink('Clients', knowledge.official_source_pages.clients),
      makeLink('Portfolio', knowledge.official_source_pages.portfolio)
    ].join('\n\n')
  }

  if (includesAny(q, ['patna kart', 'patnasms', 'news next', 'cyber warriors', 'bihar corporate cricket', 'cyber secure bihar', 'next talks', 'brands', 'initiatives'])) {
    const brands = knowledge.brands_and_initiatives || []
    const selected = brands.filter(item => includesAny(q, [normalise(item.name)]))
    const entries = selected.length ? selected : brands
    return 'Intenext’s website lists these associated brands and initiatives:\n\n' +
      formatList(entries.map(item => item.name + ' — ' + item.description)) +
      '\n\n' + makeLink('Official website', knowledge.website)
  }

  if (followUp && previous) {
    const previousService = findService(previous)
    if (previousService && includesAny(q, ['more', 'tell me more', 'explain', 'details', 'what about', 'how about'])) {
      return previousService.name + ': ' + previousService.description + '\n\nFor project-specific scope and a quotation, please contact Intenext.\n\n' + makeLink('Contact Intenext', contact.contact_page)
    }
    if (includesAny(previous, ['career', 'job', 'intern'])) {
      return answerFromKnowledge('career opportunities', [], knowledge)
    }
    if (includesAny(previous, ['training', 'course', 'class'])) {
      return answerFromKnowledge('training programmes', [], knowledge)
    }
    if (includesAny(previous, ['service', 'solution'])) {
      return answerFromKnowledge('all services', [], knowledge)
    }
    if (includesAny(previous, ['about intenext', 'company', 'founder'])) {
      return answerFromKnowledge('about Intenext', [], knowledge)
    }
  }

  if (includesAny(q, ['e office', 'eoffice', 'workflow management', 'employee appraisal', 'education management', 'health and family', 'e waste', 'performance tracking'])) {
    const examples = knowledge.portfolio_and_client_information.publicly_described_solution_examples || []
    const match = examples.find(item => includesAny(q, [normalise(item.solution)]))
    if (match) return match.solution + ': ' + match.details + '\n\n' + makeLink('E-governance solutions', knowledge.official_source_pages.e_governance_solutions)
  }

  return [
    'I can answer questions using Intenext’s published company information. You can ask me about a specific service, careers and internships, training programmes, company background, associated initiatives, portfolio information or contact details.',
    'I don’t want to guess when a detail is not available in the verified information.',
    makeLink('Official website', knowledge.website),
    makeLink('Contact Intenext', contact.contact_page)
  ].join('\n\n')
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
