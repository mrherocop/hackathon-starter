"""
Tiny inline knowledge base for development.
Swap to kb.loader when Tapabrata's loader exists.
"""
from ..contracts import (
    Decision, VagueTerm, HiddenTrigger, Priority
)

# Universal core decisions (apply to all domains)
UNIVERSAL_DECISIONS = [
    Decision(
        id="core.deliverable",
        label="Deliverable",
        tier="universal",
        domain=None,
        keywords=["website", "app", "application", "software", "system", "platform",
                  "dashboard", "portal", "api", "mobile app", "web app", "landing page",
                  "ecommerce", "store", "blog", "blog", "site"],
        question="What exactly are we building?",
        priority="Blocking",
        weight=10,
        activates_on=[],
        options=["Website", "Web App", "Mobile App", "API", "Dashboard", "Landing Page", "E-commerce"]
    ),
    Decision(
        id="core.deadline",
        label="Deadline",
        tier="universal",
        domain=None,
        keywords=["deadline", "by", "before", "due", "launch", "delivery", "complete", "finish",
                  "timeline", "schedule", "urgent", "asap", "quickly", "fast", "soon", "within"],
        question="When does this need to be delivered?",
        priority="Blocking",
        weight=10,
        activates_on=[],
        options=["ASAP", "1 week", "2 weeks", "1 month", "2 months", "Specific date"]
    ),
    Decision(
        id="core.budget",
        label="Budget",
        tier="universal",
        domain=None,
        keywords=["budget", "cost", "price", "pay", "afford", "spend", "investment", "₹", "rs", "inr", "$", "usd"],
        question="What is the budget for this project?",
        priority="Important",
        weight=8,
        activates_on=[],
        options=["Under $500", "$500-2000", "$2000-5000", "$5000-10000", "$10000+", "Discuss later"]
    ),
    Decision(
        id="core.content_owner",
        label="Content Owner",
        tier="universal",
        domain=None,
        keywords=["content", "text", "copy", "images", "photos", "logo", "branding", "assets",
                  "provide", "supply", "give", "write", "create"],
        question="Who provides the content (text, images, logo)?",
        priority="Blocking",
        weight=9,
        activates_on=[],
        options=["Client provides all", "Freelancer creates", "Mix of both", "Not sure"]
    ),
    Decision(
        id="core.revisions",
        label="Revisions",
        tier="universal",
        domain=None,
        keywords=["revision", "iteration", "round", "change", "modify", "update", "feedback", "review"],
        question="How many revision rounds are included?",
        priority="Nice to have",
        weight=5,
        activates_on=[],
        options=["1 round", "2-3 rounds", "Unlimited", "Per scope"]
    ),
    Decision(
        id="core.definition_of_done",
        label="Definition of Done",
        tier="universal",
        domain=None,
        keywords=["done", "complete", "finished", "acceptance", "criteria", "sign off", "approval",
                  "live", "deploy", "launch", "production"],
        question="What does 'done' look like? (Acceptance criteria)",
        priority="Important",
        weight=7,
        activates_on=[],
        options=["Deployed to production", "Code delivered", "Staging approved", "Client sign-off"]
    ),
    Decision(
        id="core.scope_boundary",
        label="Scope Boundary",
        tier="universal",
        domain=None,
        keywords=["not include", "exclude", "out of scope", "don't need", "don't want", "without", "except", "besides", "only"],
        question="What is explicitly NOT included in this project?",
        priority="Important",
        weight=6,
        activates_on=[],
        options=["Hosting/setup", "Domain registration", "Ongoing maintenance", "Content writing", "SEO", "Marketing", "Analytics setup", "Training", "Source files", "Nothing excluded"]
    ),
]

