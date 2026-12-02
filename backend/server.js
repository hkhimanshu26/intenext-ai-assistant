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
    try { return new URL(value).origin } catch { return value.replace(/\/$/, '') }
  })

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header (for example, server-to-server health checks) are allowed.
    if (!origin) return callback(null, true)

    let isAllowedVercelDeployment = false
    try {
      const parsed = new URL(origin)
      isAllowedVercelDeployment =
        parsed.protocol === 'https:' && parsed.hostname.endsWith('.vercel.app')
    } catch {
      isAllowedVercelDeployment = false
    }

    const isAllowedLocalhost =
      origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173'

    callback(null, configuredOrigins.includes(origin) || isAllowedVercelDeployment || isAllowedLocalhost)
  },
}))
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ service: 'Intenext AI Assistant API', status: 'ok' })
})

app.post('/api/chat', async (req, res) => {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : ''
    const history = Array.isArray(req.body.history) ? req.body.history : []

    if (!message) return res.status(400).json({ error: 'Please enter a message.' })
    if (message.length > 4000) return res.status(400).json({ error: 'Please keep your message under 4,000 characters.' })
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'The AI service is not configured yet. Add the Gemini API key to the backend environment.' })
    }

    const knowledge = await fs.readFile(knowledgePath, 'utf8')
    const systemInstruction = `You are the official-style AI information assistant for Intenext. You are not a human employee. Use the company knowledge below as your source of truth. Do not invent facts, pricing, availability, contact details, guarantees, clients, or job openings. If the knowledge does not answer a question, clearly say you do not have verified information and direct the visitor to https://intenext.in/. Be friendly, concise, and professional. Do not ask for sensitive personal information.\n\nINTENEXT KNOWLEDGE:\n${knowledge}`

    const contents = history
      .filter(item => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
      .slice(-12)
      .map(item => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.content.slice(0, 4000) }],
      }))

    // Avoid duplicating the current message if the frontend included it in history.
    const last = contents.at(-1)
    if (!last || last.role !== 'user' || last.parts[0].text !== message) {
      contents.push({ role: 'user', parts: [{ text: message }] })
    }

    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
        }),
      },
    )

    const result = await geminiResponse.json()
    if (!geminiResponse.ok) {
      console.error('Gemini API error:', result?.error?.message || geminiResponse.status)
      return res.status(502).json({ error: 'The AI service is temporarily unavailable. Please try again shortly.' })
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .join('')
      .trim()

    if (!reply) return res.status(502).json({ error: 'The AI service returned an empty response. Please try again.' })
    res.json({ reply })
  } catch (error) {
    console.error('Chat route error:', error)
    res.status(500).json({ error: 'Something went wrong while processing your message.' })
  }
})

app.listen(PORT, () => {
  console.log(`Intenext Assistant API running on port ${PORT}`)
})
