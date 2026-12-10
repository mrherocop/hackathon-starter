/**
 * BriefReady Frontend - Main Entry Point
 * Uses textContent only, never innerHTML (security rule)
 */
const API_BASE = '/api'; // Will be proxied by dev server

// DOM Elements
const requestInput = document.getElementById('request-input');
const analyseBtn = document.getElementById('analyse-btn');
const domainWeb = document.getElementById('domain-web');
const aiOptIn = document.getElementById('ai-opt-in');
const resultsSection = document.getElementById('results');
const errorSection = document.getElementById('error');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');
const newAnalysisBtn = document.getElementById('new-analysis-btn');
const copyBriefBtn = document.getElementById('copy-brief-btn');
const engineBadge = document.getElementById('engine-badge');

// Tab elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanes = document.querySelectorAll('.tab-pane');

// Content containers
const pointsList = document.getElementById('points-list');
const questionsList = document.getElementById('questions-list');
const briefContent = document.getElementById('brief-content');
const hiddenList = document.getElementById('hidden-list');

// State
let currentResponse = null;
let sessionId = generateSessionId();

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    analyseBtn.addEventListener('click', handleAnalyse);
    retryBtn.addEventListener('click', () => {
        errorSection.style.display = 'none';
        requestInput.focus();
    });
    newAnalysisBtn.addEventListener('click', resetUI);
    copyBriefBtn.addEventListener('click', copyBrief);

    // Tab switching
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Enter to analyse (Ctrl+Enter)
    requestInput.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'Enter') {
            handleAnalyse();
        }
    });
});

function generateSessionId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

async function handleAnalyse() {
    const text = requestInput.value.trim();
    if (!text) {
        showError('Please enter a client request.');
        return;
    }

    setLoading(true);
    hideError();

    try {
        const response = await fetch(`${API_BASE}/analyse`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                text,
                session_id: sessionId,
                domain: domainWeb.checked ? 'web' : null,
                ai_opt_in: aiOptIn.checked
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || 'Analysis failed');
        }

        currentResponse = await response.json();
        renderResults(currentResponse);
        showResults();
    } catch (err) {
        showError(err.message || 'Failed to analyse request. Please try again.');
    } finally {
        setLoading(false);
    }
}

function setLoading(loading) {
    analyseBtn.disabled = loading;
    analyseBtn.textContent = loading ? 'Analysing...' : 'Analyse Request';
    requestInput.disabled = loading;
}

function showError(msg) {
    errorMessage.textContent = msg;
    errorSection.style.display = 'block';
    resultsSection.style.display = 'none';
}

function hideError() {
    errorSection.style.display = 'none';
}

function showResults() {
    resultsSection.style.display = 'block';
    errorSection.style.display = 'none';
}

function resetUI() {
    requestInput.value = '';
    requestInput.disabled = false;
    analyseBtn.disabled = false;
    analyseBtn.textContent = 'Analyse Request';
    resultsSection.style.display = 'none';
    errorSection.style.display = 'none';
    currentResponse = null;
    sessionId = generateSessionId();
    requestInput.focus();
}

function switchTab(tabName) {
    tabBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    tabPanes.forEach(pane => {
        pane.classList.toggle('active', pane.id === `tab-${tabName}`);
    });
}

function renderResults(response) {
    // Update engine badge
    engineBadge.textContent = response.meta.engine === 'rules+ai' ? 'Rules + AI' : 'Rules Engine';

    // Render points
    renderPoints(response.points);

    // Render questions
    renderQuestions(response.questions);

    // Render brief
    renderBrief(response.brief);

    // Render hidden scope
    renderHiddenScope(response.hidden_scope);
}

function renderPoints(points) {
    pointsList.innerHTML = '';

    if (points.length === 0) {
        pointsList.textContent = 'No points found.';
        return;
    }

    points.forEach(point => {
        const card = document.createElement('div');
        card.className = 'point-card';

        // Status badge class
        const statusClass = point.verification_status.toLowerCase().replace(' ', '-');

        card.innerHTML = `
            <div class="point-header">
                <span class="point-label">${escapeHtml(point.decision_id)}</span>
                <span class="point-status ${statusClass}">${escapeHtml(point.verification_status)}</span>
            </div>
            <div class="point-details">
                <div class="point-detail">
                    <span class="detail-label">Modality</span>
                    <span class="detail-value">${escapeHtml(point.modality)}</span>
                </div>
                <div class="point-detail">
                    <span class="detail-label">Negated</span>
                    <span class="detail-value">${point.negation_status ? 'Yes' : 'No'}</span>
                </div>
                <div class="point-detail">
                    <span class="detail-label">Confidence</span>
                    <span class="detail-value">${(point.confidence * 100).toFixed(0)}%</span>
                </div>
                <div class="point-detail">
                    <span class="detail-label">Source</span>
                    <span class="detail-value">${escapeHtml(point.source)}</span>
                </div>
            </div>
        `;

        if (point.exact_text_span) {
            const extractedDiv = document.createElement('div');
            extractedDiv.className = 'point-extracted';
            extractedDiv.textContent = `Span: "${escapeHtml(point.exact_text_span.text)}" [${point.exact_text_span.start}:${point.exact_text_span.end}]`;
            card.appendChild(extractedDiv);
        }

        if (point.note) {
            const noteDiv = document.createElement('div');
            noteDiv.className = 'point-note';
            noteDiv.textContent = point.note;
            card.appendChild(noteDiv);
        }

        pointsList.appendChild(card);
    });
}