# Web domain decisions
WEB_DECISIONS = [
    Decision(
        id="web.page_count",
        label="Page Count",
        tier="domain",
        domain="web",
        keywords=["page", "pages", "screen", "screens", "view", "views", "section", "sections"],
        question="How many pages/screens and what should each do?",
        priority="Blocking",
        weight=9,
        activates_on=["website", "web app", "landing page", "web", "site", "homepage"],
        options=["1 page", "2-5 pages", "6-15 pages", "16+ pages", "Not sure"]
    ),
    Decision(
        id="web.features",
        label="Features",
        tier="domain",
        domain="web",
        keywords=["feature", "features", "functionality", "functionalities", "module", "modules",
                  "login", "signup", "register", "auth", "payment", "cart", "checkout", "search",
                  "filter", "dashboard", "admin", "cms", "blog", "newsletter", "contact", "form",
                  "chat", "notification", "analytics", "seo", "responsive", "mobile"],
        question="What specific features does the website need?",
        priority="Blocking",
        weight=9,
        activates_on=["website", "web app", "landing page", "web", "site", "homepage", "ecommerce", "store"],
        options=["Auth/Login", "Payments", "CMS/Blog", "Search/Filter", "Admin Dashboard", "Contact Form", "Newsletter", "Chat", "Analytics", "SEO", "Multilingual"]
    ),
    Decision(
        id="web.design_style",
        label="Design Style",
        tier="domain",
        domain="web",
        keywords=["design", "style", "look", "feel", "modern", "minimal", "clean", "bold", "colorful",
                  "dark", "light", "professional", "creative", "corporate", "startup", "elegant",
                  "simple", "complex", "animated", "interactive", "responsive", "mobile-first"],
        question="What design style? Share 2-3 reference sites.",
        priority="Important",
        weight=7,
        activates_on=["website", "web app", "landing page", "web", "site", "homepage", "design", "ui", "ux"],
        options=["Minimalist", "Bold/Colorful", "Corporate/Professional", "Creative/Artistic", "Dark Mode", "Share reference links"]
    ),
    Decision(
        id="web.tech_stack",
        label="Tech Stack",
        tier="domain",
        domain="web",
        keywords=["tech", "stack", "framework", "react", "vue", "angular", "next", "nuxt", "svelte",
                  "html", "css", "javascript", "typescript", "wordpress", "webflow", "shopify",
                  "backend", "node", "python", "django", "fastapi", "go", "rust", "database",
                  "postgres", "mysql", "mongo", "firebase", "supabase", "vercel", "netlify"],
        question="Any technology preferences or constraints?",
        priority="Nice to have",
        weight=5,
        activates_on=["website", "web app", "landing page", "web", "site", "homepage"],
        options=["React/Next.js", "Vue/Nuxt", "Vanilla JS", "WordPress", "Webflow", "No preference"]
    ),
]

