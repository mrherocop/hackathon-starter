/**
 * BriefReady - Frontend JavaScript
 * Vanilla ES modules, no bundler
 * Phase 2: AI integration, IndexedDB persistence, enhanced UI
 */

import { MergeUI } from "./merge.js";
import { BriefActions } from "./brief-actions.js";
import { ToneSelector } from "./tone-selector.js";

// API base URL
const API_BASE = "/api";
const MOCK_MODE = new URLSearchParams(window.location.search).has("mock");

// DOM Elements
const requestInput = document.getElementById("request-input");
const charCount = document.getElementById("char-count");
const analyseBtn = document.getElementById("analyse-btn");
const inputError = document.getElementById("input-error");
const aiToggle = document.getElementById("ai-toggle");
const aiToggleLabel = document.getElementById("ai-toggle-label");
const clearDataBtn = document.getElementById("clear-data-btn");
const trySampleBtn = document.getElementById("try-sample-btn");
const resultsSection = document.getElementById("results-section");
const newAnalysisBtn = document.getElementById("new-analysis-btn");
const maskedTextEl = document.getElementById("masked-text");
const pointsTableBody = document.querySelector("#points-table tbody");
const hiddenScopeList = document.getElementById("hidden-scope-list");
const questionsList = document.getElementById("questions-list");
const questionCount = document.getElementById("question-count");
const briefFields = document.getElementById("brief-fields");
const checklistItems = document.getElementById("checklist-items");
const statusLine = document.getElementById("status-line");

// Tab elements
const tabNav = document.getElementById("tab-nav");
const tabPanels = {
    points: document.getElementById("tab-points"),
    "hidden-scope": document.getElementById("tab-hidden-scope"),
    questions: document.getElementById("tab-questions"),
    brief: document.getElementById("tab-brief")
};

// Action buttons
const copyQuestionsBtn = document.getElementById("copy-questions-btn");
const copyBriefBtn = document.getElementById("copy-brief-btn");
const downloadBriefBtn = document.getElementById("download-brief-btn");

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
let highlightedSpan = null; // {decisionId, start, end} for bi-directional highlighting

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
            const data = {
                id: "latest",
                analysis,
                timestamp: Date.now(),
                sessionId: currentSessionId
            };
            const request = store.put(data);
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
    return "session-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9);
}

// Toast utility
const Toast = {
    show(message) {
        const toast = document.getElementById("toast");
        if (toast) {
            toast.textContent = message;
            toast.classList.remove("hidden");
            setTimeout(() => toast.classList.add("hidden"), 3000);
        }
    }
};

// State object for new modules
const appState = {
    domain: "web",
    points: [],
    questions: [],
    hiddenScope: [],
    brief: null,
    editedBriefFields: {},
    briefTone: "professional"
};

// Initialize
document.addEventListener("DOMContentLoaded", init);

