import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { rateLimit } from 'express-rate-limit'
import { randomUUID } from 'node:crypto'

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


import multer from 'multer'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { rateLimit } from 'express-rate-limit'
import { randomUUID } from 'node:crypto'

const allowedFiles = new Map([
  ['.pdf', new Set(['application/pdf'])],
  ['.doc', new Set(['application/msword', 'application/octet-stream'])],
  ['.docx', new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'])],
  ['.jpg', new Set(['image/jpeg'])],
  ['.jpeg', new Set(['image/jpeg'])],
  ['.png', new Set(['image/png'])],
  ['.zip', new Set(['application/zip', 'application/x-zip-compressed', 'application/octet-stream'])],
])
const maxFileSize = 10 * 1024 * 1024
const maxFiles = 5
const maxTotalSize = 25 * 1024 * 1024
const enquiryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize, files: maxFiles, fields: 10, fieldSize: 2000 },
  fileFilter(_req, file, callback) {
    const extension = path.extname(file.originalname || '').toLowerCase()
    const mimeTypes = allowedFiles.get(extension)
    if (!mimeTypes || !mimeTypes.has(file.mimetype)) {
      return callback(new Error('Unsupported attachment. Upload PDF, DOC, DOCX, JPG, PNG or ZIP files only.'))
    }
    callback(null, true)
  },
})

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many enquiries from this connection. Please try again in 15 minutes.' },
})

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]))

function hasValidFileSignature(file) {
  const bytes = file.buffer
  const ext = path.extname(file.originalname).toLowerCase()
  if (ext === '.pdf') return bytes.subarray(0, 5).toString() === '%PDF-'
  if (ext === '.jpg' || ext === '.jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (ext === '.png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (ext === '.doc') return bytes.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
  if (ext === '.docx' || ext === '.zip') return bytes[0] === 0x50 && bytes[1] === 0x4b && [0x03, 0x05, 0x07].includes(bytes[2])
  return false
}

function getEnquiryServices() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY ||
      !process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    throw new Error('Project enquiry delivery is not configured yet. Please contact Intenext directly.')
  }
  return {
    supabase: createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    resend: new Resend(process.env.RESEND_API_KEY),
    bucket: process.env.SUPABASE_STORAGE_BUCKET || 'project-enquiries',
  }
}