# Vague terms that cap confidence at Unclear
VAGUE_TERMS = [
    VagueTerm(
        term="modern",
        kind="vague",
        decision_id="web.design_style",
        explanation="Subjective term - 'modern' means different things to different people",
        options=["Minimalist", "Bold/Colorful", "Corporate", "Share reference links"]
    ),
    VagueTerm(
        term="quickly",
        kind="vague",
        decision_id="core.deadline",
        explanation="Relative term - need a specific date or timeframe",
        options=["ASAP", "1 week", "2 weeks", "1 month", "Specific date"]
    ),
    VagueTerm(
        term="fast",
        kind="vague",
        decision_id="core.deadline",
        explanation="Relative term - need a specific date or timeframe",
        options=["ASAP", "1 week", "2 weeks", "1 month", "Specific date"]
    ),
    VagueTerm(
        term="soon",
        kind="vague",
        decision_id="core.deadline",
        explanation="Relative term - need a specific date or timeframe",
        options=["ASAP", "1 week", "2 weeks", "1 month", "Specific date"]
    ),
    VagueTerm(
        term="around",
        kind="vague",
        decision_id=None,
        explanation="Approximate - caps nearby decisions at Unclear",
        options=[]
    ),
    VagueTerm(
        term="about",
        kind="vague",
        decision_id=None,
        explanation="Approximate - caps nearby decisions at Unclear",
        options=[]
    ),
    VagueTerm(
        term="maybe",
        kind="hedge",
        decision_id=None,
        explanation="Hedge word - makes modality hypothetical",
        options=[]
    ),
    VagueTerm(
        term="perhaps",
        kind="hedge",
        decision_id=None,
        explanation="Hedge word - makes modality hypothetical",
        options=[]
    ),
    VagueTerm(
        term="shayad",
        kind="hedge",
        decision_id=None,
        explanation="Hedge word (Hindi) - makes modality hypothetical",
        options=[]
    ),
    VagueTerm(
        term="thoda",
        kind="vague",
        decision_id=None,
        explanation="Hinglish vague quantifier - 'a little', 'somewhat' - caps nearby decisions at Unclear",
        options=[]
    ),
    VagueTerm(
        term="zaroori",
        kind="vague",
        decision_id=None,
        explanation="Hinglish vague necessity - 'necessary', 'needed' - needs specifics",
        options=[]
    ),
    VagueTerm(
        term="kaafi",
        kind="vague",
        decision_id=None,
        explanation="Hinglish vague quantifier - 'enough', 'quite' - relative term, needs specifics",
        options=[]
    ),
    VagueTerm(
        term="bahut",
        kind="vague",
        decision_id=None,
        explanation="Hinglish vague intensifier - 'very', 'much' - relative term, needs specifics",
        options=[]
    ),
    VagueTerm(
        term="kam",
        kind="vague",
        decision_id=None,
        explanation="Hinglish vague quantifier - 'less', 'few' - relative term, needs specifics",
        options=[]
    ),
    VagueTerm(
        term="zyada",
        kind="vague",
        decision_id=None,
        explanation="Hinglish vague quantifier - 'more', 'many' - relative term, needs specifics",
        options=[]
    ),
    VagueTerm(
        term="chahiye",
        kind="hedge",
        decision_id=None,
        explanation="Hinglish hedge - 'should', 'need' - expresses preference not requirement",
        options=[]
    ),
    VagueTerm(
        term="maybe",
        kind="hedge",
        decision_id=None,
        explanation="Hedge word - makes modality hypothetical",
        options=[]
    ),
    VagueTerm(
        term="might",
        kind="hedge",
        decision_id=None,
        explanation="Hedge word - makes modality hypothetical",
        options=[]
    ),
    VagueTerm(
        term="could",
        kind="hedge",
        decision_id=None,
        explanation="Hedge word - makes modality hypothetical",
        options=[]
    ),
    VagueTerm(
        term="would be nice",
        kind="hedge",
        decision_id=None,
        explanation="Hedge phrase - makes modality optional/hypothetical",
        options=[]
    ),
    VagueTerm(
        term="nice to have",
        kind="hedge",
        decision_id=None,
        explanation="Hedge phrase - makes modality optional",
        options=[]
    ),
]

