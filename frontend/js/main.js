/**
 * BriefReady - Frontend JavaScript
 * Vanilla ES modules, textContent-only DOM rendering
 */

import { MergeUI } from "./merge.js";
import { BriefActions } from "./brief-actions.js";
import { ToneSelector } from "./tone-selector.js";

const API_BASE = "/api";
const MOCK_MODE = new URLSearchParams(window.location.search).has("mock");

const SAMPLES = [
    "Build a modern website quickly for my startup. Need it to look professional and load fast. Budget around $2000. Must have user login and payment integration. Email me at john@example.com when ready.",
    "We need an online store for 50 products with shopping cart, Stripe checkout, and shipping calculator. Should be simple and affordable, maybe done soon. Call +1-555-234-5678.",
    "One-page website chahiye shayad next week tak, budget around 15000 INR. Keep it clean and mobile friendly."
];
let sampleIndex = 0;

// DOM Elements
const inputSection = document.getElementById("input-section");
const domainSelect = document.getElementById("domain-select");
const requestInput = document.getElementById("request-input");
const charCount = document.getElementById("char-count");
const analyseBtn = document.getElementById("analyse-btn");
const inputError = document.getElementById("input-error");
const aiToggle = document.getElementById("ai-toggle");
const aiToggleLabel = document.getElementById("ai-toggle-label");
const clearDataBtn = document.getElementById("clear-data-btn");
const trySampleBtn = document.getElementById("try-sample-btn");
const resultsSection = document.getElementById("results-section");
const detectedDomainsEl = document.getElementById("detected-domains");
const newAnalysisBtn = document.getElementById("new-analysis-btn");
const redactionsSummaryEl = document.getElementById("redactions-summary");
const maskedTextEl = document.getElementById("masked-text");
const pointsTableBody = document.querySelector("#points-table tbody");
const hiddenScopeList = document.getElementById("hidden-scope-list");
const questionsList = document.getElementById("questions-list");
const questionCount = document.getElementById("question-count");
const questionToneSelect = document.getElementById("question-tone-select");
const briefFields = document.getElementById("brief-fields");
const checklistItems = document.getElementById("checklist-items");
const changeLogSection = document.getElementById("change-log-section");
const changeLogList = document.getElementById("change-log-list");
const statusLine = document.getElementById("status-line");

// Tab elements
const tabNav = document.getElementById("tab-nav");
const tabPanels = {
    points: document.getElementById("tab-points"),
    "hidden-scope": document.getElementById("tab-hidden-scope"),
    questions: document.getElementById("tab-questions"),
    brief: document.getElementById("tab-brief"),
};

// Action buttons
const copyQuestionsBtn = document.getElementById("copy-questions-btn");

// AI Preview Modal Elements
const aiPreviewModal = document.getElementById("ai-preview-modal");
const aiPreviewClose = document.getElementById("ai-preview-close");
const aiPreviewCancel = document.getElementById("ai-preview-cancel");
const aiPreviewSend = document.getElementById("ai-preview-send");
const aiPreviewMaskedText = document.getElementById("ai-preview-masked-text");
const aiPreviewRedactions = document.getElementById("ai-preview-redactions");
const aiPreviewQuestions = document.getElementById("ai-preview-questions");

// State
let currentSessionId = generateSessionId();
let currentResponse = null;
let aiOptIn = false;
let redactedWords = new Set();
let activeTab = "points";
let selectedDecisionId = null;
let dismissedQuestions = new Set();
let selectedQuestionOptions = {};
let hiddenScopeDecisions = {};

// IndexedDB setup
const DB_NAME = "BriefReady";
const DB_VERSION = 1;
const STORE_NAME = "analyses";

async function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: "id" });
            }
        };
    });
}

async function saveAnalysisToDB(analysis) {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const request = store.put({
                id: "latest",
                analysis,
                timestamp: Date.now(),
                sessionId: currentSessionId,
            });
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.warn("IndexedDB save failed:", error);
        return false;
    }
}

async function loadAnalysisFromDB() {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readonly");
            const store = tx.objectStore(STORE_NAME);
            const request = store.get("latest");
            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.warn("IndexedDB load failed:", error);
        return null;
    }
}

async function clearAnalysisFromDB() {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const request = store.delete("latest");
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.warn("IndexedDB clear failed:", error);
        return false;
    }
}

function generateSessionId() {
    return "session-" + Date.now() + "-" + Math.random().toString(36).slice(2, 11);
}

const Toast = {
    show(message) {
        const toast = document.getElementById("toast");
        if (toast) {
            toast.textContent = message;
            toast.classList.remove("hidden");
            clearTimeout(toast._timer);
            toast._timer = setTimeout(() => toast.classList.add("hidden"), 3000);
        }
    },
};