async function init() {
    // Initialize new modules FIRST
    const mergeUI = new MergeUI({
        merge: callMergeAPI
    }, appState, {
        all: (state) => renderResults(state.currentResponse)
    });

    const briefActions = new BriefActions(appState, {
        brief: (state) => renderBrief(state.brief)
    }, Toast);

    const toneSelector = new ToneSelector(appState, {
        brief: (state) => renderBrief(state.brief)
    }, Toast);

    // Store references globally for access in event handlers
    window._mergeUI = mergeUI;
    window._briefActions = briefActions;
    window._toneSelector = toneSelector;
    window._appState = appState;

    // Load saved analysis from IndexedDB
    const saved = await loadAnalysisFromDB();
    if (saved && saved.analysis) {
        currentResponse = saved.analysis;
        currentSessionId = saved.sessionId || generateSessionId();
        updateAppStateFromResponse(currentResponse);
        renderResults(currentResponse);
        showResults();
        updateStatusLine(currentResponse.meta);
    }

    // Input validation
    requestInput.addEventListener("input", handleInputChange);

    // Analyse button
    analyseBtn.addEventListener("click", handleAnalyse);

    // New analysis button
    newAnalysisBtn.addEventListener("click", handleNewAnalysis);

    // Clear data button
    clearDataBtn.addEventListener("click", handleClearData);

    // Try sample button
    trySampleBtn.addEventListener("click", handleTrySample);

    // AI toggle
    aiToggle.addEventListener("change", handleAIToggle);

    // Tab navigation
    tabNav.addEventListener("click", handleTabClick);

    // Copy Questions button (Questions tab)
    copyQuestionsBtn.addEventListener("click", copyQuestions);
    // Copy/Download Brief buttons are handled by BriefActions module

    // AI Preview Modal
    aiPreviewClose.addEventListener("click", closeAIPreviewModal);
    aiPreviewCancel.addEventListener("click", closeAIPreviewModal);
    aiPreviewSend.addEventListener("click", sendToAIProvider);
    aiPreviewModal.addEventListener("click", (e) => {
        if (e.target === aiPreviewModal) closeAIPreviewModal();
    });

    // Masked text click handler for redaction and highlighting
    maskedTextEl.addEventListener("click", handleMaskedTextClick);

    // Brief field editable handler
    briefFields.addEventListener("input", handleBriefEdit);

    // Initial char count
    updateCharCount();

    // Check mock mode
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
    const text = requestInput.value.trim();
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
    setLoading(true);
    setInputError("");

    try {
        const response = await callAnalyseAPI(text, aiOptIn);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || `HTTP ${response.status}`);
        }

        currentResponse = data;
        await saveAnalysisToDB(data);
        renderResults(data);
        showResults();
        updateStatusLine(data.meta);
    } catch (error) {
        console.error("Analyse error:", error);
        setInputError(error.message || "Analysis failed. Please try again.");
        updateStatusLine({ engine: "rules", warnings: [error.message] });
    } finally {
        setLoading(false);
    }
}

async function callAnalyseAPI(text, useAI) {
    // Mock mode fallback
    if (MOCK_MODE) {
        const response = await fetch("/fixtures/analyse_example.json");
        return new Response(JSON.stringify(await response.json()), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        });
    }

    return fetch(`${API_BASE}/analyse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            text,
            session_id: currentSessionId,
            domain: "web",
            ai_opt_in: useAI,
        }),
    });
}

async function callAIPreviewAPI(text) {
    if (MOCK_MODE) {
        const response = await fetch("/mock/ai_preview_example.json");
        return new Response(JSON.stringify(await response.json()), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        });
    }

    const response = await fetch(`${API_BASE}/ai-preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            text,
            session_id: currentSessionId,
            domain: "web",
            ai_opt_in: true,
        }),
    });

    // If endpoint doesn't exist yet, fall back to local fixture
    if (response.status === 404) {
        console.warn("/api/ai-preview not found, using local fixture");
        const fixtureResponse = await fetch("/mock/ai_preview_example.json");
        return new Response(JSON.stringify(await fixtureResponse.json()), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        });
    }

    return response;
}