function renderQuestions(questions) {
    questionsList.innerHTML = '';

    if (questions.length === 0) {
        questionsList.textContent = 'All clear! No questions needed.';
        return;
    }

    questions.forEach((q, idx) => {
        const card = document.createElement('div');
        card.className = `question-card ${q.priority.toLowerCase().replace(' ', '-')}`;

        const optionsHtml = q.options.length > 0
            ? `<div class="question-options">${q.options.map(opt => `<span class="question-option">${escapeHtml(opt)}</span>`).join('')}</div>`
            : '';

        card.innerHTML = `
            <div class="question-header">
                <span class="question-text">${idx + 1}. ${escapeHtml(q.text)}</span>
                <span class="question-priority ${q.priority.toLowerCase().replace(' ', '-')}">${escapeHtml(q.priority)}</span>
            </div>
            <div class="question-reason">${escapeHtml(q.reason)}</div>
            ${optionsHtml}
        `;

        questionsList.appendChild(card);
    });
}

function renderBrief(brief) {
    briefContent.innerHTML = '';

    // Fields
    brief.fields.forEach(field => {
        const fieldDiv = document.createElement('div');
        fieldDiv.className = `brief-field ${field.status === 'Confirmed' ? 'confirmed' : ''}`;

        const statusClass = field.status.toLowerCase().replace(' ', '-');

        fieldDiv.innerHTML = `
            <div class="brief-field-header">
                <span class="brief-field-label">${escapeHtml(field.label)}</span>
                <span class="brief-field-status ${statusClass}">${escapeHtml(field.status)}</span>
            </div>
            <div class="brief-field-value">${escapeHtml(field.value)}</div>
        `;

        briefContent.appendChild(fieldDiv);
    });

    // Checklist
    if (brief.checklist.length > 0) {
        const checklistDiv = document.createElement('div');
        checklistDiv.className = 'brief-checklist';
        checklistDiv.innerHTML = `
            <h3>Checklist (Confirmed)</h3>
            <div class="checklist-items">
                ${brief.checklist.map(item => `<div class="checklist-item">${escapeHtml(item)}</div>`).join('')}
            </div>
        `;
        briefContent.appendChild(checklistDiv);
    }
}

function renderHiddenScope(hiddenScope) {
    hiddenList.innerHTML = '';

    if (hiddenScope.length === 0) {
        hiddenList.textContent = 'No hidden scope detected.';
        return;
    }

    hiddenScope.forEach(item => {
        const card = document.createElement('div');
        card.className = 'hidden-card';

        const implicationsHtml = item.implications.map(imp =>
            `<span class="hidden-implication">${escapeHtml(imp)}</span>`
        ).join('');

        card.innerHTML = `
            <div class="hidden-trigger">${escapeHtml(item.trigger_span.text)}</div>
            <div class="hidden-question">${escapeHtml(item.question)}</div>
            <div class="hidden-implications">${implicationsHtml}</div>
        `;

        hiddenList.appendChild(card);
    });
}

function copyBrief() {
    if (!currentResponse) return;

    const brief = currentResponse.brief;
    let text = 'BRIEF\n=====\n\n';

    brief.fields.forEach(field => {
        text += `${field.label}: ${field.value} [${field.status}]\n`;
    });

    if (brief.checklist.length > 0) {
        text += '\nCHECKLIST\n=========\n';
        brief.checklist.forEach(item => {
            text += `✓ ${item}\n`;
        });
    }

    navigator.clipboard.writeText(text).then(() => {
        const originalText = copyBriefBtn.textContent;
        copyBriefBtn.textContent = 'Copied!';
        setTimeout(() => {
            copyBriefBtn.textContent = originalText;
        }, 2000);
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}