const appState = {
    domain: null,
    points: [],
    questions: [],
    hiddenScope: [],
    brief: null,
    editedBriefFields: {},
    editedBriefLabels: {},
    changeLog: [],
    briefTone: "professional",
    currentResponse: null,
};

async function init() {
    const mergeUI = new MergeUI(
        { merge: callMergeAPI },
        appState,
        {
            all: (state) => {
                currentResponse = state.currentResponse;
                saveAnalysisToDB(currentResponse);
                renderResults(currentResponse);
            },
        }
    );

    const briefActions = new BriefActions(
        appState,
        {
            brief: (state) => {
                renderBrief(state.brief);
                renderChangeLog(state.changeLog);
            },
            onStateChange: () => {
                if (currentResponse) saveAnalysisToDB(currentResponse);
            },
        },
        Toast
    );

    const toneSelector = new ToneSelector(
        appState,
        { brief: (state) => renderBrief(state.brief) },
        Toast
    );

    window._mergeUI = mergeUI;
    window._briefActions = briefActions;
    window._toneSelector = toneSelector;
    window._appState = appState;

    const saved = await loadAnalysisFromDB();
    if (saved && saved.analysis) {
        currentResponse = saved.analysis;
        currentSessionId = saved.sessionId || generateSessionId();
        updateAppStateFromResponse(currentResponse);
        renderResults(currentResponse);
        showResults();
        updateStatusLine(currentResponse.meta || { engine: "rules", warnings: [] });
    }

    requestInput.addEventListener("input", handleInputChange);
    domainSelect?.addEventListener("change", () => {
        appState.domain = domainSelect.value || null;
    });
    analyseBtn.addEventListener("click", handleAnalyse);
    newAnalysisBtn.addEventListener("click", handleNewAnalysis);
    clearDataBtn.addEventListener("click", handleClearData);
    trySampleBtn.addEventListener("click", handleTrySample);
    aiToggle.addEventListener("change", handleAIToggle);
    tabNav.addEventListener("click", handleTabClick);
    copyQuestionsBtn.addEventListener("click", copyQuestions);

    aiPreviewClose.addEventListener("click", closeAIPreviewModal);
    aiPreviewCancel.addEventListener("click", closeAIPreviewModal);
    aiPreviewSend.addEventListener("click", sendToAIProvider);
    aiPreviewModal.addEventListener("click", (e) => {
        if (e.target === aiPreviewModal) closeAIPreviewModal();
    });

    maskedTextEl.addEventListener("click", handleMaskedTextClick);
    updateCharCount();

    if (MOCK_MODE) {
        aiToggle.disabled = true;
        aiToggleLabel.title = "Mock mode: AI toggle disabled";
    }
}

function handleInputChange() {
    updateCharCount();
    validateInput();
}

function updateCharCount() {
    const length = requestInput.value.length;
    charCount.textContent = `${length} / 5000 characters`;
    charCount.classList.remove("warning", "error");
    if (length > 4500) charCount.classList.add("warning");
    if (length > 5000) charCount.classList.add("error");
}

function validateInput() {
    const length = requestInput.value.length;
    if (length === 0) {
        setInputError("");
        analyseBtn.disabled = true;
        return false;
    }
    if (length > 5000) {
        setInputError("Request text exceeds 5000 character limit");
        analyseBtn.disabled = true;
        return false;
    }
    setInputError("");
    analyseBtn.disabled = false;
    return true;
}

function setInputError(message) {
    if (message) {
        inputError.textContent = message;
        inputError.classList.remove("hidden");
    } else {
        inputError.classList.add("hidden");
    }
}

async function handleAnalyse() {
    if (!validateInput()) return;

    const text = requestInput.value.trim();
    const selectedDomain = domainSelect?.value || null;
    appState.domain = selectedDomain;
    setLoading(true);
    setInputError("");

    try {
        const response = await callAnalyseAPI(text, aiOptIn, selectedDomain);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || `HTTP ${response.status}`);
        }

        currentResponse = data;
        redactedWords.clear();
        selectedDecisionId = null;
        dismissedQuestions.clear();
        selectedQuestionOptions = {};
        hiddenScopeDecisions = {};
        appState.editedBriefFields = {};
        appState.editedBriefLabels = {};
        appState.changeLog = [];

        updateAppStateFromResponse(data);
        await saveAnalysisToDB(data);
        renderResults(data);
        showResults();
        updateStatusLine(data.meta || { engine: "rules", warnings: [] });
    } catch (error) {
        console.error("Analyse error:", error);
        setInputError(error.message || "Analysis failed. Please try again.");
        updateStatusLine({ engine: "rules", warnings: [error.message] });
    } finally {
        setLoading(false);
    }
}