async function callMergeAPI(payload) {
    if (MOCK_MODE) {
        // For mock mode, just return current state with a note
        return {
            merged_points: appState.points,
            updated_questions: appState.questions,
            brief: appState.brief,
            answered_count: 0,
            total_questions: appState.questions.length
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

    // Add currentResponse to state for render function
    appState.currentResponse = data;
}

function setLoading(loading) {
    if (loading) {
        analyseBtn.classList.add("loading");
        analyseBtn.disabled = true;
        analyseBtn.textContent = "Analysing...";
    } else {
        analyseBtn.classList.remove("loading");
        analyseBtn.disabled = false;
        analyseBtn.textContent = "Analyse Request";
    }
}

function showResults() {
    requestInput.value = "";
    updateCharCount();
    validateInput();
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function handleNewAnalysis() {
    currentSessionId = generateSessionId();
    currentResponse = null;
    redactedWords.clear();
    highlightedSpan = null;
    resultsSection.classList.add("hidden");
    requestInput.focus();
}

function handleTrySample() {
    const sampleText = "Build a modern website quickly for my startup. Need it to look professional and load fast. Budget around $2000. Must have user login and payment integration. Email me at john@example.com when ready.";
    requestInput.value = sampleText;
    updateCharCount();
    validateInput();
    requestInput.focus();
    announce("Sample request loaded");
}

async function handleClearData() {
    if (confirm("Clear all saved data? This will remove the current analysis from your browser.")) {
        await clearAnalysisFromDB();
        handleNewAnalysis();
        statusLine.classList.add("hidden");
        announce("Data cleared");
    }
}

function handleAIToggle() {
    aiOptIn = aiToggle.checked;

    if (aiOptIn) {
        // Open AI preview modal
        openAIPreviewModal();
    } else {
        // Just update the analyse call to not use AI
        announce("AI enhanced analysis disabled");
    }
}

async function openAIPreviewModal() {
    const text = requestInput.value.trim();
    if (!text) {
        aiToggle.checked = false;
        return;
    }

    try {
        aiPreviewModal.showModal();
        aiPreviewMaskedText.textContent = "Loading preview...";
        aiPreviewRedactions.innerHTML = "";
        aiPreviewQuestions.innerHTML = "";

        const response = await callAIPreviewAPI(text);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || `HTTP ${response.status}`);
        }

        renderAIPreview(data);
    } catch (error) {
        console.error("AI preview error:", error);
        aiPreviewMaskedText.textContent = "Failed to load preview: " + error.message;
    }
}

function closeAIPreviewModal() {
    aiPreviewModal.close();
    aiToggle.checked = false;
    aiOptIn = false;
}

async function sendToAIProvider() {
    if (!currentResponse) {
        // Need to analyse first with AI
        closeAIPreviewModal();
        aiToggle.checked = true;
        aiOptIn = true;
        await handleAnalyse();
        return;
    }

    closeAIPreviewModal();
    // The analysis was already done with ai_opt_in=true in the preview
    // But we need to re-run with ai_opt_in=true if we haven't already
    await handleAnalyse();
}

function renderAIPreview(data) {
    // Masked text
    aiPreviewMaskedText.textContent = data.masked_text;

    // Redactions
    aiPreviewRedactions.innerHTML = "";
    if (data.redactions && data.redactions.length > 0) {
        for (const redaction of data.redactions) {
            const li = document.createElement("li");
            li.textContent = `${redaction.kind}: ${redaction.placeholder} (chars ${redaction.start}–${redaction.end})`;
            aiPreviewRedactions.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No PII detected";
        li.style.color = "var(--color-text-light)";
        li.style.fontStyle = "italic";
        aiPreviewRedactions.appendChild(li);
    }

    // Questions
    aiPreviewQuestions.innerHTML = "";
    if (data.questions && data.questions.length > 0) {
        for (const question of data.questions) {
            const li = document.createElement("li");
            const textDiv = document.createElement("div");
            textDiv.className = "question-text";
            textDiv.textContent = question.text;

            if (question.source === "ai") {
                const badge = document.createElement("span");
                badge.className = "ai-suggested-badge";
                badge.textContent = "AI-suggested";
                textDiv.appendChild(badge);
            }

            li.appendChild(textDiv);
            aiPreviewQuestions.appendChild(li);
        }
    }
}

function updateStatusLine(meta) {
    statusLine.innerHTML = "";
    statusLine.classList.remove("hidden");

    // Engine badge
    const engineBadge = document.createElement("span");
    engineBadge.className = "status-badge engine";
    engineBadge.textContent = meta.engine === "rules+ai" ? "AI Enhanced" : "Rules Only";
    statusLine.appendChild(engineBadge);

    // Warnings
    if (meta.warnings && meta.warnings.length > 0) {
        for (const warning of meta.warnings) {
            const warnBadge = document.createElement("span");
            warnBadge.className = "status-badge warning";
            warnBadge.textContent = warning;
            statusLine.appendChild(warnBadge);
        }
    }

    // AI unavailable notice
    if (meta.engine === "rules" && meta.warnings && meta.warnings.some(w => w.toLowerCase().includes("ai"))) {
        const aiBadge = document.createElement("span");
        aiBadge.className = "status-badge ai";
        aiBadge.textContent = "AI unavailable: rules only";
        statusLine.appendChild(aiBadge);
    }
}

// Tab handling
function handleTabClick(event) {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;

    const tabName = btn.dataset.tab;
    if (!tabName || tabName === activeTab) return;

    // Update button states
    tabNav.querySelectorAll(".tab-btn").forEach(b => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
    });
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");

    // Update panel visibility
    Object.keys(tabPanels).forEach(key => {
        const panel = tabPanels[key];
        if (key === tabName) {
            panel.hidden = false;
            panel.classList.add("active");
        } else {
            panel.hidden = true;
            panel.classList.remove("active");
        }
    });

    activeTab = tabName;
    announce(`Switched to ${tabName} tab`);
}

// Rendering functions
function renderResults(data) {
    renderMaskedText(data);
    renderPoints(data.points);
    renderHiddenScope(data.hidden_scope);
    renderQuestions(data.questions);
    renderBrief(data.brief);

    // Show merge section after successful analysis
    const mergeSection = document.getElementById("merge-section");
    if (mergeSection) {
        mergeSection.hidden = false;
    }

    // Update app state for new modules
    updateAppStateFromResponse(data);
}

function renderMaskedText(data) {
    let text = data.masked_text;
    const redactions = data.redactions || [];

    // Sort redactions by start position
    redactions.sort((a, b) => a.start - b.end);

    maskedTextEl.innerHTML = "";
    maskedTextEl.textContent = text;

    // Store redaction info for click handling
    maskedTextEl.dataset.redactions = JSON.stringify(redactions);
}

function handleMaskedTextClick(event) {
    const target = event.target;
    if (target === maskedTextEl) {
        // Clicked on the text area itself, find word at position
        const range = document.caretRangeFromPoint(event.clientX, event.clientY);
        if (range) {
            const textNode = range.startContainer;
            if (textNode.nodeType === Node.TEXT_NODE) {
                const text = textNode.textContent;
                const offset = range.startOffset;

                // Find word boundaries
                let start = offset;
                while (start > 0 && /\w/.test(text[start - 1])) start--;
                let end = offset;
                while (end < text.length && /\w/.test(text[end])) end++;

                if (start < end) {
                    const word = text.slice(start, end);
                    // Check if capitalized (first letter uppercase, rest lowercase or mixed)
                    if (/^[A-Z][a-zA-Z]*$/.test(word) && word.length > 2) {
                        toggleRedaction(word, textNode, start, end);
                    }
                }
            }
        }
    }
}

function toggleRedaction(word, textNode, start, end) {
    const fullText = maskedTextEl.textContent;
    const globalStart = getGlobalOffset(textNode, start);
    const globalEnd = getGlobalOffset(textNode, end);

    if (redactedWords.has(word)) {
        redactedWords.delete(word);
    } else {
        redactedWords.add(word);
    }

    // Re-render with redactions applied
    renderMaskedTextWithRedactions(fullText, redactedWords);
}

function getGlobalOffset(textNode, localOffset) {
    // Walk previous siblings to find global offset
    let offset = localOffset;
    let node = textNode.previousSibling;
    while (node) {
        if (node.nodeType === Node.TEXT_NODE) {
            offset += node.textContent.length;
        } else if (node.textContent) {
            offset += node.textContent.length;
        }
        node = node.previousSibling;
    }
    return offset;
}

function renderMaskedTextWithRedactions(text, redactedWordsSet) {
    // Clear and rebuild with redactions marked
    maskedTextEl.innerHTML = "";

    // Simple approach: split by word boundaries and wrap redacted words
    const words = text.split(/(\b\w+\b)/);
    const fragment = document.createDocumentFragment();

    for (const word of words) {
        if (redactedWordsSet.has(word) && /^[A-Z][a-zA-Z]*$/.test(word)) {
            const span = document.createElement("span");
            span.className = "redaction";
            span.textContent = "[REDACTED]";
            span.title = `Redacted: ${word}`;
            fragment.appendChild(span);
        } else {
            fragment.appendChild(document.createTextNode(word));
        }
    }

    maskedTextEl.appendChild(fragment);
}

// Highlight span in masked text (called when clicking a point)
function highlightSpanInMaskedText(start, end) {
    // Clear previous highlight
    clearHighlightInMaskedText();

    const text = maskedTextEl.textContent;
    if (start < 0 || end > text.length || start >= end) return;

    // Rebuild masked text with highlight
    maskedTextEl.innerHTML = "";

    const before = document.createTextNode(text.slice(0, start));
    const highlight = document.createElement("span");
    highlight.className = "highlighted";
    highlight.textContent = text.slice(start, end);
    const after = document.createTextNode(text.slice(end));

    maskedTextEl.appendChild(before);
    maskedTextEl.appendChild(highlight);
    maskedTextEl.appendChild(after);

    highlightedSpan = { start, end };

    // Scroll into view
    highlight.scrollIntoView({ behavior: "smooth", block: "center" });
}

function clearHighlightInMaskedText() {
    if (!highlightedSpan) return;

    const text = maskedTextEl.textContent;
    maskedTextEl.innerHTML = "";
    maskedTextEl.textContent = text;
    highlightedSpan = null;
}

// Click on masked text highlight -> find corresponding point
function handleMaskedTextHighlightClick(event) {
    // This would need more complex logic to map back to points
    // For now, clicking a highlighted word just removes the highlight
    clearHighlightInMaskedText();
}

function renderPoints(points) {
    pointsTableBody.innerHTML = "";

    const statusOrder = {
        "Confirmed": 0,
        "Unclear": 1,
        "Needs confirmation": 2,
        "Missing": 3,
    };

    const sortedPoints = [...points].sort((a, b) =>
        (statusOrder[a.verification_status] || 99) - (statusOrder[b.verification_status] || 99)
    );

    for (const point of sortedPoints) {
        const row = document.createElement("tr");
        row.dataset.decisionId = point.decision_id;

        // Make row clickable for highlighting
        row.style.cursor = "pointer";
        row.addEventListener("click", () => {
            if (point.exact_text_span) {
                highlightSpanInMaskedText(point.exact_text_span.start, point.exact_text_span.end);
                // Also switch to points tab if not active
                if (activeTab !== "points") {
                    const tabBtn = tabNav.querySelector('[data-tab="points"]');
                    if (tabBtn) tabBtn.click();
                }
            } else {
                announce(`No source text for ${point.decision_id}`);
            }
        });

        // Decision ID
        const decisionCell = document.createElement("td");
        decisionCell.textContent = point.decision_id;
        decisionCell.style.fontFamily = "var(--font-mono)";
        decisionCell.style.fontSize = "var(--font-size-xs)";
        row.appendChild(decisionCell);

        // Status badge
        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");
        statusBadge.className = `status-badge status-${point.verification_status.toLowerCase().replace(" ", "-")}`;
        statusBadge.textContent = point.verification_status;
        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        // Extracted value
        const valueCell = document.createElement("td");
        valueCell.textContent = point.extracted_value || "—";
        if (point.extracted_value) {
            valueCell.style.fontFamily = "var(--font-mono)";
            valueCell.style.fontSize = "var(--font-size-xs)";
        } else {
            valueCell.style.color = "var(--color-text-light)";
        }
        row.appendChild(valueCell);

        // Source text span
        const sourceCell = document.createElement("td");
        if (point.exact_text_span) {
            const span = document.createElement("span");
            span.className = "source-span";
            span.textContent = point.exact_text_span.text;
            sourceCell.appendChild(span);
        } else {
            sourceCell.textContent = "—";
            sourceCell.style.color = "var(--color-text-light)";
        }
        row.appendChild(sourceCell);

        // Note
        const noteCell = document.createElement("td");
        noteCell.textContent = point.note || "—";
        noteCell.style.fontSize = "var(--font-size-sm)";
        noteCell.style.color = "var(--color-text-muted)";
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
    hiddenScopeList.innerHTML = "";

    for (const item of hiddenScope) {
        const li = document.createElement("li");

        const triggerDiv = document.createElement("div");
        triggerDiv.className = "hidden-scope-trigger";
        // Highlight the trigger text
        const triggerText = document.createTextNode(`Trigger: "`);
        triggerDiv.appendChild(triggerText);
        const highlight = document.createElement("span");
        highlight.className = "source-highlight";
        highlight.textContent = item.trigger_span.text;
        triggerDiv.appendChild(highlight);
        triggerDiv.appendChild(document.createTextNode(`"`));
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

        hiddenScopeList.appendChild(li);
    }
}

function renderQuestions(questions) {
    questionsList.innerHTML = "";

    if (questions.length === 0) {
        questionCount.textContent = "No questions";
        return;
    }

    questionCount.textContent = `${questions.length} question${questions.length !== 1 ? "s" : ""}`;

    for (const question of questions) {
        const li = document.createElement("li");
        li.className = "question";
        li.dataset.decisionId = question.decision_id;

        const textDiv = document.createElement("div");
        textDiv.className = "question-text";
        textDiv.textContent = question.text;

        if (question.source === "ai") {
            const badge = document.createElement("span");
            badge.className = "ai-suggested-badge";
            badge.textContent = "AI-suggested";
            textDiv.appendChild(badge);
        }

        // N/A dismiss button
        const naBtn = document.createElement("button");
        naBtn.className = "question-na-btn";
        naBtn.textContent = "N/A";
        naBtn.setAttribute("aria-label", `Dismiss question about ${question.decision_id}`);
        naBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            li.classList.add("dismissed");
            naBtn.disabled = true;
            naBtn.textContent = "Dismissed";
            announce("Question dismissed");
        });
        textDiv.appendChild(naBtn);

        li.appendChild(textDiv);

        const reasonDiv = document.createElement("div");
        reasonDiv.className = "question-reason";
        reasonDiv.textContent = question.reason;
        li.appendChild(reasonDiv);

        if (question.options && question.options.length > 0) {
            const optionsDiv = document.createElement("div");
            optionsDiv.className = "question-options";
            for (const option of question.options) {
                const optionSpan = document.createElement("span");
                optionSpan.className = "question-option";
                optionSpan.textContent = option;
                optionsDiv.appendChild(optionSpan);
            }
            li.appendChild(optionsDiv);
        }

        questionsList.appendChild(li);
    }
}

