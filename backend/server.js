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

const includesAny = (text, phrases) => phrases.some(phrase => { const needle = normalise(phrase); return needle.length <= 2 ? (' ' + text + ' ').includes(' ' + needle + ' ') : text.includes(needle) })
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
    { keys: ['ui ux', 'user interface', 'user experience', 'graphic design', 'creative design', 'branding'], name: 'UI/UX and creative design' },
    { keys: ['mobile app', 'mobile application', 'android app', 'ios app', 'app development'], name: 'Mobile application development' },
    { keys: ['ivr', 'voice', 'voice call', 'interactive voice'], name: 'Voice IVR' },
    { keys: ['election', 'political campaign', 'campaigning', 'voter'], name: 'Political and election campaigning' },
    { keys: ['automation', 'automate', 'workflow'], name: 'Automation' },
    { keys: ['e governance', 'egovernance', 'government portal', 'e office', 'eoffice'], name: 'E-governance' },
    { keys: ['e commerce', 'ecommerce', 'online store', 'online shopping'], name: 'E-commerce' }
  ]

  const findService = text => {
    const match = serviceTopics.filter(topic => includesAny(text, topic.keys)).sort((a,b) => Math.max(...b.keys.map(k => k.length)) - Math.max(...a.keys.map(k => k.length)))[0]
    if (!match) return null
    return services.find(item => normalise(item.name) === normalise(match.name)) || null
  }

  const conversationText = [...historyWithoutCurrent.map(item => item.content), message].join(' ').toLowerCase()
  const visitorIndustry = [
    { keys: ['hospital', 'healthcare', 'clinic', 'doctor', 'medical'], name: 'Healthcare' },
    { keys: ['retail', 'shop', 'store', 'ecommerce', 'e-commerce', 'online store'], name: 'Retail and e-commerce' },
    { keys: ['school', 'college', 'university', 'education', 'coaching institute'], name: 'Education' },
    { keys: ['government', 'municipality', 'public sector', 'department'], name: 'Government and public sector' },
    { keys: ['startup', 'new business', 'new company', 'founder'], name: 'Startup' },
    { keys: ['real estate', 'property', 'realtor'], name: 'Real estate' },
    { keys: ['restaurant', 'hotel', 'hospitality', 'cafe'], name: 'Hospitality' }
  ].find(item => includesAny(normalise(conversationText), item.keys))
  const visitorGoals = [
    { keys: ['generate more leads', 'more leads', 'generate leads', 'lead generation', 'sales enquiries', 'follow up', 'follow-up'], label: 'generating more leads and following up with prospects' },
    { keys: ['online presence', 'website', 'web presence'], label: 'building an online presence' },
    { keys: ['sell online', 'selling online', 'online store', 'ecommerce', 'e-commerce'], label: 'selling products online' },
    { keys: ['automate', 'automation', 'workflow', 'manual process'], label: 'automating business workflows' },
    { keys: ['manage patients', 'appointments', 'patient records'], label: 'managing patient-facing workflows' },
    { keys: ['manage students', 'admissions', 'student records'], label: 'managing education workflows' }
  ].filter(item => includesAny(normalise(conversationText), item.keys))
  const detailLink = (label, url) => makeLink(label, url)

  if (includesAny(q, ['official website', 'intenext website', 'company website', 'website link', 'website url', 'homepage', 'home page'])) {
    return 'Official Intenext website: ' + (knowledge.website || knowledge.official_source_pages.home)
  }
  const renderPlans = plans => formatList((plans || []).map(plan =>
    plan.name + ' — ' + plan.published_price +
    (plan.volume ? ' — ' + plan.volume : '') +
    (plan.listed_rate ? ' — ' + plan.listed_rate : '') +
    (plan.published_inclusions ? '\n' + plan.published_inclusions.map(item => '   - ' + item).join('\n') : '') +
    (plan.included ? '\n' + plan.included.map(item => '   - ' + item).join('\n') : '')
  ))

  // Specific knowledge routes run before broad service matching so detailed
  // package, product and programme questions are answered from their sections.
  const websitePackageContext = previousUserMessages.some(item =>
    includesAny(item, ['website', 'web development', 'website package', 'website development'])
  )
  const asksWebsitePackage = includesAny(q, [
    'website package', 'website packages', 'web development package', 'web development packages',
    'website plan', 'website plans', 'web design price', 'website price', 'website pricing',
    'website development cost', 'website development price', 'cost of website', 'price of website',
    'how much for a website', 'website cost'
  ]) || (websitePackageContext && includesAny(q, ['starter', 'basic', 'growth', 'premium', 'package', 'plan']))

  if (asksWebsitePackage) {
    const data = knowledge.web_development_packages || {}
    const packages = data.packages || []
    let selected = null
    if (includesAny(q, ['growth', 'basic'])) selected = packages.filter(plan => normalise(plan.name).includes('basic') || normalise(plan.name).includes('growth'))
    else if (includesAny(q, ['premium'])) selected = packages.filter(plan => normalise(plan.name).includes('premium'))
    else if (includesAny(q, ['starter'])) selected = packages.filter(plan => normalise(plan.name).includes('starter'))
    const plansToShow = selected?.length ? selected : packages
    return [
      selected?.length ? 'Published website package details:' : 'Intenext publishes these website development packages:',
      renderPlans(plansToShow),
      !selected?.length ? 'Additional capabilities: ' + (data.additional_service_capabilities || []).join('; ') + '.' : '',
      'These are published website prices. Custom features, extra pages, integrations, hosting or renewal charges, content and timelines should be confirmed in a final quotation.',
      detailLink('View website plans', data.source || knowledge.official_source_pages.web_development_plans),
      detailLink('Request a quotation', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['types of websites', 'website types', 'what types of website', 'what types of websites', 'what websites can', 'kind of websites', 'kinds of websites'])) {
    const data = knowledge.web_development_packages || {}
    const capabilities = data.additional_service_capabilities || []
    return [
      'Intenext describes several website and web-platform capabilities, including:',
      formatList([
        'Business and organisational websites',
        'E-commerce websites and online stores',
        'Content Management System (CMS) websites',
        'Custom web development for project-specific requirements',
        'Responsive websites for different screen sizes',
        'Web applications for business workflows'
      ]),
      'The published capability list also includes: ' + capabilities.join('; ') + '.',
      'The exact website type and features should be selected according to your business goals, users and required integrations.',
      detailLink('Website development', knowledge.official_source_pages.web_development),
      detailLink('Discuss your website', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['website development process', 'website development steps', 'process of developing a website', 'how does website development work', 'website project process'])) {
    const lifecycle = knowledge.software_development_details?.delivery_lifecycle || []
    return [
      'A website project can follow this delivery lifecycle:',
      formatList(lifecycle),
      'The exact activities, milestones, technologies and delivery schedule depend on the project scope and should be confirmed with Intenext.',
      detailLink('Website development', knowledge.official_source_pages.web_development),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['ecommerce website', 'e-commerce website', 'e commerce website', 'online store', 'sell online', 'build an online shop'])) {
    const item = (knowledge.software_development_details?.service_catalogue || []).find(entry => normalise(entry.name).includes('e-commerce'))
    return [
      'Yes. Intenext lists e-commerce platform development as a software capability.',
      item ? item.details : 'An e-commerce project can be scoped around product browsing, online ordering and business operations.',
      'The required catalogue, checkout, payment options, inventory workflow and integrations should be confirmed during requirement discovery.',
      detailLink('Website development', knowledge.official_source_pages.web_development),
      detailLink('Discuss an e-commerce project', contact.contact_page)
    ].join('\n\n')
  }

  // Digital marketing intents are handled before broad service matching.
  const digitalMarketingContext = previousUserMessages.some(item =>
    includesAny(item, ['digital marketing', 'social media marketing', 'seo', 'ppc', 'online marketing'])
  )
  const digitalMarketingData = knowledge.digital_marketing_packages || {}
  const digitalPlans = digitalMarketingData.plans || []
  const selectedDigitalPlan = () => {
    if (includesAny(q, ['starter'])) return digitalPlans.filter(plan => normalise(plan.name).includes('starter'))
    if (includesAny(q, ['premium'])) return digitalPlans.filter(plan => normalise(plan.name).includes('premium'))
    if (includesAny(q, ['basic', 'growth'])) return digitalPlans.filter(plan => normalise(plan.name).includes('basic') || normalise(plan.name).includes('growth'))
    return []
  }
  const asksDigitalMarketingPrice = includesAny(q, [
    'digital marketing cost', 'digital marketing price', 'digital marketing pricing',
    'cost of digital marketing', 'price of digital marketing', 'how much for digital marketing',
    'how much does digital marketing', 'marketing service cost', 'marketing services cost'
  ])
  const asksDigitalPackage = includesAny(q, [
    'digital marketing package', 'digital marketing packages', 'marketing plan', 'marketing plans',
    'digital marketing plan', 'digital marketing plans'
  ]) || (digitalMarketingContext && includesAny(q, ['starter', 'basic', 'growth', 'premium', 'package', 'plan']))

  if (asksDigitalMarketingPrice || asksDigitalPackage) {
    const selected = selectedDigitalPlan()
    const plansToShow = selected.length ? selected : digitalPlans
    const rendered = plansToShow.map(plan =>
      plan.name + ' — ' + plan.published_price + '\n' + formatList(plan.published_inclusions || [])
    )
    return [
      selected.length ? 'Published digital marketing package details:' : 'Intenext publishes these monthly digital marketing plans:',
      rendered.join('\n\n'),
      'Lead volumes are targets, not guaranteed results. Confirm ad-credit terms, campaign scope, platforms, deliverables and exclusions with Intenext.',
      detailLink('View digital marketing plans', digitalMarketingData.source || knowledge.official_source_pages.digital_marketing_plans),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['does intenext provide social media marketing', 'social media marketing', 'manage my social media', 'manage social media accounts', 'social media account management', 'manage company social'])) {
    const plans = digitalPlans
    const platformInclusions = [...new Set(plans.flatMap(plan => plan.published_inclusions || []).filter(item => /facebook and instagram management/i.test(item)))]
    return [
      'Yes. Intenext lists social media marketing as one of its digital marketing services.',
      'Its published monthly plans specifically include Facebook and Instagram management, along with social media posts and content creation.',
      'The exact account scope, posting schedule, creative requirements and campaign responsibilities should be confirmed for your business.',
      detailLink('Digital marketing services', knowledge.official_source_pages.digital_marketing),
      detailLink('View monthly plans', digitalMarketingData.source || knowledge.official_source_pages.digital_marketing_plans),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['which social media platforms', 'what social media platforms', 'social platforms', 'platforms can intenext help', 'which platforms does intenext'])) {
    return [
      'The published digital marketing plans explicitly mention Facebook and Instagram management.',
      'The public plan information reviewed does not confirm a complete list of other supported social platforms. Ask Intenext to confirm whether platforms such as LinkedIn or YouTube are included in your required scope.',
      detailLink('View digital marketing plans', digitalMarketingData.source || knowledge.official_source_pages.digital_marketing_plans),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['what is seo', 'why is seo important', 'seo meaning', 'explain seo', 'importance of seo'])) {
    const data = knowledge.digital_marketing_details || {}
    return [
      'SEO (search engine optimisation) is the work of improving a website so that it is easier for search engines and visitors to understand and discover.',
      'For a business, SEO can support online visibility and help relevant visitors find its products or services. It does not guarantee a particular ranking, lead volume or sale.',
      'Intenext describes a technical SEO approach that includes:',
      formatList(data.technical_seo_approach || []),
      data.caution || '',
      detailLink('Digital marketing services', data.source || knowledge.official_source_pages.digital_marketing),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['google ads', 'google adwords', 'run google ads', 'google advertising'])) {
    const data = knowledge.digital_marketing_details || {}
    return [
      'Intenext lists pay-per-click (PPC) advertising as a digital marketing service.',
      'The published service information reviewed does not specifically confirm Google Ads as a platform. Contact Intenext to confirm whether Google Search, Display or other Google Ads campaign management is available for your requirements.',
      data.caution || '',
      detailLink('Digital marketing services', data.source || knowledge.official_source_pages.digital_marketing),
      detailLink('Contact Intenext', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['generate leads', 'lead generation', 'get more leads', 'more leads through', 'leads through digital marketing'])) {
    return [
      'Intenext’s published digital marketing plans include lead-volume targets:',
      formatList(digitalPlans.map(plan => plan.name + ': ' + ((plan.published_inclusions || []).find(item => /leads target/i.test(item)) || 'No lead target listed'))),
      'These figures are targets, not guaranteed results. Actual outcomes depend on the market, audience, offer, campaign budget, website and implementation.',
      detailLink('View digital marketing plans', digitalMarketingData.source || knowledge.official_source_pages.digital_marketing_plans),
      detailLink('Discuss lead generation', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['how long to see results', 'how long does it take', 'when will i see results', 'digital marketing results', 'seo results timeline', 'time to see results'])) {
    const data = knowledge.digital_marketing_details || {}
    return [
      'There is no fixed results timeline published by Intenext for every digital marketing campaign.',
      'The time required can vary with the starting condition of your website, competition, target audience, budget, campaign type and consistency of implementation. SEO and paid campaigns can behave differently.',
      'Intenext should review your goals and current online presence before suggesting a realistic schedule. No specific ranking, lead volume or ROI should be treated as guaranteed.',
      detailLink('Digital marketing services', data.source || knowledge.official_source_pages.digital_marketing),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['monthly digital marketing reports', 'monthly reports', 'campaign reports', 'reporting included', 'performance reports'])) {
    return [
      'The published digital marketing package information reviewed does not explicitly confirm monthly performance reports as an included deliverable.',
      'You can ask Intenext whether reporting is available and which metrics, reporting frequency and campaign channels would be covered in your proposed scope.',
      detailLink('View digital marketing plans', digitalMarketingData.source || knowledge.official_source_pages.digital_marketing_plans),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['customise a digital marketing package', 'customize a digital marketing package', 'custom digital marketing package', 'customise digital marketing', 'customize digital marketing', 'customised marketing plan', 'customized marketing plan'])) {
    return [
      'Intenext publishes Starter, Basic (Growth) and Premium monthly digital marketing plans.',
      'The public plan information does not specify a formal custom-package policy. You can contact Intenext to discuss your business goals, target audience, platforms, content needs and advertising budget, then confirm whether a tailored scope can be offered.',
      'Do not assume that every listed inclusion, ad credit or lead target will remain unchanged in a customised proposal.',
      detailLink('View digital marketing plans', digitalMarketingData.source || knowledge.official_source_pages.digital_marketing_plans),
      detailLink('Request a discussion', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['ivr', 'toll free', 'toll-free', 'missed call', 'missed-call', 'transactional sms', 'promotional sms', 'sms plan', 'sms pricing'])) {
    const plans = knowledge.communication_product_plans || {}
    let selected = null
    let title = ''
    if (includesAny(q, ['toll free', 'toll-free'])) { selected = plans.toll_free; title = 'Toll-free plans' }
    else if (includesAny(q, ['missed call', 'missed-call'])) { selected = plans.missed_call; title = 'Missed-call plans' }
    else if (includesAny(q, ['transactional sms', 'promotional sms', 'sms plan', 'sms pricing'])) { selected = plans.transactional_sms; title = 'SMS services and published package information' }
    else { selected = plans.ivr; title = 'Voice IVR plans' }
    if (!selected) return 'Please contact Intenext to confirm the current product details.\n\n' + detailLink('Contact Intenext', contact.contact_page)
    if (selected.plans) {
      return [
        title + ':',
        renderPlans(selected.plans),
        selected.tax_note || '',
        selected.charges_after_included_minutes || '',
        selected.caution || '',
        detailLink('Official plan page', selected.source || knowledge.website),
        detailLink('Contact Intenext', contact.contact_page)
      ].filter(Boolean).join('\n\n')
    }
    return [
      title + ':',
      'Use cases: ' + (selected.use_cases || []).join(', ') + '.',
      'Features: ' + (selected.features || []).join(', ') + '.',
      'The page separately lists these promotional SMS packages:',
      renderPlans(selected.promotional_packages),
      selected.caution || '',
      detailLink('Official SMS page', selected.source || knowledge.website),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['e governance', 'egovernance', 'e-governance', 'government solution', 'government solutions', 'e office', 'eoffice', 'workflow management', 'employee appraisal', 'education management', 'health and family', 'e waste', 'performance tracking', 'g2c', 'g2g', 'g2e', 'g2b'])) {
    const data = knowledge.e_governance_details || {}
    const selected = (data.solution_catalogue || []).filter(item => includesAny(q, [normalise(item.name)]))
    const catalogue = selected.length ? selected : (data.solution_catalogue || [])
    const models = (data.governance_interaction_models || []).map(item => item.model + ' (' + item.meaning + '): ' + item.description)
    return [
      data.overview || 'Intenext describes digital governance solutions for public-sector workflows and service delivery.',
      'Solution areas:',
      formatList(catalogue.map(item => item.name + ' — ' + item.details)),
      selected.length ? '' : 'Governance models: ' + models.join('; ') + '.',
      'Application sectors: ' + (data.published_application_sectors || []).join(', ') + '.',
      'Typical approach: ' + (data.implementation_approach || []).map(item => item.step + ' — ' + item.details).join(' | '),
      data.caution || '',
      detailLink('Explore e-governance', data.source || knowledge.official_source_pages.e_governance_solutions),
      detailLink('Discuss a requirement', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['full stack developer', 'full-stack developer', 'full stack training', 'full-stack training', 'developer training', 'full stack skills'])) {
    const data = knowledge.full_stack_training_details || {}
    const tech = data.technologies || {}
    return [
      'The Full Stack Developer programme information covers:',
      formatList((data.learning_areas || []).map(item => item.name + ' — ' + item.details)),
      'Technologies: Frontend: ' + (tech.frontend || []).join(', ') + '; Frameworks and tools: ' + (tech.frameworks_and_tools || []).join(', ') + '; Backend: ' + (tech.backend || []).join(', ') + '; Database and deployment: ' + (tech.database_and_deployment || []).join(', ') + '.',
      'Learning roadmap:', formatList((data.curriculum || []).map(item => item.stage + ': ' + item.topics.join(', '))),
      'Practice projects:', formatList(data.practice_projects || []),
      'Career pathways: ' + (data.career_pathways || []).join(', ') + '.',
      data.candidate_profile || '',
      data.caution || '',
      detailLink('Full Stack Developer information', data.source || knowledge.official_source_pages.full_stack_developer),
      detailLink('Contact Intenext', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['internship', 'internships', 'intern role', 'intern roles'])) {
    const data = knowledge.internship_details || {}
    return [
      data.published_context || '',
      'Listed internship tracks:',
      formatList((data.tracks || []).map(item => item.role + ' — ' + item.description + ' Skills: ' + item.learning_areas.join(', '))),
      'Learning cycle: ' + (data.internship_learning_cycle || []).join(' → ') + '.',
      data.caution || '',
      detailLink('Internship information', data.source || knowledge.official_source_pages.internship_programme),
      detailLink('Careers page', knowledge.official_source_pages.careers)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['digital marketing services', 'seo services', 'what is included in digital marketing', 'digital marketing details'])) {
    const data = knowledge.digital_marketing_details || {}
    return [
      'Intenext lists these digital marketing services:',
      formatList(data.published_services || []),
      'Its published technical SEO approach includes: ' + (data.technical_seo_approach || []).join('; ') + '.',
      data.positioning || '',
      data.caution || '',
      detailLink('Digital marketing services', data.source || knowledge.official_source_pages.digital_marketing),
      detailLink('Contact Intenext', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  // Specific project and support intents must run before broad service and FAQ matching.
  if (includesAny(q, ['custom crm', 'crm for my business', 'build a crm', 'develop a crm', 'crm system', 'crm software'])) {
    const catalogue = (knowledge.software_development_details?.service_catalogue || []);
    const crm = catalogue.find(item => normalise(item.name).includes('crm'));
    return [
      'Yes. Intenext lists custom CRM development as part of its software services.',
      'A business CRM could be scoped to include:',
      formatList([
        'Lead and contact management',
        'Sales pipeline and follow-up reminders',
        'Customer interaction and activity history',
        'Tasks, notes and team assignments',
        'Dashboards and sales reports',
        'Role-based access and integrations where required'
      ]),
      crm ? 'Published capability: ' + crm.details : '',
      'These are possible modules to discuss, not a fixed off-the-shelf package. The team would first understand your sales process, users, existing tools and integrations before confirming scope, price or timeline.',
      detailLink('Software development', knowledge.software_development_details?.source || knowledge.official_source_pages.software),
      detailLink('Discuss your CRM requirement', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['hospital', 'hospitals', 'healthcare', 'clinic', 'medical centre', 'medical center'])) {
    const data = knowledge.industry_solution_details || {};
    const healthcare = (data.industries || []).find(item => normalise(item.name) === 'healthcare');
    return [
      'Intenext lists healthcare as an industry area for digital solutions. A hospital or clinic platform could be scoped around the workflows your organisation needs.',
      'Possible modules to discuss:',
      formatList(healthcare?.needs || ['Hospital administration', 'Appointments and scheduling', 'Patient-service workflows', 'Health portals', 'Digital records and reporting']),
      'The exact design depends on whether the users are reception staff, clinicians, administrators or patients. Any patient-data system would also need appropriate privacy, security, access-control and regulatory review.',
      'The published industry information describes solution areas; it does not confirm a specific hospital product or named hospital implementation.',
      detailLink('Industry information', data.source || knowledge.official_source_pages.clients),
      detailLink('Discuss a healthcare project', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['after software deployment', 'after deployment', 'post deployment', 'after launch', 'software maintenance', 'software support', 'maintain the software', 'ongoing support', 'bug fixes'])) {
    const item = (knowledge.software_development_details?.service_catalogue || []).find(entry => normalise(entry.name).includes('maintenance'));
    return [
      'Intenext lists software maintenance and support for deployed systems.',
      item ? item.details : 'Support can be discussed as part of the software project scope.',
      'Depending on the agreement, you can ask the team to define:',
      formatList(['Bug fixing and issue resolution','Security and dependency updates','Performance monitoring and optimisation','Feature enhancements','Backups and recovery arrangements','Support hours, response times and escalation process']),
      'These are items to agree in the project contract; the public website does not specify a universal support SLA or maintenance package.',
      detailLink('Software development', knowledge.software_development_details?.source || knowledge.official_source_pages.software),
      detailLink('Discuss support requirements', contact.contact_page)
    ].join('\n\n')
  }

  // Richer knowledge routes: software services, industries, role details and FAQs.
  if (includesAny(q, ['software development', 'custom software', 'web application', 'erp development', 'api development', 'mvp'])) {
    const data = knowledge.software_development_details || {}
    return [
      data.overview || 'Intenext describes end-to-end software development services.',
      'Software services:',
      formatList((data.service_catalogue || []).map(item => item.name + ' — ' + item.details)),
      'Typical delivery lifecycle: ' + (data.delivery_lifecycle || []).join(' → ') + '.',
      'Who this can suit: ' + (data.suitability || []).join('; ') + '.',
      data.important_note || '',
      detailLink('Software development', data.source || knowledge.official_source_pages.software),
      detailLink('Contact Intenext', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  // A business-type statement is context, not a request for the full industry directory.
  if (
    visitorIndustry &&
    includesAny(q, ['i run', 'i own', 'my business', 'our business', 'we run', 'we own']) &&
    !includesAny(q, ['recommend', 'suggest', 'services', 'solution', 'which industry', 'industry solutions'])
  ) {
    return 'Thanks for sharing. I’ll keep in mind that your business is in the ' + visitorIndustry.name.toLowerCase() + ' sector. What would you most like to improve—getting more leads, selling online, managing customers, or automating daily operations?';
  }

  if (includesAny(q, ['which industry', 'industries', 'industry solutions', 'clients by industry', 'industry capabilities', 'education sector', 'government sector', 'msme', 'startup solution'])) {
    const data = knowledge.industry_solution_details || {}
    const selected = (data.industries || []).filter(item => includesAny(q, [normalise(item.name)]))
    const entries = selected.length ? selected : (data.industries || [])
    return [
      data.overview || 'Intenext describes digital solutions for a range of industry groups.',
      formatList(entries.map(item => item.name + ': ' + item.needs.join(', '))),
      'To identify a suitable solution, consider the organisation type, users, workflow, integrations and desired outcome.',
      data.important_note || '',
      detailLink('Explore client industries', data.source || knowledge.official_source_pages.clients),
      detailLink('Discuss your requirement', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['business development executive', 'business development job', 'bde role', 'bde job'])) {
    const data = knowledge.business_development_role || {}
    return [
      data.title + ' — ' + data.employment_type + ', ' + data.location + '.',
      data.overview || '',
      'Responsibilities:',
      formatList(data.responsibilities || []),
      'Skills and requirements:',
      formatList(data.skills_and_requirements || []),
      data.important_note || '',
      detailLink('View role information', data.source || knowledge.official_source_pages.careers),
      detailLink('Careers page', knowledge.official_source_pages.careers)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['full stack', 'full-stack', 'fullstack developer', 'full stack course', 'full stack curriculum'])) {
    const data = knowledge.full_stack_training_details || {}
    const tech = data.technologies || {}
    return [
      data.overview || 'The programme covers frontend, backend, databases and APIs.',
      'Frontend: ' + (tech.frontend || []).join(', '),
      'Frameworks and tools: ' + (tech.frameworks_and_tools || []).join(', '),
      'Backend: ' + (tech.backend || []).join(', '),
      'Database and deployment: ' + (tech.database_and_deployment || []).join(', '),
      'Learning roadmap:',
      formatList((data.curriculum || []).map(item => item.stage + ': ' + item.topics.join(', '))),
      'Practice projects:',
      formatList(data.practice_projects || []),
      'Possible career pathways: ' + (data.career_pathways || []).join(', ') + '.',
      data.important_note || '',
      detailLink('Full Stack training', data.source || knowledge.official_source_pages.full_stack_training),
      detailLink('Contact Intenext', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['difference between crm and erp', 'crm vs erp', 'crm and erp difference', 'compare crm and erp'])) {
    return [
      'CRM and ERP support different parts of a business.',
      '**CRM (Customer Relationship Management):** Helps manage leads, contacts, sales opportunities, customer communication and support requests.',
      '**ERP (Enterprise Resource Planning):** Helps coordinate internal operations such as finance, inventory, procurement, HR and workflows.',
      '**In short:** CRM focuses on customer relationships; ERP connects internal business processes.',
      'Intenext lists custom CRM and ERP development. The right scope depends on your workflows, users and integrations.',
      detailLink('Software development', knowledge.official_source_pages.software),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  if (includesAny(q, ['startup', 'new business', 'new company', 'launch my business'])) {
    const data = knowledge.software_development_details || {}
    return [
      'For a startup, begin by identifying the first customer problem and the essential features for an initial release.',
      'Possible service areas to consider:',
      formatList(['A responsive website or landing page to explain the product and collect enquiries','A minimum viable web application for the core workflow','A CRM to organise leads, customer conversations and sales follow-ups','A mobile app if customers need mobile-first access','UI/UX design to map the user journey']),
      'To recommend a suitable combination, tell me what your startup does and who will use the product.',
      data.important_note || '',
      detailLink('Software development', data.source || knowledge.official_source_pages.software),
      detailLink('Discuss your idea', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['recommend', 'recommendation', 'suggest', 'suitable service', 'best service', 'what should i choose', 'what do you suggest', 'solution for my business', 'what would work for me'])) {
    if (!visitorIndustry && !visitorGoals.length) {
      return 'I can suggest a more relevant combination if you share your business type and the main thing you want to improve—for example, getting more leads, selling online, managing customers or automating operations.\n\n' + detailLink('Explore Intenext services', knowledge.website)
    }

    let recommendations = []
    if (visitorIndustry?.name === 'Healthcare') {
      recommendations = ['Custom software for relevant hospital or clinic workflows', 'A professional website or health-service portal', 'Digital marketing where patient awareness and enquiries are a priority']
    } else if (visitorIndustry?.name === 'Retail and e-commerce') {
      recommendations = ['An e-commerce website or online store', 'A CRM to organise customer enquiries and follow-ups', 'Digital marketing to improve online reach and product discovery']
    } else if (visitorIndustry?.name === 'Education') {
      recommendations = ['A website for courses, admissions and enquiries', 'Custom software for the specific education workflows you need', 'Digital marketing to reach prospective learners']
    } else if (visitorIndustry?.name === 'Government and public sector') {
      recommendations = ['E-governance solutions for digital service delivery', 'Workflow management to coordinate internal processes', 'Custom software based on department-specific requirements']
    } else if (visitorIndustry?.name === 'Startup') {
      recommendations = ['A website or landing page to explain the product', 'A minimum viable web application for the core customer problem', 'UI/UX design to shape the user journey']
    } else if (visitorIndustry?.name === 'Real estate') {
      recommendations = ['A website to present properties and collect enquiries', 'A CRM to organise leads and follow-ups', 'Digital marketing to reach prospective buyers or tenants']
    } else if (visitorIndustry?.name === 'Hospitality') {
      recommendations = ['A website to present services and receive enquiries', 'Digital marketing to improve local and online visibility', 'Custom software if you need to digitise internal workflows']
    }

    if (visitorGoals.some(item => item.label === 'lead generation and customer follow-up') && !recommendations.some(item => item.toLowerCase().includes('crm'))) {
      recommendations.push('A CRM to organise leads, customer conversations and follow-ups')
    }
    if (visitorGoals.some(item => item.label === 'automating business workflows') && !recommendations.some(item => item.toLowerCase().includes('software'))) {
      recommendations.push('Custom software or workflow automation for repetitive processes')
    }

    const contextLabel = visitorIndustry ? 'Based on what you shared about your ' + visitorIndustry.name.toLowerCase() + ' organisation' : 'Based on the goals you mentioned'
    return [
      contextLabel + ', these Intenext service areas may be worth exploring:',
      formatList(recommendations),
      visitorGoals.length ? 'I have also taken into account your focus on ' + visitorGoals.map(item => item.label).join(' and ') + '.' : '',
      'This is an initial recommendation, not a fixed package. The best scope depends on your users, workflow, integrations and budget. Intenext can confirm feasibility, pricing and timelines after discussing the requirement.',
      detailLink('Explore Intenext services', knowledge.website),
      detailLink('Contact Intenext', contact.contact_page)
    ].filter(Boolean).join('\n\n')
  }

  if (includesAny(q, ['what makes intenext different', 'why choose intenext', 'why should i choose intenext', 'what is unique about intenext'])) {
    const company = knowledge.company_overview || {}
    return [
      'Based on Intenext’s published information, its positioning includes:',
      formatList([
        'An end-to-end approach described across concept development, business analysis, software development and online marketing',
        'A broad service range covering websites, custom software, digital marketing, UI/UX, mobile applications, IVR, automation, e-governance and e-commerce',
        'Experience and service areas described for businesses, institutions and public-sector organisations'
      ]),
      company.description || '',
      'I can summarise what Intenext publishes, but I cannot verify that it is objectively different or better than every competitor without an independent comparison.',
      makeLink('About Intenext', knowledge.official_source_pages.about),
      makeLink('Contact Intenext', contact.contact_page)
    ].filter(Boolean).join('\n\n')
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

  if (includesAny(q, ['difference between crm and erp', 'crm vs erp', 'crm and erp difference', 'compare crm and erp'])) {
    return [
      'CRM and ERP solve different but complementary business problems.',
      '**CRM (Customer Relationship Management):** Focuses on customer-facing work such as managing leads, contacts, sales opportunities, customer communication and service interactions.',
      '**ERP (Enterprise Resource Planning):** Focuses on internal business operations such as finance, inventory, procurement, HR and operational workflows.',
      '**In simple terms:** CRM helps manage customer relationships; ERP helps coordinate the resources and processes that run the organisation.',
      'Intenext lists custom CRM and ERP development. The exact modules and integrations depend on your business requirements.',
      detailLink('Software development', knowledge.official_source_pages.software),
      detailLink('Contact Intenext', contact.contact_page)
    ].join('\n\n')
  }

  const faqs = knowledge.conversation_faqs || []
  const faqMatch = faqs.find(item => {
    const questionWords = normalise(item.q).split(' ').filter(word => word.length > 3)
    return questionWords.length && questionWords.filter(word => q.includes(word)).length >= Math.min(2, questionWords.length)
  })
  if (faqMatch) return faqMatch.a + (faqMatch.source ? '\n\nOfficial information: ' + faqMatch.source : '')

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