async function callAnalyseAPI(text, useAI, domain) {
    if (MOCK_MODE) {
        const response = await fetch("/fixtures/analyse_example.json");
        return new Response(JSON.stringify(await response.json()), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }

    return fetch(`${API_BASE}/analyse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            text,
            session_id: currentSessionId,
            domain: domain || null,
            ai_opt_in: useAI,
        }),
    });
}

function buildLocalPreview(text) {
    const redactions = [];
    const masked = text
        .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m, idx) => {
            redactions.push({ kind: "email", placeholder: "[EMAIL_1]", start: idx, end: idx + 9 });
            return "[EMAIL_1]";
        })
        .replace(/\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, (m, idx) => {
            redactions.push({ kind: "phone", placeholder: "[PHONE_1]", start: idx, end: idx + 9 });
            return "[PHONE_1]";
        });

    return {
        masked_text: masked,
        redactions,
        questions: currentResponse?.questions || [],
    };
}

async function callAIPreviewAPI(text) {
    if (MOCK_MODE) {
        const response = await fetch("/mock/ai_preview_example.json");
        return new Response(JSON.stringify(await response.json()), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }

    try {
        const response = await fetch(`${API_BASE}/ai-preview`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                text,
                session_id: currentSessionId,
                domain: domainSelect?.value || null,
                ai_opt_in: true,
            }),
        });

        if (!response.ok) {
            return new Response(JSON.stringify(buildLocalPreview(text)), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            });
        }
        return response;
    } catch {
        return new Response(JSON.stringify(buildLocalPreview(text)), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }
}

async function callMergeAPI(payload) {
    if (MOCK_MODE) {
        const replyLower = payload.reply_text.toLowerCase();
        const updatedPoints = (appState.points || []).map((p) => {
            if (p.decision_id === "core.budget" && /\$|\bbudget\b|\d+k/i.test(replyLower)) {
                return { ...p, verification_status: "Confirmed", extracted_value: payload.reply_text.slice(0, 40), source: "reply", note: "Updated from client reply" };
            }
            if (p.decision_id === "core.deadline" && /week|month|day|date/i.test(replyLower)) {
                return { ...p, verification_status: "Confirmed", extracted_value: payload.reply_text.slice(0, 40), source: "reply", note: "Updated from client reply" };
            }
            return p;
        });
        const answeredCount = updatedPoints.filter((p) => p.source === "reply" && p.verification_status === "Confirmed").length;
        const confirmedIds = new Set(updatedPoints.filter((p) => p.verification_status === "Confirmed").map((p) => p.decision_id));
        const updatedQuestions = (appState.questions || []).filter((q) => !confirmedIds.has(q.decision_id));
        const updatedFields = (appState.brief?.fields || []).map((f) => {
            const match = updatedPoints.find((p) => p.decision_id === f.decision_id);
            if (match && match.verification_status === "Confirmed") {
                return { ...f, value: match.extracted_value || f.value, status: "Confirmed" };
            }
            return f;
        });
        const updatedChecklist = updatedFields.filter((f) => f.status === "Confirmed").map((f) => `${f.label}: ${f.value}`);
        return {
            merged_points: updatedPoints,
            updated_questions: updatedQuestions,
            brief: { fields: updatedFields, checklist: updatedChecklist },
            answered_count: answeredCount,
            total_questions: (appState.questions || []).length,
        };
    }

    const response = await fetch(`${API_BASE}/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || `HTTP ${response.status}`);
    }

    return response.json();
}

function updateAppStateFromResponse(data) {
    if (!data) return;
    appState.points = data.points || [];
    appState.questions = data.questions || [];
    appState.hiddenScope = data.hidden_scope || [];
    appState.brief = data.brief || null;
    appState.currentResponse = data;
}

function setLoading(loading) {
    if (loading) {
        analyseBtn.classList.add("loading");
        analyseBtn.disabled = true;
        analyseBtn.textContent = "Analysing...";
    } else {
        analyseBtn.classList.remove("loading");
        analyseBtn.disabled = requestInput.value.length === 0 || requestInput.value.length > 5000;
        analyseBtn.textContent = "Analyse request";
    }
}