function renderBrief(brief) {
    if (!brief) {
        briefFields.innerHTML = "";
        checklistItems.innerHTML = "";
        return;
    }

    briefFields.innerHTML = "";
    checklistItems.innerHTML = "";

    const statusOrder = {
        "Confirmed": 0,
        "Unclear": 1,
        "Needs confirmation": 2,
        "Missing": 3,
    };

    const sortedFields = [...brief.fields].sort((a, b) =>
        (statusOrder[a.status] || 99) - (statusOrder[b.status] || 99)
    );

    // Get current tone from tone selector
    const tone = window._toneSelector?.getTone?.() || "professional";

    for (const field of sortedFields) {
        const dt = document.createElement("dt");
        dt.textContent = window._toneSelector?.getFieldLabel?.(field.decision_id) || field.label;
        briefFields.appendChild(dt);

        const dd = document.createElement("dd");
        dd.className = `brief-field status-${field.status.toLowerCase().replace(" ", "-")}`;
        dd.setAttribute("data-field", field.decision_id);
        dd.setAttribute("data-editable", field.status !== "Confirmed" ? "true" : "false");

        // Format value based on tone
        const formattedValue = window._toneSelector?.formatValue?.(field.decision_id, field.value) || field.value;
        dd.textContent = formattedValue;

        // Show user-edit badge if field was edited
        if (appState.editedBriefFields[field.decision_id]) {
            dd.classList.add("user-edited");
            const badge = document.createElement("span");
            badge.className = "user-edit-badge";
            badge.textContent = "user edit";
            dd.appendChild(badge);
        }

        // Make editable for non-Confirmed fields (handled by BriefActions via click)
        if (field.status !== "Confirmed") {
            dd.setAttribute("data-decision-id", field.decision_id);
            dd.setAttribute("data-original-value", field.value);
        }

        briefFields.appendChild(dd);
    }

    // Checklist
    if (brief.checklist && brief.checklist.length > 0) {
        for (const item of brief.checklist) {
            const li = document.createElement("li");
            li.textContent = item;
            checklistItems.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No confirmed items yet";
        li.style.color = "var(--color-text-light)";
        li.style.fontStyle = "italic";
        checklistItems.appendChild(li);
    }
}

function handleBriefEdit(event) {
    const dd = event.target.closest("dd[contenteditable]");
    if (dd) {
        dd.classList.add("user-edit");
    }
}

function handleBriefFieldBlur(event) {
    const dd = event.target;
    const newValue = dd.textContent.trim();
    const originalValue = dd.dataset.originalValue;
    const decisionId = dd.dataset.decisionId;

    if (newValue !== originalValue && newValue !== "") {
        dd.classList.add("user-edit");
        // Update the current response
        if (currentResponse && currentResponse.brief && currentResponse.brief.fields) {
            const field = currentResponse.brief.fields.find(f => f.decision_id === decisionId);
            if (field) {
                field.value = newValue;
                field.status = "Needs confirmation";
                field.userEdited = true;
            }
        }
        announce(`Brief field updated: ${dd.previousElementSibling?.textContent || decisionId}`);
    }
}

function handleBriefFieldKeydown(event) {
    if (event.key === "Enter") {
        event.preventDefault();
        event.target.blur();
    }
}

// Copy/Download functions
function copyQuestions() {
    if (!currentResponse || !currentResponse.questions) return;

    const lines = currentResponse.questions.map((q, i) =>
        `${i + 1}. ${q.text}\n   Reason: ${q.reason}\n   Priority: ${q.priority}`
    );
    const text = lines.join("\n\n");

    navigator.clipboard.writeText(text).then(() => {
        announce("Questions copied to clipboard");
    }).catch(() => {
        announce("Failed to copy questions");
    });
}

function copyBrief() {
    if (!currentResponse || !currentResponse.brief) return;

    const fields = currentResponse.brief.fields.map(f =>
        `${f.label}: ${f.value} (${f.status})`
    ).join("\n");

    const checklist = currentResponse.brief.checklist.map(c => `- ${c}`).join("\n");

    const text = `DRAFT BRIEF\n${"=".repeat(40)}\n\n${fields}\n\nConfirmed Checklist:\n${checklist}`;

    navigator.clipboard.writeText(text).then(() => {
        announce("Brief copied to clipboard");
    }).catch(() => {
        announce("Failed to copy brief");
    });
}

function downloadBrief() {
    if (!currentResponse || !currentResponse.brief) return;

    const fields = currentResponse.brief.fields.map(f =>
        `- **${f.label}**: ${f.value} (${f.status})`
    ).join("\n");

    const checklist = currentResponse.brief.checklist.map(c => `- [x] ${c}`).join("\n");

    const meta = currentResponse.meta || {};
    const date = new Date().toISOString().split("T")[0];

    const markdown = `# Project Brief\n\n**Generated:** ${date}\n**Engine:** ${meta.engine || "rules"}\n${meta.warnings && meta.warnings.length > 0 ? `**Warnings:** ${meta.warnings.join(", ")}\n` : ""}\n## Details\n\n${fields}\n\n## Confirmed Checklist\n\n${checklist}`;

    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `brief-${date}.md`;
    a.click();
    URL.revokeObjectURL(url);
    announce("Brief downloaded as Markdown");
}

// Accessibility: announce to screen readers
function announce(message) {
    const liveRegion = document.createElement("div");
    liveRegion.setAttribute("role", "status");
    liveRegion.setAttribute("aria-live", "polite");
    liveRegion.className = "visually-hidden";
    liveRegion.textContent = message;
    document.body.appendChild(liveRegion);
    setTimeout(() => liveRegion.remove(), 1000);
}

// Initialize on DOM ready
document.addEventListener("DOMContentLoaded", init);