app.post('/api/enquiries', enquiryLimiter, (req, res, next) => {
  enquiryUpload.array('attachments', maxFiles)(req, res, error => {
    if (error) return res.status(400).json({ error: error.message || 'Unable to process attachments.' })
    next()
  })
}, async (req, res) => {
  const uploadedPaths = []
  try {
    const { name, email, company, service, details, consent } = req.body || {}
    const clean = value => typeof value === 'string' ? value.trim() : ''
    const fields = {
      name: clean(name), email: clean(email), company: clean(company),
      service: clean(service), details: clean(details),
      projectType: clean(req.body.projectType), budget: clean(req.body.budget),
      timeline: clean(req.body.timeline), referenceUrl: clean(req.body.referenceUrl),
    }
    const allowedServices = new Set([
      'Website design and development', 'Software development', 'Digital marketing and SEO',
      'UI/UX and creative design', 'Mobile application development', 'Voice IVR',
      'Political and election campaigning', 'Automation', 'E-governance', 'E-commerce',
    ])
    if (consent !== 'true') return res.status(400).json({ error: 'Please provide consent before submitting your enquiry.' })
    if (fields.name.length < 2 || fields.name.length > 80) return res.status(400).json({ error: 'Please enter a valid name (2–80 characters).' })
    if (fields.email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return res.status(400).json({ error: 'Please enter a valid email address.' })
    if (fields.company.length > 120) return res.status(400).json({ error: 'Company name must be 120 characters or fewer.' })
    if (!allowedServices.has(fields.service)) return res.status(400).json({ error: 'Please select a valid service.' })
    if (fields.details.length < 10 || fields.details.length > 1500) return res.status(400).json({ error: 'Project requirements must be 10–1,500 characters.' })
    if (fields.projectType.length > 60 || fields.budget.length > 60 || fields.timeline.length > 60 || fields.referenceUrl.length > 500) return res.status(400).json({ error: 'Please check the project planning details and reference URL.' })
    if (fields.referenceUrl) {
      try {
        const parsedReference = new URL(fields.referenceUrl)
        if (!['http:', 'https:'].includes(parsedReference.protocol)) throw new Error('invalid protocol')
      } catch {
        return res.status(400).json({ error: 'Please enter a valid http:// or https:// reference URL.' })
      }
    }

    const files = req.files || []
    if (files.reduce((total, file) => total + file.size, 0) > maxTotalSize) {
      return res.status(400).json({ error: 'The total attachment size cannot exceed 25 MB.' })
    }
    for (const file of files) {
      if (!hasValidFileSignature(file)) {
        return res.status(400).json({ error: `The file "${file.originalname}" does not match its file type.` })
      }
    }

    const { supabase, resend, bucket } = getEnquiryServices()
    const enquiryId = randomUUID()
    for (const file of files) {
      const extension = path.extname(file.originalname).toLowerCase()
      const objectPath = `${new Date().toISOString().slice(0, 10)}/${enquiryId}/${randomUUID()}${extension}`
      const { error: uploadError } = await supabase.storage.from(bucket).upload(objectPath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      })
      if (uploadError) throw new Error('A file could not be securely stored. Please try again.')
      uploadedPaths.push(objectPath)
    }

    const attachmentLinks = []
    for (let index = 0; index < uploadedPaths.length; index += 1) {
      const { data, error: signedUrlError } = await supabase.storage.from(bucket)
        .createSignedUrl(uploadedPaths[index], 60 * 60 * 24 * 7, { download: true })
      if (signedUrlError || !data?.signedUrl) throw new Error('Could not prepare a secure attachment link.')
      attachmentLinks.push({ name: files[index].originalname, size: files[index].size, url: data.signedUrl })
    }

    const recipient = process.env.INTENEXT_ENQUIRY_EMAIL || 'info@intenext.in'
    const attachmentHtml = attachmentLinks.length
      ? `<h3>Project attachments</h3><ul>${attachmentLinks.map(file => `<li><a href="${escapeHtml(file.url)}">${escapeHtml(file.name)}</a> (${(file.size / 1024 / 1024).toFixed(2)} MB)</li>`).join('')}</ul><p>Links expire in 7 days.</p>`
      : '<p>No files attached.</p>'
    const emailResult = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL,
      to: [recipient],
      replyTo: fields.email,
      subject: `New project enquiry — ${fields.name}`,
      text: [
        'A new project enquiry was submitted through the Intenext Assistant.',
        `Enquiry reference: ${enquiryId}`,
        `Name: ${fields.name}`, `Email: ${fields.email}`,
        `Company: ${fields.company || 'Not provided'}`, `Service: ${fields.service}`,
        `Project type: ${fields.projectType || 'Not provided'}`, `Budget: ${fields.budget || 'Not decided'}`,
        `Timeline: ${fields.timeline || 'Not decided'}`, `Reference URL: ${fields.referenceUrl || 'Not provided'}`,
        `Project requirements: ${fields.details}`,
        attachmentLinks.length ? 'Attachments:' : 'No files attached.',
        ...attachmentLinks.map(file => `${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB): ${file.url}`),
        'The visitor consented to sharing these details and attachments with Intenext.',
      ].join('\n'),
      html: `<h2>New project enquiry</h2><p><strong>Reference:</strong> ${enquiryId}</p><p><strong>Name:</strong> ${escapeHtml(fields.name)}</p><p><strong>Email:</strong> ${escapeHtml(fields.email)}</p><p><strong>Company:</strong> ${escapeHtml(fields.company || 'Not provided')}</p><p><strong>Service:</strong> ${escapeHtml(fields.service)}</p><p><strong>Project type:</strong> ${escapeHtml(fields.projectType || 'Not provided')}</p><p><strong>Budget:</strong> ${escapeHtml(fields.budget || 'Not decided')}</p><p><strong>Timeline:</strong> ${escapeHtml(fields.timeline || 'Not decided')}</p><p><strong>Reference URL:</strong> ${escapeHtml(fields.referenceUrl || 'Not provided')}</p><p><strong>Project requirements:</strong><br>${escapeHtml(fields.details).replace(/\n/g, '<br>')}</p>${attachmentHtml}<p>The visitor consented to sharing these details and attachments with Intenext.</p>`,
    })
    if (emailResult.error) throw new Error('The enquiry email could not be delivered. Please try again.')

    return res.status(201).json({
      message: 'Your project enquiry has been sent to Intenext. The team has received your details and secure attachment links.',
      reference: enquiryId,
    })
  } catch (error) {
    if (uploadedPaths.length) {
      try {
        const { supabase, bucket } = getEnquiryServices()
        await supabase.storage.from(bucket).remove(uploadedPaths)
      } catch (cleanupError) {
        console.error('Attachment cleanup failed:', cleanupError)
      }
    }
    console.error('Project enquiry submission failed:', error)
    return res.status(500).json({
      error: error.message?.includes('not configured') ? error.message : 'We could not send your enquiry right now. Your information has not been confirmed as submitted; please try again shortly.',
    })
  }
})

app.listen(PORT, () => {
  console.log(`Intenext Assistant API running on port ${PORT} (knowledge mode)`)
})
