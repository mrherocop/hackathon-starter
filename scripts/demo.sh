#!/bin/bash
# Full demo script - run from repo root

set -e

echo "╔══════════════════════════════════════════════════════════════════════╗"
echo "║           BriefReady - Full Demo Flow                               ║"
echo "╚══════════════════════════════════════════════════════════════════════╝"
echo

# Check backend running
if ! curl -s http://localhost:8000/api/health > /dev/null; then
    echo "❌ Backend not running. Start with:"
    echo "   uvicorn app.main:app --reload --app-dir backend"
    exit 1
fi

echo "✅ Backend healthy"
echo

# Demo 1: Web SaaS
echo "📋 Demo 1: Web SaaS Dashboard"
echo "────────────────────────────────────────"
curl -s -X POST http://localhost:8000/api/analyse \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Build a modern SaaS dashboard with user auth, subscription billing, and admin panel. Need it in 3 months, budget around $25k.",
    "session_id": "demo-web-1",
    "domain": "web",
    "ai_opt_in": false
  }' | jq '{engine: .meta.engine, domains: .detected_domains, points: .points | length, questions: .questions | length, brief_fields: .brief.fields | length}'

echo
echo "📝 Client Reply Merge"
echo "────────────────────────────────────────"
curl -s -X POST http://localhost:8000/api/merge \
  -H "Content-Type: application/json" \
  -d '{
    "reply_text": "Actually timeline is 4 months, budget is $30k fixed. We need Stripe for payments and want React + Node.js stack.",
    "domain": "web",
    "previous_points": [],
    "questions": []
  }' | jq '{answered: .answered_count, total: .total_questions, brief_fields: .brief.fields | length}'

echo
echo "🛍️  Demo 2: Ecommerce Store"
echo "────────────────────────────────────────"
curl -s -X POST http://localhost:8000/api/analyse \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Build an online fashion store with product variants, size charts, wishlist, and COD payment. 2 months, ~$15k.",
    "session_id": "demo-ecom-2",
    "domain": "ecommerce",
    "ai_opt_in": false
  }' | jq '{engine: .meta.engine, domains: .detected_domains, points: .points | length, questions: .questions | length}'

echo
echo "🇮🇳 Demo 3: Hinglish Support"
echo "────────────────────────────────────────"
curl -s -X POST http://localhost:8000/api/analyse \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Mujhe ek website chahiye jisme payment gateway ho, thoda budget kam rakhna hai, jaldi deliver karo",
    "session_id": "demo-hinglish-3",
    "domain": "web",
    "ai_opt_in": false
  }' | jq '{engine: .meta.engine, domains: .detected_domains, warnings: .meta.warnings, points: .points | length}'

echo
echo "🤖 Demo 4: AI Enhancement (requires API key)"
echo "────────────────────────────────────────"
curl -s -X POST http://localhost:8000/api/analyse \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Need a marketplace app with chat, reviews, and escrow payments. 6 months.",
    "session_id": "demo-ai-4",
    "domain": "web",
    "ai_opt_in": true
  }' | jq '{engine: .meta.engine, ai_model: .meta.ai_model, ai_latency_ms: .meta.ai_latency_ms, points: .points | length}'

echo
echo "╔══════════════════════════════════════════════════════════════════════╗"
echo "║  ✅ All demos complete! Open frontend at http://localhost:3000      ║"
echo "╚══════════════════════════════════════════════════════════════════════╝"