function showResults() {
    inputSection?.classList.add("compact");
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function handleNewAnalysis() {
    currentSessionId = generateSessionId();
    currentResponse = null;
    redactedWords.clear();
    selectedDecisionId = null;
    dismissedQuestions.clear();
    selectedQuestionOptions = {};
    hiddenScopeDecisions = {};
    appState.editedBriefFields = {};
    appState.editedBriefLabels = {};
    appState.changeLog = [];
    inputSection?.classList.remove("compact");
    resultsSection.classList.add("hidden");
    requestInput.focus();
}

function handleTrySample() {
    requestInput.value = SAMPLES[sampleIndex % SAMPLES.length];
    sampleIndex += 1;
    updateCharCount();
    validateInput();
    requestInput.focus();
    announce("Sample request loaded");
}

async function handleClearData() {
    if (confirm("Clear all saved data? This will remove the current analysis from your browser.")) {
        await clearAnalysisFromDB();
        requestInput.value = "";
        updateCharCount();
        validateInput();
        handleNewAnalysis();
        statusLine.classList.add("hidden");
        announce("Data cleared");
        Toast.show("Saved data cleared");
    }
}

function handleAIToggle() {
    aiOptIn = aiToggle.checked;
    if (aiOptIn) {
        openAIPreviewModal();
    } else {
        announce("AI enhanced analysis disabled");
    }
}

async function openAIPreviewModal() {
    const text = requestInput.value.trim() || currentResponse?.masked_text || "";
    if (!text) {
        aiToggle.checked = false;
        aiOptIn = false;
        Toast.show("Paste a request first to preview AI data");
        return;
    }

    try {
        aiPreviewModal.showModal();
        aiPreviewMaskedText.textContent = "Loading preview...";
        aiPreviewRedactions.textContent = "";
        aiPreviewQuestions.textContent = "";

        const response = await callAIPreviewAPI(text);
        const data = await response.json();
        renderAIPreview(data, text);
    } catch (error) {
        console.error("AI preview error:", error);
        aiPreviewMaskedText.textContent = "Failed to load preview: " + error.message;
    }
}

function closeAIPreviewModal() {
    if (aiPreviewModal.open) aiPreviewModal.close();
    aiToggle.checked = false;
    aiOptIn = false;
}

async function sendToAIProvider() {
    if (aiPreviewModal.open) aiPreviewModal.close();
    aiToggle.checked = true;
    aiOptIn = true;
    if (requestInput.value.trim()) {
        await handleAnalyse();
    } else {
        Toast.show("Paste or edit request text to re-analyse with AI");
    }
}

function renderAIPreview(data, fallbackText) {
    aiPreviewMaskedText.textContent = data.masked_text || currentResponse?.masked_text || fallbackText;

    aiPreviewRedactions.textContent = "";
    const redactions = data.redactions || currentResponse?.redactions || [];
    if (redactions.length > 0) {
        for (const r of redactions) {
            const li = document.createElement("li");
            li.textContent = `${r.kind}: ${r.placeholder} (chars ${r.start}–${r.end})`;
            aiPreviewRedactions.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No PII detected";
        aiPreviewRedactions.appendChild(li);
    }

    aiPreviewQuestions.textContent = "";
    const qs = data.questions || currentResponse?.questions || [];
    if (qs.length > 0) {
        for (const q of qs) {
            const li = document.createElement("li");
            const div = document.createElement("div");
            div.className = "question-text";
            div.textContent = q.text;
            if (q.source === "ai") {
                const badge = document.createElement("span");
                badge.className = "ai-suggested-badge";
                badge.textContent = "AI-suggested";
                div.appendChild(badge);
            }
            li.appendChild(div);
            aiPreviewQuestions.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No pending questions — AI will review extracted decisions.";
        aiPreviewQuestions.appendChild(li);
    }
}

function updateStatusLine(meta) {
    statusLine.textContent = "";
    statusLine.classList.remove("hidden");

    const engineBadge = document.createElement("span");
    engineBadge.className = meta.engine === "rules+ai" ? "status-badge ai" : "status-badge engine";
    engineBadge.textContent = meta.engine === "rules+ai"
        ? `Analysed with: rules + AI${meta.ai_model ? ` (${meta.ai_model})` : ""}`
        : "Analysed with: rules only";
    statusLine.appendChild(engineBadge);

    if (meta.warnings && meta.warnings.length > 0) {
        for (const warning of meta.warnings) {
            const warnBadge = document.createElement("span");
            warnBadge.className = "status-badge warning";
            warnBadge.textContent = warning;
            statusLine.appendChild(warnBadge);
        }
    }
}

function handleTabClick(event) {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    const tabName = btn.dataset.tab;
    if (!tabName || tabName === activeTab) return;
    switchTab(tabName);
}

function switchTab(tabName) {
    tabNav.querySelectorAll(".tab-btn").forEach((b) => {
        const isTarget = b.dataset.tab === tabName;
        b.classList.toggle("active", isTarget);
        b.setAttribute("aria-selected", isTarget ? "true" : "false");
    });

    Object.keys(tabPanels).forEach((key) => {
        const panel = tabPanels[key];
        const isTarget = key === tabName;
        panel.hidden = !isTarget;
        panel.classList.toggle("active", isTarget);
    });

    activeTab = tabName;
    announce(`Switched to ${tabName} tab`);
}

function renderResults(data) {
    if (!data) return;
    renderDetectedDomains(data.detected_domains || []);
    renderRedactionsSummary(data.redactions || []);
    renderMaskedText(data);
    renderPoints(data.points || [], data.brief?.fields || []);
    renderHiddenScope(data.hidden_scope || []);
    renderQuestions(data.questions || []);
    renderBrief(data.brief || null);
    renderChangeLog(appState.changeLog);

    const mergeSection = document.getElementById("merge-section");
    if (mergeSection) mergeSection.hidden = false;

    updateAppStateFromResponse(data);
}

function renderDetectedDomains(domains) {
    if (!detectedDomainsEl) return;
    detectedDomainsEl.textContent = "";
    for (const dom of domains) {
        const chip = document.createElement("span");
        chip.className = "domain-chip";
        chip.textContent = `Domain: ${dom}`;
        detectedDomainsEl.appendChild(chip);
    }
}

function renderRedactionsSummary(redactions) {
    if (!redactionsSummaryEl) return;
    redactionsSummaryEl.textContent = "";
    if (!redactions || redactions.length === 0) {
        const pill = document.createElement("span");
        pill.className = "redaction-pill";
        pill.textContent = "PII check: none detected";
        redactionsSummaryEl.appendChild(pill);
        return;
    }
    for (const r of redactions) {
        const pill = document.createElement("span");
        pill.className = "redaction-pill";
        pill.textContent = `${r.kind}: ${r.placeholder}`;
        redactionsSummaryEl.appendChild(pill);
    }
}

function renderMaskedText(data) {
    const text = data.masked_text || "";
    const spans = (data.points || [])
        .filter((p) => p.exact_text_span && p.exact_text_span.start < p.exact_text_span.end)
        .map((p) => ({
            decisionId: p.decision_id,
            start: p.exact_text_span.start,
            end: p.exact_text_span.end,
        }))
        .sort((a, b) => a.start - b.start);

    maskedTextEl.textContent = "";

    // Build non-overlapping segments for highlights
    const nonOverlapping = [];
    let cursor = 0;
    for (const s of spans) {
        if (s.start >= cursor && s.end <= text.length) {
            nonOverlapping.push(s);
            cursor = s.end;
        }
    }

    const fragment = document.createDocumentFragment();
    let pos = 0;
    for (const s of nonOverlapping) {
        if (s.start > pos) {
            appendTextWithRedactions(fragment, text.slice(pos, s.start));
        }
        const mark = document.createElement("mark");
        mark.className = s.decisionId === selectedDecisionId ? "highlight active" : "highlight";
        mark.dataset.decisionId = s.decisionId;
        mark.textContent = text.slice(s.start, s.end);
        fragment.appendChild(mark);
        pos = s.end;
    }
    if (pos < text.length) {
        appendTextWithRedactions(fragment, text.slice(pos));
    }

    maskedTextEl.appendChild(fragment);
}

function appendTextWithRedactions(parent, segment) {
    const parts = segment.split(/(\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\]|\b\w+\b)/);
    for (const part of parts) {
        if (!part) continue;
        if (/^\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\]$/.test(part)) {
            const span = document.createElement("span");
            span.className = "redaction";
            span.textContent = part;
            parent.appendChild(span);
        } else if (redactedWords.has(part)) {
            const span = document.createElement("span");
            span.className = "redaction";
            span.textContent = "[REDACTED]";
            span.title = `Click to restore: ${part}`;
            span.dataset.originalWord = part;
            parent.appendChild(span);
        } else {
            parent.appendChild(document.createTextNode(part));
        }
    }
}

function handleMaskedTextClick(event) {
    const mark = event.target.closest("mark.highlight");
    if (mark) {
        const decisionId = mark.dataset.decisionId;
        selectPointRow(decisionId);
        return;
    }

    const redactedSpan = event.target.closest("span.redaction[data-original-word]");
    if (redactedSpan) {
        redactedWords.delete(redactedSpan.dataset.originalWord);
        renderMaskedText(currentResponse);
        return;
    }

    const range = document.caretRangeFromPoint
        ? document.caretRangeFromPoint(event.clientX, event.clientY)
        : null;
    if (range && range.startContainer.nodeType === Node.TEXT_NODE) {
        const text = range.startContainer.textContent;
        const offset = range.startOffset;
        let start = offset;
        while (start > 0 && /\w/.test(text[start - 1])) start--;
        let end = offset;
        while (end < text.length && /\w/.test(text[end])) end++;

        if (start < end) {
            const word = text.slice(start, end);
            if (/^[A-Z][a-zA-Z]*$/.test(word) && word.length > 2) {
                redactedWords.add(word);
                renderMaskedText(currentResponse);
                announce(`Redacted ${word}`);
            }
        }
    }
}

function selectPointRow(decisionId) {
    selectedDecisionId = decisionId;
    if (activeTab !== "points") {
        switchTab("points");
    }
    renderMaskedText(currentResponse);
    pointsTableBody.querySelectorAll("tr").forEach((tr) => {
        const isSel = tr.dataset.decisionId === decisionId;
        tr.classList.toggle("selected", isSel);
        if (isSel) tr.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    const activeMark = maskedTextEl.querySelector("mark.highlight.active");
    if (activeMark) {
        activeMark.scrollIntoView({ behavior: "smooth", block: "center" });
    }
}

function formatDecisionLabel(decisionId, fieldLabelMap) {
    if (fieldLabelMap.has(decisionId)) return fieldLabelMap.get(decisionId);
    return decisionId.split(".").pop().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderPoints(points, briefFieldsList) {
    pointsTableBody.textContent = "";
    const fieldLabelMap = new Map((briefFieldsList || []).map((f) => [f.decision_id, f.label]));

    const statusOrder = { "Confirmed": 0, "Unclear": 1, "Needs confirmation": 2, "Missing": 3 };
    const sortedPoints = [...points].sort(
        (a, b) => (statusOrder[a.verification_status] ?? 99) - (statusOrder[b.verification_status] ?? 99)
    );

    for (const point of sortedPoints) {
        const row = document.createElement("tr");
        row.dataset.decisionId = point.decision_id;
        row.tabIndex = 0;
        if (point.decision_id === selectedDecisionId) row.classList.add("selected");

        const handleSelect = () => {
            if (point.exact_text_span) {
                selectPointRow(point.decision_id);
            } else {
                selectedDecisionId = point.decision_id;
                renderPoints(points, briefFieldsList);
                announce(`No source quote for ${point.decision_id}`);
            }
        };
        row.addEventListener("click", handleSelect);
        row.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleSelect();
            }
        });

        const decisionCell = document.createElement("td");
        decisionCell.textContent = formatDecisionLabel(point.decision_id, fieldLabelMap);
        row.appendChild(decisionCell);

        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");
        statusBadge.className = `status-badge status-${point.verification_status.toLowerCase().replace(/\s+/g, "-")}`;
        statusBadge.textContent = point.verification_status;
        statusCell.appendChild(statusBadge);
        if (point.source === "reply" || point.source === "client_response") {
            const ansBadge = document.createElement("span");
            ansBadge.className = "client-answer-badge";
            ansBadge.textContent = "Client answer";
            statusCell.appendChild(ansBadge);
        }
        row.appendChild(statusCell);

        const valueCell = document.createElement("td");
        valueCell.textContent = point.extracted_value || "—";
        if (point.modality && point.modality !== "none") {
            const modTag = document.createElement("span");
            modTag.className = "modality-tag";
            modTag.textContent = point.modality;
            valueCell.appendChild(modTag);
        }
        row.appendChild(valueCell);

        const sourceCell = document.createElement("td");
        if (point.exact_text_span) {
            const span = document.createElement("span");
            span.className = "source-span";
            span.textContent = point.exact_text_span.text;
            sourceCell.appendChild(span);
        } else {
            sourceCell.textContent = "—";
        }
        row.appendChild(sourceCell);

        const noteCell = document.createElement("td");
        noteCell.textContent = point.note || "—";
        row.appendChild(noteCell);

        pointsTableBody.appendChild(row);
    }
}

function renderHiddenScope(hiddenScope) {
    const hiddenScopeCard = document.getElementById("hidden-scope-card");
    if (!hiddenScope || hiddenScope.length === 0) {
        hiddenScopeCard.classList.add("hidden");
        return;
    }

    hiddenScopeCard.classList.remove("hidden");
    hiddenScopeList.textContent = "";

    hiddenScope.forEach((item, index) => {
        const li = document.createElement("li");

        const triggerDiv = document.createElement("div");
        triggerDiv.className = "hidden-scope-trigger";
        triggerDiv.appendChild(document.createTextNode('Trigger: "'));
        const highlight = document.createElement("span");
        highlight.className = "source-highlight";
        highlight.textContent = item.trigger_span.text;
        triggerDiv.appendChild(highlight);
        triggerDiv.appendChild(document.createTextNode('"'));
        li.appendChild(triggerDiv);

        if (item.implications && item.implications.length > 0) {
            const implUl = document.createElement("ul");
            implUl.className = "hidden-scope-implications";
            for (const impl of item.implications) {
                const implLi = document.createElement("li");
                implLi.textContent = impl;
                implUl.appendChild(implLi);
            }
            li.appendChild(implUl);
        }

        const questionDiv = document.createElement("div");
        questionDiv.className = "hidden-scope-question";
        questionDiv.textContent = item.question;
        li.appendChild(questionDiv);

        const actionsDiv = document.createElement("div");
        actionsDiv.className = "hidden-scope-actions";

        const decision = hiddenScopeDecisions[index];
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = decision === "added" ? "btn btn-primary" : "btn btn-secondary";
        addBtn.textContent = decision === "added" ? "Added to questions" : "Ask client";
        addBtn.disabled = decision === "added";
        addBtn.addEventListener("click", () => {
            hiddenScopeDecisions[index] = "added";
            const exists = (appState.questions || []).some((q) => q.text === item.question);
            if (!exists) {
                appState.questions.push({
                    decision_id: `scope.${item.trigger_span.text.toLowerCase().replace(/\W+/g, "_")}`,
                    text: item.question,
                    priority: "Important",
                    reason: `Asked because "${item.trigger_span.text}" implies ${(item.implications || []).join(", ")}.`,
                    options: ["Include all", "Exclude for now", "Discuss in detail"],
                    source: "rules",
                });
                if (currentResponse) currentResponse.questions = appState.questions;
                renderQuestions(appState.questions);
            }
            renderHiddenScope(hiddenScope);
            Toast.show("Added to client questions");
        });

        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "btn btn-secondary";
        skipBtn.textContent = decision === "skipped" ? "Dismissed" : "Not needed";
        skipBtn.disabled = decision === "skipped";
        skipBtn.addEventListener("click", () => {
            hiddenScopeDecisions[index] = "skipped";
            renderHiddenScope(hiddenScope);
            Toast.show("Implied work marked not needed");
        });

        actionsDiv.appendChild(addBtn);
        actionsDiv.appendChild(skipBtn);
        li.appendChild(actionsDiv);

        hiddenScopeList.appendChild(li);
    });
}

function renderQuestions(questions) {
    questionsList.textContent = "";
    const activeQs = (questions || []).filter((q) => !dismissedQuestions.has(q.decision_id));

    if (!questions || questions.length === 0) {
        questionCount.textContent = "No questions";
        return;
    }

    questionCount.textContent = `${activeQs.length} active of ${questions.length} question${questions.length !== 1 ? "s" : ""}`;

    for (const question of questions) {
        const li = document.createElement("li");
        const isDismissed = dismissedQuestions.has(question.decision_id);
        li.className = isDismissed ? "question dismissed" : "question";
        li.dataset.decisionId = question.decision_id;

        const headerDiv = document.createElement("div");
        headerDiv.className = "question-header";

        const metaDiv = document.createElement("div");
        metaDiv.className = "question-meta";

        const prioritySlug = (question.priority || "Important").toLowerCase().replace(/\s+/g, "-");
        const priorityBadge = document.createElement("span");
        priorityBadge.className = `priority-badge priority-${prioritySlug}`;
        priorityBadge.textContent = question.priority || "Important";
        metaDiv.appendChild(priorityBadge);

        if (question.source === "ai") {
            const aiBadge = document.createElement("span");
            aiBadge.className = "ai-suggested-badge";
            aiBadge.textContent = "AI-suggested";
            metaDiv.appendChild(aiBadge);
        }

        headerDiv.appendChild(metaDiv);

        const naBtn = document.createElement("button");
        naBtn.type = "button";
        naBtn.className = "question-na-btn";
        naBtn.textContent = isDismissed ? "Restore" : "N/A";
        naBtn.setAttribute("aria-label", `${isDismissed ? "Restore" : "Dismiss"} question about ${question.decision_id}`);
        naBtn.addEventListener("click", () => {
            if (dismissedQuestions.has(question.decision_id)) {
                dismissedQuestions.delete(question.decision_id);
            } else {
                dismissedQuestions.add(question.decision_id);
            }
            renderQuestions(questions);
        });
        headerDiv.appendChild(naBtn);
        li.appendChild(headerDiv);

        const textDiv = document.createElement("div");
        textDiv.className = "question-text";
        textDiv.textContent = question.text;
        li.appendChild(textDiv);

        const reasonDiv = document.createElement("div");
        reasonDiv.className = "question-reason";
        reasonDiv.textContent = question.reason;
        li.appendChild(reasonDiv);

        if (question.options && question.options.length > 0) {
            const optionsDiv = document.createElement("div");
            optionsDiv.className = "question-options";
            for (const option of question.options) {
                const optionBtn = document.createElement("button");
                optionBtn.type = "button";
                const isSelected = selectedQuestionOptions[question.decision_id] === option;
                optionBtn.className = isSelected ? "question-option selected" : "question-option";
                optionBtn.textContent = option;
                optionBtn.addEventListener("click", () => resolveVagueOption(question, option));
                optionsDiv.appendChild(optionBtn);
            }
            li.appendChild(optionsDiv);
        }

        questionsList.appendChild(li);
    }
}

function resolveVagueOption(question, option) {
    selectedQuestionOptions[question.decision_id] = option;
    appState.editedBriefFields[question.decision_id] = option;

    const field = appState.brief?.fields?.find((f) => f.decision_id === question.decision_id);
    if (field) {
        const oldVal = field.value;
        const oldStatus = field.status;
        field.value = option;
        field.status = "Needs confirmation";
        appState.changeLog.unshift({
            label: field.label,
            oldStatus,
            newStatus: "Resolved (tentative)",
            oldValue: oldVal,
            newValue: option,
            source: "Quick option",
        });
    }

    renderQuestions(appState.questions);
    renderBrief(appState.brief);
    renderChangeLog(appState.changeLog);
    if (currentResponse) saveAnalysisToDB(currentResponse);
    Toast.show(`Selected "${option}" for ${field?.label || question.decision_id}`);
}

function renderBrief(brief) {
    if (!brief) {
        briefFields.textContent = "";
        checklistItems.textContent = "";
        return;
    }

    briefFields.textContent = "";
    checklistItems.textContent = "";

    const statusOrder = { "Confirmed": 0, "Unclear": 1, "Needs confirmation": 2, "Missing": 3 };
    const sortedFields = [...(brief.fields || [])].sort(
        (a, b) => (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99)
    );

    for (const field of sortedFields) {
        const dt = document.createElement("dt");
        dt.className = "brief-field-label";
        dt.dataset.field = field.decision_id;
        const customLabel = appState.editedBriefLabels[field.decision_id];
        dt.textContent = customLabel || window._toneSelector?.getFieldLabel?.(field.decision_id, field.label) || field.label;
        briefFields.appendChild(dt);

        const dd = document.createElement("dd");
        const editedVal = appState.editedBriefFields[field.decision_id];
        const effectiveValue = editedVal ?? field.value;
        const statusSlug = field.status.toLowerCase().replace(/\s+/g, "-");

        dd.className = `brief-field status-${statusSlug}`;
        dd.dataset.field = field.decision_id;
        dd.dataset.rawValue = effectiveValue;
        dd.dataset.editable = "true";

        const formattedValue = editedVal
            ? editedVal
            : (window._toneSelector?.formatValue?.(field.decision_id, effectiveValue, field.status) || effectiveValue);
        dd.textContent = formattedValue;

        if (editedVal) {
            dd.classList.add("user-edited");
            const badge = document.createElement("span");
            badge.className = "user-edit-badge";
            badge.textContent = "edited";
            dd.appendChild(badge);
        }

        briefFields.appendChild(dd);
    }

    if (brief.checklist && brief.checklist.length > 0) {
        for (const item of brief.checklist) {
            const li = document.createElement("li");
            li.textContent = item;
            checklistItems.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No confirmed items yet";
        checklistItems.appendChild(li);
    }
}

function renderChangeLog(entries) {
    if (!changeLogSection || !changeLogList) return;
    changeLogList.textContent = "";
    if (!entries || entries.length === 0) {
        changeLogSection.classList.add("hidden");
        return;
    }
    changeLogSection.classList.remove("hidden");
    for (const entry of entries) {
        const li = document.createElement("li");
        li.className = "change-log-item";
        li.textContent = `${entry.label}: ${entry.oldValue} (${entry.oldStatus}) -> ${entry.newValue} (${entry.newStatus}) [${entry.source}]`;
        changeLogList.appendChild(li);
    }
}

function copyQuestions() {
    const questions = (appState.questions || []).filter((q) => !dismissedQuestions.has(q.decision_id));
    if (questions.length === 0) {
        Toast.show("No active questions to copy");
        return;
    }

    const tone = questionToneSelect?.value || "email";
    let text = "";

    if (tone === "email") {
        const body = questions.map((q, i) => `${i + 1}. [${q.priority}] ${q.text}\n   (${q.reason})`).join("\n\n");
        text = `Hi,\n\nThanks for sharing your project details. Before I prepare the final plan, could you clarify these points?\n\n${body}\n\nBest regards`;
    } else if (tone === "chat") {
        const body = questions.map((q, i) => `${i + 1}) ${q.text} [${q.priority}]`).join("\n");
        text = `Quick questions before we start:\n${body}`;
    } else {
        text = questions.map((q) => `- ${q.text}`).join("\n");
    }

    navigator.clipboard.writeText(text).then(() => {
        Toast.show(`Questions copied (${tone} format)`);
        announce("Questions copied to clipboard");
    }).catch(() => {
        Toast.show("Failed to copy questions");
    });
}

function announce(message) {
    const liveRegion = document.createElement("div");
    liveRegion.setAttribute("role", "status");
    liveRegion.setAttribute("aria-live", "polite");
    liveRegion.className = "visually-hidden";
    liveRegion.textContent = message;
    document.body.appendChild(liveRegion);
    setTimeout(() => liveRegion.remove(), 1000);
}

document.addEventListener("DOMContentLoaded", init);