# Hidden scope triggers
HIDDEN_TRIGGERS = [
    HiddenTrigger(
        trigger="website",
        implications=["Responsive design", "Cross-browser testing", "Basic SEO setup", "Analytics setup"],
        question="Should the website include responsive design, cross-browser testing, basic SEO, and analytics setup?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="login",
        implications=["User registration", "Password reset", "Email verification", "Session management", "Auth UI"],
        question="Login implies auth system - do you need registration, password reset, email verification?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="signup",
        implications=["User registration", "Email verification", "Welcome flow", "Onboarding"],
        question="Signup implies registration flow - need email verification, welcome emails, onboarding?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="payment",
        implications=["Payment gateway integration", "PCI compliance", "Refund handling", "Invoice generation", "Webhooks"],
        question="Payments imply gateway setup, PCI compliance, refunds, invoices, webhooks - confirm scope?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="cart",
        implications=["Shopping cart", "Checkout flow", "Inventory management", "Order confirmation", "Email notifications"],
        question="Cart implies checkout, inventory, order emails - confirm all needed?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="admin",
        implications=["Admin dashboard", "Role-based access", "CRUD operations", "Audit logs", "User management"],
        question="Admin panel implies dashboard, RBAC, CRUD, audit logs, user management - confirm?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="dashboard",
        implications=["Data visualization", "Charts/Graphs", "Real-time updates", "Export functionality", "Filters"],
        question="Dashboard implies charts, real-time data, exports, filters - confirm scope?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="chat",
        implications=["Real-time messaging", "Message history", "Notifications", "File sharing", "Moderation tools"],
        question="Chat implies real-time infra, history, notifications, file sharing, moderation - confirm?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="notification",
        implications=["Push notifications", "Email notifications", "In-app notifications", "Preferences", "Templates"],
        question="Notifications imply push/email/in-app, preferences, templates - confirm all channels?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="search",
        implications=["Search indexing", "Filters/Facets", "Autocomplete", "Relevance tuning", "Analytics"],
        question="Search implies indexing, filters, autocomplete, relevance tuning - confirm scope?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="multilingual",
        implications=["i18n framework", "Translation management", "RTL support", "Locale detection", "SEO per locale"],
        question="Multilingual implies i18n, translations, RTL, locale detection, per-locale SEO - confirm?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="blog",
        implications=["CMS/Editor", "Categories/Tags", "SEO fields", "RSS feed", "Comments", "Author profiles"],
        question="Blog implies CMS, categories, SEO, RSS, comments, authors - confirm all needed?",
        domain="web"
    ),
    HiddenTrigger(
        trigger="cms",
        implications=["Content modeling", "Editor roles", "Workflow/Publishing", "Media library", "Versioning"],
        question="CMS implies content modeling, roles, workflow, media library, versioning - confirm?",
        domain="web"
    ),
]

# Ecommerce domain decisions
ECOMMERCE_DECISIONS = [
    Decision(
        id="payments",
        label="Payments",
        tier="domain",
        domain="ecommerce",
        keywords=["store", "shop", "sell", "cart", "checkout", "payment", "payments", "gateway"],
        question="How should customers pay for products?",
        priority="Blocking",
        weight=9,
        activates_on=["store", "shop", "sell", "cart", "checkout", "payment", "payments", "gateway", "ecommerce", "online store"],
        options=["Credit card", "PayPal", "Stripe", "Razorpay", "COD", "Other"]
    ),
    Decision(
        id="shipping",
        label="Shipping",
        tier="domain",
        domain="ecommerce",
        keywords=["store", "shop", "sell", "cart", "delivery", "shipping", "fulfillment"],
        question="How should shipping be handled?",
        priority="Blocking",
        weight=8,
        activates_on=["store", "shop", "sell", "cart", "delivery", "shipping", "ecommerce", "online store"],
        options=["Free shipping", "Flat rate", "Calculated shipping", "Other"]
    ),
    Decision(
        id="returns",
        label="Returns",
        tier="domain",
        domain="ecommerce",
        keywords=["store", "shop", "sell", "cart", "return", "refund", "exchange"],
        question="What is the return policy?",
        priority="Important",
        weight=7,
        activates_on=["store", "shop", "sell", "cart", "return", "refund", "ecommerce", "online store"],
        options=["30-day return policy", "14-day return policy", "No returns", "Other"]
    ),
    Decision(
        id="product_count",
        label="Product Count",
        tier="domain",
        domain="ecommerce",
        keywords=["store", "shop", "sell", "product", "catalog", "sku", "variant"],
        question="How many products will be sold?",
        priority="Important",
        weight=6,
        activates_on=["store", "shop", "sell", "product", "catalog", "ecommerce", "online store"],
        options=["1-10 products", "11-50 products", "51-100 products", "100+ products"]
    ),
]

# Combine all decisions
ALL_DECISIONS = UNIVERSAL_DECISIONS + WEB_DECISIONS + ECOMMERCE_DECISIONS

# Domain packs
DOMAIN_PACKS = {
    "web": WEB_DECISIONS,
    "ecommerce": ECOMMERCE_DECISIONS,
}

# Export all for easy import
__all__ = [
    "UNIVERSAL_DECISIONS",
    "WEB_DECISIONS",
    "ECOMMERCE_DECISIONS",
    "ALL_DECISIONS",
    "DOMAIN_PACKS",
    "VAGUE_TERMS",
    "HIDDEN_TRIGGERS",
]