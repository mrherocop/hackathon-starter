/**
 * BriefReady - Frontend JavaScript
 * Vanilla ES modules, textContent-only DOM rendering
 */

import { MergeUI } from "./merge.js";
import { BriefActions } from "./brief-actions.js";
import { ToneSelector } from "./tone-selector.js";

const API_BASE = "/api";
const MOCK_MODE = new URLSearchParams(window.location.search).has("mock");
const REQUEST_TIMEOUT_MS = 45000;
const MAX_INPUT_CHARS = 5000;
const INITIAL_QUESTIONS_CAP = 7;

const GOLDEN_SAMPLE = "Build a modern website quickly.";

const PRESET_SAMPLES = {
    hedged: "Maybe we need a simple website, around 5 pages, budget roughly $1500, ideally done soon. Contact john@example.com.",
    negated: "Build a 5-page portfolio website in 3 weeks for $2000. Must have contact form, no login, no payments, and no admin dashboard.",
    ecommerce: "We need an online store for 50 products with shopping cart, Stripe checkout, and shipping calculator. Should be simple and affordable, maybe done soon. Call +1-555-234-5678.",
    hinglish: "One-page website chahiye shayad next week tak, budget around 15000 INR. Keep it clean and mobile friendly. UPI test@okaxis.",
};

const VAGUE_TERMS = [
    {
        term: "modern",
        kind: "vague",
        decision_id: "web.design_style",
        explanation: "'Modern' means different things to different people — could mean clean, trendy, minimal, or just 'not old'.",
        options: ["Clean & minimal", "Trendy/Current", "Bold typography", "Lots of whitespace", "Dark mode"],
    },
    {
        term: "clean",
        kind: "vague",
        decision_id: "web.design_style",
        explanation: "'Clean' is subjective — could mean minimal, uncluttered, well-organized, or lots of whitespace.",
        options: ["Minimal elements", "Lots of whitespace", "Clear hierarchy", "Simple navigation"],
    },
    {
        term: "simple",
        kind: "vague",
        decision_id: "core.scope_boundary",
        explanation: "'Simple' often hides complexity — a 'simple' website might still need auth, CMS, or payments.",
        options: ["Few pages", "No custom backend", "Standard components only", "No integrations"],
    },
    {
        term: "quickly",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "'Quickly' is relative — could mean days, weeks, or before an upcoming launch event.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "fast",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "Similar to 'quickly' — needs a concrete target date or performance target.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "asap",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "ASAP = As Soon As Possible, but without a date it is not actionable for scheduling.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "urgent",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "'Urgent' signals priority but not a specific deadline.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "soon",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "'Soon' is vague — define the target date.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "affordable",
        kind: "vague",
        decision_id: "core.budget",
        explanation: "'Affordable' varies wildly by client — always ask for a concrete number range.",
        options: ["Under $500", "$500-$1,000", "$1,000-$3,000", "$3,000-$5,000", "Flexible"],
    },
    {
        term: "cheap",
        kind: "vague",
        decision_id: "core.budget",
        explanation: "'Cheap' is subjective and often signals mismatched budget expectations.",
        options: ["Under $500", "$500-$1,000", "MVP scope only", "Need to discuss"],
    },
    {
        term: "reasonable",
        kind: "vague",
        decision_id: "core.budget",
        explanation: "'Reasonable' means different things to different people — ask for a range.",
        options: ["Market rate", "Under $3,000", "$3,000-$10,000", "Flexible"],
    },
    {
        term: "maybe",
        kind: "hedge",
        decision_id: null,
        explanation: "'Maybe' indicates uncertainty — the requirement is not firm.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "might",
        kind: "hedge",
        decision_id: null,
        explanation: "'Might' indicates possibility, not commitment.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "could",
        kind: "hedge",
        decision_id: null,
        explanation: "'Could' indicates possibility, not a firm requirement.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "should",
        kind: "hedge",
        decision_id: null,
        explanation: "'Should' is a recommendation, not a hard requirement.",
        options: ["Yes, required", "Nice to have", "Decide later", "Only if feasible"],
    },
    {
        term: "would like",
        kind: "hedge",
        decision_id: null,
        explanation: "'Would like' expresses desire, not a committed requirement.",
        options: ["Yes, include it", "Nice to have", "Decide later", "Only if budget allows"],
    },
    {
        term: "prefer",
        kind: "hedge",
        decision_id: null,
        explanation: "'Prefer' indicates preference, not a hard constraint.",
        options: ["Must have", "Strong preference", "Nice to have", "Flexible"],
    },
    {
        term: "ideally",
        kind: "hedge",
        decision_id: null,
        explanation: "'Ideally' describes the best case, not a firm requirement.",
        options: ["Must have", "Strong preference", "Nice to have", "Flexible"],
    },
    {
        term: "around",
        kind: "hedge",
        decision_id: null,
        explanation: "'Around' indicates approximation — ask for exact values or bounds.",
        options: ["Exact value needed", "Range is fine", "+/-10% tolerance", "+/-20% tolerance"],
    },
    {
        term: "approximately",
        kind: "hedge",
        decision_id: null,
        explanation: "'Approximately' indicates approximation — ask for exact values.",
        options: ["Exact value needed", "Range is fine", "+/-10% tolerance", "+/-20% tolerance"],
    },
    {
        term: "roughly",
        kind: "hedge",
        decision_id: null,
        explanation: "'Roughly' indicates approximation — ask for exact values.",
        options: ["Exact value needed", "Range is fine", "+/-10% tolerance", "+/-20% tolerance"],
    },
    {
        term: "shayad",
        kind: "hedge",
        decision_id: null,
        explanation: "Hindi/Urdu for 'maybe' — indicates uncertainty.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "kaafi",
        kind: "vague",
        decision_id: null,
        explanation: "Hindi/Urdu for 'enough/quite' — vague degree modifier.",
        options: ["Define exact scope", "Moderate amount", "Sufficient for MVP", "Flexible"],
    },
    {
        term: "thoda",
        kind: "vague",
        decision_id: null,
        explanation: "Hindi/Urdu for 'a little/some' — vague quantity.",
        options: ["Define exact amount", "Small scope", "Minimal viable", "Flexible"],
    },
    {
        term: "zaroori",
        kind: "vague",
        decision_id: null,
        explanation: "Hindi/Urdu for 'necessary/important' — needs specifics on what is required.",
        options: ["Must have", "High priority", "Core feature", "Define specifics"],
    },
];

const VAGUE_TERM_MAP = new Map(VAGUE_TERMS.map((item) => [item.term.toLowerCase(), item]));

const STATUS_SYMBOLS = {
    Confirmed: "✓",
    Unclear: "?",
    Missing: "—",
    "Needs confirmation": "!",
};

// DOM Elements
const inputSection = document.getElementById("input-section");
const domainSelect = document.getElementById("domain-select");
const requestInput = document.getElementById("request-input");
const charCount = document.getElementById("char-count");
const editRequestBtn = document.getElementById("edit-request-btn");
const analyseBtn = document.getElementById("analyse-btn");
const inputError = document.getElementById("input-error");
const aiToggle = document.getElementById("ai-toggle");
const aiToggleText = document.getElementById("ai-toggle-text");
const clearDataBtn = document.getElementById("clear-data-btn");
const trySampleBtn = document.getElementById("try-sample-btn");
const offlineBanner = document.getElementById("offline-banner");
const resultsSection = document.getElementById("results-section");
const detectedDomainsEl = document.getElementById("detected-domains");
const newAnalysisBtn = document.getElementById("new-analysis-btn");
const redactionsSummaryEl = document.getElementById("redactions-summary");
const maskedTextEl = document.getElementById("masked-text");
const vagueExplainerEl = document.getElementById("vague-explainer");
const pointsSummaryEl = document.getElementById("points-summary");
const pointsTableBody = document.querySelector("#points-table tbody");
const hiddenScopeList = document.getElementById("hidden-scope-list");
const hiddenScopeTabBtn = document.getElementById("tab-hidden-scope-btn");
const questionsTabBtn = document.getElementById("tab-questions-btn");
const questionsList = document.getElementById("questions-list");
const questionCount = document.getElementById("question-count");
const undoNaBtn = document.getElementById("undo-na-btn");
const questionToneSelect = document.getElementById("question-tone-select");
const copyQuestionsBtn = document.getElementById("copy-questions-btn");
const briefGeneratedDateEl = document.getElementById("brief-generated-date");
const briefFields = document.getElementById("brief-fields");
const checklistItems = document.getElementById("checklist-items");
const changeLogSection = document.getElementById("change-log-section");
const changeLogList = document.getElementById("change-log-list");
const statusLine = document.getElementById("status-line");

// Tab elements
const tabNav = document.getElementById("tab-nav");
const tabListEl = document.querySelector(".tab-list") || tabNav;
const tabPanels = {
    points: document.getElementById("tab-points"),
    "hidden-scope": document.getElementById("tab-hidden-scope"),
    questions: document.getElementById("tab-questions"),
    brief: document.getElementById("tab-brief"),
};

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
let aiOptIn = true;
let isAnalysing = false;
let activeTab = "points";
let activePointFilter = "all";
let selectedDecisionId = null;
let editingPointId = null;
let dismissedQuestions = new Set();
let questionUndoStack = [];
let selectedQuestionOptions = {};
let hiddenScopeDecisions = {};
let activeVagueTermKey = null;
let toneSelectorInstance = null;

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
    if (!analysis) return false;
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const request = store.put({
                id: "latest",
                analysis,
                domain: appState.domain || null,
                selectedDomain: domainSelect?.value || "",
                editedBriefFields: appState.editedBriefFields || {},
                editedBriefLabels: appState.editedBriefLabels || {},
                editedPoints: appState.editedPoints || {},
                changeLog: appState.changeLog || [],
                briefTone: appState.briefTone || "professional",
                generatedDate: appState.generatedDate || null,
                dismissedQuestions: Array.from(dismissedQuestions),
                questionUndoStack: [...questionUndoStack],
                hiddenScopeDecisions: { ...hiddenScopeDecisions },
                selectedQuestionOptions: { ...selectedQuestionOptions },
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
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return `session-${crypto.randomUUID()}`;
    }
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        return `session-${hex}`;
    }
    return `session-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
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
    editedPoints: {},
    changeLog: [],
    briefTone: "professional",
    generatedDate: null,
    dismissedQuestions,
    currentResponse: null,
};

async function init() {
    if (requestInput && !requestInput.hasAttribute("maxlength")) {
        requestInput.setAttribute("maxlength", String(MAX_INPUT_CHARS));
    }

    syncAIToggleUI();
    updateOfflineBanner();
    window.addEventListener("online", updateOfflineBanner);
    window.addEventListener("offline", updateOfflineBanner);

    const mergeUI = new MergeUI(
        { merge: callMergeAPI },
        appState,
        {
            all: (state) => {
                currentResponse = state.currentResponse;
                appState.dismissedQuestions = dismissedQuestions;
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

    toneSelectorInstance = new ToneSelector(
        appState,
        {
            brief: (state) => {
                renderBrief(state.brief);
                if (currentResponse) saveAnalysisToDB(currentResponse);
            },
        },
        Toast
    );

    window._mergeUI = mergeUI;
    window._briefActions = briefActions;
    window._toneSelector = toneSelectorInstance;
    window._appState = appState;

    // Restore latest analysis from IndexedDB while keeping a fresh random currentSessionId
    const saved = await loadAnalysisFromDB();
    if (saved && saved.analysis) {
        currentResponse = saved.analysis;
        appState.editedBriefFields = saved.editedBriefFields || {};
        appState.editedBriefLabels = saved.editedBriefLabels || {};
        appState.editedPoints = saved.editedPoints || {};
        appState.changeLog = Array.isArray(saved.changeLog) ? saved.changeLog : [];
        appState.briefTone = saved.briefTone || "professional";
        appState.generatedDate = saved.generatedDate || formatDisplayDate(new Date(saved.timestamp || Date.now()));
        dismissedQuestions = new Set(Array.isArray(saved.dismissedQuestions) ? saved.dismissedQuestions : []);
        appState.dismissedQuestions = dismissedQuestions;
        questionUndoStack = Array.isArray(saved.questionUndoStack) ? saved.questionUndoStack : [];
        hiddenScopeDecisions = saved.hiddenScopeDecisions || {};
        selectedQuestionOptions = saved.selectedQuestionOptions || {};

        if (toneSelectorInstance) {
            toneSelectorInstance.currentTone = appState.briefTone;
            if (toneSelectorInstance.selectElement) {
                toneSelectorInstance.selectElement.value = appState.briefTone;
            }
        }

        // Apply saved point edits onto currentResponse.points without auto-promoting status
        if (currentResponse.points && appState.editedPoints) {
            for (const p of currentResponse.points) {
                if (Object.prototype.hasOwnProperty.call(appState.editedPoints, p.decision_id)) {
                    p.extracted_value = appState.editedPoints[p.decision_id];
                    p.source = "user_edit";
                }
            }
        }

        if (domainSelect && typeof saved.selectedDomain === "string") {
            domainSelect.value = saved.selectedDomain;
        }
        updateAppStateFromResponse(currentResponse);
        if (!appState.domain && saved.domain) {
            appState.domain = saved.domain;
        }
        renderResults(currentResponse);
        showResults();

        const restoredMeta = {
            ...(currentResponse.meta || { engine: "rules", warnings: [] }),
            warnings: [
                ...((currentResponse.meta && currentResponse.meta.warnings) || []),
                "Restored previous analysis from this browser",
            ],
        };
        updateStatusLine(restoredMeta);
    }

    // Event bindings
    requestInput.addEventListener("input", handleInputChange);
    requestInput.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            handleAnalyse();
        }
    });

    domainSelect?.addEventListener("change", () => {
        appState.domain = domainSelect.value || null;
    });
    analyseBtn.addEventListener("click", handleAnalyse);
    editRequestBtn?.addEventListener("click", expandRequestInput);
    newAnalysisBtn.addEventListener("click", handleNewAnalysis);
    clearDataBtn.addEventListener("click", handleClearData);
    trySampleBtn.addEventListener("click", handleTrySample);

    document.querySelectorAll(".preset-btn[data-sample]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const key = btn.dataset.sample;
            if (!key || !PRESET_SAMPLES[key]) return;
            requestInput.value = PRESET_SAMPLES[key];
            handleInputChange();
            requestInput.focus();
            announce(`Loaded ${key} preset`);
        });
    });

    aiToggle.addEventListener("change", handleAIToggle);
    tabNav.addEventListener("click", handleTabClick);
    tabListEl?.addEventListener("keydown", handleTabKeydown);
    syncTabRovingFocus();

    document.querySelectorAll(".filter-btn[data-status]").forEach((btn) => {
        btn.addEventListener("click", () => {
            setPointFilter(btn.dataset.status || "all");
        });
    });
    syncFilterButtons();

    undoNaBtn?.addEventListener("click", handleUndoQuestionNA);
    copyQuestionsBtn.addEventListener("click", copyQuestions);

    aiPreviewClose.addEventListener("click", closeAIPreviewModal);
    aiPreviewCancel.addEventListener("click", closeAIPreviewModal);
    aiPreviewSend.addEventListener("click", sendToAIProvider);
    aiPreviewModal.addEventListener("click", (e) => {
        if (e.target === aiPreviewModal) closeAIPreviewModal();
    });
    aiPreviewModal.addEventListener("cancel", (e) => {
        e.preventDefault();
        closeAIPreviewModal();
    });
    aiPreviewModal.addEventListener("keydown", handleModalTabTrap);

    maskedTextEl.addEventListener("click", handleMaskedTextClick);
    maskedTextEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            const target = e.target.closest("mark.vague-mark, mark.highlight");
            if (target) {
                e.preventDefault();
                handleMaskedTextClick(e);
            }
        }
    });

    updateCharCount();
    validateInput();

    const params = new URLSearchParams(window.location.search);
    if (params.get("sample") === "1" && !currentResponse) {
        handleTrySample();
    }
}

function updateOfflineBanner() {
    if (!offlineBanner) return;
    const isOffline = navigator.onLine === false;
    offlineBanner.classList.toggle("hidden", !isOffline);
}

function syncAIToggleUI() {
    if (aiToggle) {
        aiToggle.checked = aiOptIn;
    }
    if (aiToggleText) {
        aiToggleText.textContent = aiOptIn ? "AI: on" : "AI: off";
    }
}

function formatDisplayDate(date = new Date()) {
    return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function handleInputChange() {
    if (requestInput.value.length > MAX_INPUT_CHARS) {
        requestInput.value = requestInput.value.slice(0, MAX_INPUT_CHARS);
    }
    updateCharCount();
    validateInput();

    const params = new URLSearchParams(window.location.search);
    if (params.get("sample") === "1" && !currentResponse) {
        handleTrySample();
    }
}

function updateCharCount() {
    const length = requestInput.value.length;
    charCount.textContent = `${length} / ${MAX_INPUT_CHARS}`;
    charCount.classList.remove("warning", "error");
    if (length > 4500) charCount.classList.add("warning");
    if (length >= MAX_INPUT_CHARS) charCount.classList.add("error");
}

function validateInput({ clearError = true } = {}) {
    const trimmed = requestInput.value.trim();
    const length = requestInput.value.length;
    if (trimmed.length === 0) {
        if (clearError) setInputError("");
        analyseBtn.disabled = true;
        return false;
    }
    if (length > MAX_INPUT_CHARS) {
        setInputError(`Request text exceeds ${MAX_INPUT_CHARS} character limit`);
        analyseBtn.disabled = true;
        return false;
    }
    if (clearError) setInputError("");
    analyseBtn.disabled = isAnalysing;
    return true;
}

function setInputError(message) {
    if (message) {
        inputError.textContent = message;
        inputError.classList.remove("hidden");
    } else {
        inputError.textContent = "";
        inputError.classList.add("hidden");
    }
}

function validateAnalyseResponseShape(data) {
    if (!data || typeof data !== "object") return false;
    if (typeof data.masked_text !== "string") return false;
    if (!Array.isArray(data.points)) return false;
    if (!data.brief || typeof data.brief !== "object" || !Array.isArray(data.brief.fields)) return false;
    return true;
}

function classifyNetworkOrHTTPError(error, response) {
    if (error && error.name === "AbortError") {
        return "Request timed out — the server took too long to respond. Please try again.";
    }
    if (navigator.onLine === false) {
        return "You are offline — please reconnect and try again.";
    }
    if (response) {
        if (response.status === 422) {
            return error?.message || "Invalid request — please enter 1 to 5000 characters.";
        }
        if (response.status === 429) {
            return "Rate limit reached — please wait a minute before trying again.";
        }
        return error?.message || `Server error (HTTP ${response.status}). Please try again.`;
    }
    if (error instanceof SyntaxError) {
        return "Received a malformed response from the server. Please try again.";
    }
    if (error && (error.name === "TypeError" || /failed to fetch|network/i.test(error.message || ""))) {
        return "Unable to reach the server. Please check your connection or try again shortly.";
    }
    return error?.message || "Analysis failed. Please try again.";
}

async function executeAnalyseFetch(text, useAI, domain) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response = null;
    try {
        response = await callAnalyseAPI(text, useAI, domain, controller.signal);
        let data = null;
        try {
            data = await response.json();
        } catch {
            if (!response.ok) {
                throw Object.assign(new Error(`HTTP ${response.status}`), { response });
            }
            throw new SyntaxError("Malformed JSON response");
        }

        if (!response.ok) {
            const detail = data && typeof data.detail === "string" ? data.detail : `HTTP ${response.status}`;
            throw Object.assign(new Error(detail), { response });
        }

        if (!validateAnalyseResponseShape(data)) {
            throw new SyntaxError("Missing required fields in response");
        }

        return data;
    } catch (err) {
        if (!err.response && response) err.response = response;
        throw err;
    } finally {
        clearTimeout(timerId);
    }
}

async function handleAnalyse() {
    if (isAnalysing) return;
    if (!validateInput()) return;

    const text = requestInput.value.trim();
    const selectedDomain = domainSelect?.value || null;
    appState.domain = selectedDomain;
    setLoading(true);
    setInputError("");

    try {
        let data;
        let aiFallbackWarning = null;

        try {
            data = await executeAnalyseFetch(text, aiOptIn, selectedDomain);
        } catch (primaryError) {
            const status = primaryError?.response?.status;
            // If AI was requested and failed/timed out (not 422/429), fall back to rules-only
            if (aiOptIn && status !== 422 && status !== 429) {
                try {
                    data = await executeAnalyseFetch(text, false, selectedDomain);
                    aiFallbackWarning = "AI unavailable: rules only";
                } catch {
                    throw primaryError;
                }
            } else {
                throw primaryError;
            }
        }

        const meta = normalizeMeta(data.meta, aiOptIn, aiFallbackWarning);
        data.meta = meta;

        currentResponse = data;
        selectedDecisionId = null;
        editingPointId = null;
        activeVagueTermKey = null;
        dismissedQuestions = new Set();
        questionUndoStack = [];
        selectedQuestionOptions = {};
        hiddenScopeDecisions = {};
        appState.editedBriefFields = {};
        appState.editedBriefLabels = {};
        appState.editedPoints = {};
        appState.changeLog = [];
        appState.dismissedQuestions = dismissedQuestions;
        appState.generatedDate = formatDisplayDate(new Date());

        if (vagueExplainerEl) {
            vagueExplainerEl.textContent = "";
            vagueExplainerEl.classList.add("hidden");
        }

        // Cap initial ranked questions at 7
        if (Array.isArray(data.questions)) {
            data.questions = rankAndCapQuestions(data.questions, INITIAL_QUESTIONS_CAP);
        }

        setPointFilter("all");
        updateAppStateFromResponse(data);
        await saveAnalysisToDB(data);
        renderResults(data);
        showResults();
        updateStatusLine(meta);
    } catch (error) {
        console.error("Analyse error:", error);
        const friendly = classifyNetworkOrHTTPError(error, error?.response);
        setInputError(friendly);
        updateStatusLine({ engine: "rules", warnings: [friendly] });
    } finally {
        setLoading(false);
    }
}

function normalizeMeta(rawMeta, requestedAI, fallbackWarning) {
    const meta = {
        engine: rawMeta?.engine || "rules",
        warnings: Array.isArray(rawMeta?.warnings) ? [...rawMeta.warnings] : [],
        ai_latency_ms: rawMeta?.ai_latency_ms ?? null,
        ai_model: rawMeta?.ai_model ?? null,
    };

    const aiFailedModel =
        requestedAI &&
        meta.ai_model &&
        /ai error|rules-only/i.test(String(meta.ai_model));

    if (fallbackWarning || aiFailedModel) {
        meta.engine = "rules";
        if (!meta.warnings.some((w) => /ai unavailable/i.test(w))) {
            meta.warnings.push("AI unavailable: rules only");
        }
    }
    return meta;
}

function rankAndCapQuestions(questions, cap = INITIAL_QUESTIONS_CAP) {
    const priorityRank = { Blocking: 0, Important: 1, "Nice to have": 2 };
    const sorted = [...questions].sort(
        (a, b) => (priorityRank[a.priority] ?? 99) - (priorityRank[b.priority] ?? 99)
    );
    return sorted.slice(0, cap);
}

/**
 * Local 6-type PII masker matching backend masker rules:
 * UPI, email, phone (+91 & international), URL, @handle, 10+ digit numeric ID.
 * Returns { masked_text, redactions } with offsets referring to masked_text.
 */
function maskLocalPII(text) {
    if (!text) return { masked_text: text || "", redactions: [] };

    const patterns = [
        { kind: "upi", regex: /\b[a-zA-Z0-9.\-_]{1,64}@[a-zA-Z][a-zA-Z0-9]{2,20}(?!(?:[a-zA-Z0-9\-]|\.[a-zA-Z0-9]))/g },
        { kind: "email", regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g },
        { kind: "phone", regex: /(?:\+?91[\s-]?)?(?<!\d)(?:[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9})(?!\d)|(?:\+\d{1,3}[\s-]?(?:\(\d{1,4}\)[\s-]?)?(?:\d{1,4}[\s-]?){1,4}\d{1,4})/g },
        { kind: "url", regex: /\b(?:https?:\/\/|www\.)[^\s<>"{}|\\^`[\]]+/g },
        { kind: "handle", regex: /(?<!\w)@[a-zA-Z0-9_]{1,30}\b/g },
        { kind: "number", regex: /\b\d{10,}\b/g },
    ];

    const matches = [];
    for (const { kind, regex } of patterns) {
        regex.lastIndex = 0;
        let m;
        while ((m = regex.exec(text)) !== null) {
            const start = m.index;
            const end = start + m[0].length;
            if (end <= start) {
                regex.lastIndex += 1;
                continue;
            }
            const overlaps = matches.some((ex) => !(end <= ex.start || start >= ex.end));
            if (!overlaps) {
                matches.push({ start, end, kind, matched: m[0] });
            }
        }
    }

    matches.sort((a, b) => a.start - b.start);

    const parts = [];
    const redactions = [];
    const counters = {};
    let lastEnd = 0;
    let maskedOffset = 0;

    for (const m of matches) {
        const before = text.slice(lastEnd, m.start);
        parts.push(before);
        maskedOffset += before.length;

        counters[m.kind] = (counters[m.kind] || 0) + 1;
        const placeholder = `[${m.kind.toUpperCase()}_${counters[m.kind]}]`;
        parts.push(placeholder);

        const rStart = maskedOffset;
        const rEnd = maskedOffset + placeholder.length;
        redactions.push({
            kind: m.kind,
            placeholder,
            start: rStart,
            end: rEnd,
        });

        maskedOffset = rEnd;
        lastEnd = m.end;
    }

    parts.push(text.slice(lastEnd));
    return { masked_text: parts.join(""), redactions };
}

function buildLocalPreview(text) {
    const { masked_text, redactions } = maskLocalPII(text);
    const activeQs = (appState.questions || currentResponse?.questions || []).filter(
        (q) => !dismissedQuestions.has(q.decision_id)
    );
    return {
        masked_text,
        redactions,
        questions: activeQs,
    };
}

function buildMockAnalysis(rawText, domainOverride, useAI) {
    const { masked_text, redactions } = maskLocalPII(rawText);
    const lower = masked_text.toLowerCase();
    const nowIso = new Date().toISOString();

    const hasEcom = /\b(?:store|shop|ecommerce|e-commerce|cart|checkout|shipping|products)\b/i.test(lower);
    const hasWeb = hasEcom || /\b(?:website|site|web\s*app|webpage|landing\s*page|portfolio|blog|portal)\b/i.test(lower);
    const detected_domains = [];
    if (domainOverride) {
        detected_domains.push(domainOverride);
    } else if (hasEcom) {
        detected_domains.push("ecommerce");
    } else if (hasWeb) {
        detected_domains.push("web");
    }

    const hasHedge = /\b(?:maybe|around|approximately|roughly|perhaps|might|could|should|ideally|shayad|probably)\b/i.test(lower);

    function findSpan(regex) {
        const m = regex.exec(masked_text);
        if (!m) return null;
        return {
            text: m[0],
            start: m.index,
            end: m.index + m[0].length,
            origin: "request",
        };
    }

    const points = [];
    const missing = (id, note = "not mentioned in the request") => ({
        decision_id: id,
        exact_text_span: null,
        extracted_value: null,
        negation_status: false,
        modality: "none",
        verification_status: "Missing",
        confidence: 1.0,
        source: "rules",
        timestamp: nowIso,
        previous_values: [],
        note,
    });

    // core.deliverable
    const delivSpan = findSpan(/\b(?:online\s+store|e-commerce\s+site|portfolio\s+website|web\s*app|landing\s+page|website|site|store)\b/i);
    if (delivSpan) {
        const localWindow = masked_text.slice(Math.max(0, delivSpan.start - 20), Math.min(masked_text.length, delivSpan.end + 15)).toLowerCase();
        const isHedgedDeliv = /\b(?:maybe|perhaps|might|shayad)\b/.test(localWindow);
        points.push({
            decision_id: "core.deliverable",
            exact_text_span: delivSpan,
            extracted_value: delivSpan.text,
            negation_status: false,
            modality: isHedgedDeliv ? "ambiguous" : "required",
            verification_status: isHedgedDeliv ? "Unclear" : "Confirmed",
            confidence: isHedgedDeliv ? 0.65 : 1.0,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: isHedgedDeliv ? "Hedged deliverable — needs confirmation" : "Explicit deliverable mentioned",
        });
    } else {
        points.push(missing("core.deliverable"));
    }

    // core.deadline
    const vagueDeadlineSpan = findSpan(/\b(?:quickly|fast|asap|urgent|soon|next\s+week(?:\s+tak)?)\b/i);
    const concreteDeadlineSpan = findSpan(/\b(?:in\s+)?\d+\s*(?:days?|weeks?|months?)\b/i);
    if (concreteDeadlineSpan && !hasHedge) {
        points.push({
            decision_id: "core.deadline",
            exact_text_span: concreteDeadlineSpan,
            extracted_value: concreteDeadlineSpan.text,
            negation_status: false,
            modality: "required",
            verification_status: "Confirmed",
            confidence: 0.95,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: "Target timeline stated",
        });
    } else if (vagueDeadlineSpan || concreteDeadlineSpan) {
        const sp = vagueDeadlineSpan || concreteDeadlineSpan;
        points.push({
            decision_id: "core.deadline",
            exact_text_span: sp,
            extracted_value: sp.text,
            negation_status: false,
            modality: "ambiguous",
            verification_status: "Unclear",
            confidence: 0.7,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: `Vague or hedged timeline '${sp.text}' — needs specific date`,
        });
    } else {
        points.push(missing("core.deadline"));
    }

    // core.budget
    const budgetSpan = findSpan(/(?:\$\s*[\d,]+(?:k)?|\b[\d,]+\s*(?:INR|USD|EUR|Rs\.?)\b)/i);
    if (budgetSpan) {
        const budgetWindow = masked_text.slice(Math.max(0, budgetSpan.start - 25), Math.min(masked_text.length, budgetSpan.end + 10)).toLowerCase();
        const isHedgedBudget = /\b(?:around|roughly|approximately|maybe|about|shayad)\b/.test(budgetWindow);
        points.push({
            decision_id: "core.budget",
            exact_text_span: budgetSpan,
            extracted_value: budgetSpan.text,
            negation_status: false,
            modality: isHedgedBudget ? "ambiguous" : "required",
            verification_status: isHedgedBudget ? "Unclear" : "Confirmed",
            confidence: isHedgedBudget ? 0.75 : 0.95,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: isHedgedBudget ? "Approximate budget — confirm exact range" : "Budget stated",
        });
    } else {
        const vagueBudget = findSpan(/\b(?:affordable|cheap|reasonable)\b/i);
        if (vagueBudget) {
            points.push({
                decision_id: "core.budget",
                exact_text_span: vagueBudget,
                extracted_value: vagueBudget.text,
                negation_status: false,
                modality: "ambiguous",
                verification_status: "Unclear",
                confidence: 0.6,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: `Vague budget term '${vagueBudget.text}' — needs number range`,
            });
        } else {
            points.push(missing("core.budget"));
        }
    }

    // Universal missing decisions
    points.push(missing("core.revisions"));
    points.push(missing("core.content_owner"));
    points.push(missing("core.definition_of_done"));
    points.push(missing("core.scope_boundary"));

    // Web / E-commerce domain decisions (only if web/ecommerce detected)
    if (detected_domains.length > 0) {
        const pageSpan = findSpan(/\b(?:one-page|\d+\s*[- ]?\s*pages?|\d+\s+products?)\b/i);
        if (pageSpan) {
            const pageWin = masked_text.slice(Math.max(0, pageSpan.start - 20), pageSpan.end).toLowerCase();
            const isHedgedPage = /\b(?:around|roughly|maybe|approximately)\b/.test(pageWin);
            points.push({
                decision_id: "web.page_count",
                exact_text_span: pageSpan,
                extracted_value: pageSpan.text,
                negation_status: false,
                modality: isHedgedPage ? "ambiguous" : "required",
                verification_status: isHedgedPage ? "Unclear" : "Confirmed",
                confidence: isHedgedPage ? 0.7 : 0.95,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: isHedgedPage ? "Approximate page count — needs confirmation" : "Page/item count stated",
            });
        } else {
            points.push(missing("web.page_count"));
        }

        const negSpan = findSpan(/\bno\s+(?:login|payments?|admin\s+dashboard|auth)\b/i);
        const featSpan = findSpan(/\b(?:contact\s+form|shopping\s+cart|stripe\s+checkout|shipping\s+calculator|user\s+login|payment\s+integration|mobile\s+friendly)\b/i);
        if (negSpan) {
            points.push({
                decision_id: "web.features",
                exact_text_span: negSpan,
                extracted_value: negSpan.text,
                negation_status: true,
                modality: "optional",
                verification_status: "Unclear",
                confidence: 0.8,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: `Negated feature '${negSpan.text}' — confirm explicit exclusion`,
            });
        } else if (featSpan) {
            points.push({
                decision_id: "web.features",
                exact_text_span: featSpan,
                extracted_value: featSpan.text,
                negation_status: false,
                modality: "required",
                verification_status: hasHedge ? "Unclear" : "Confirmed",
                confidence: 0.9,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: hasHedge ? "Feature mentioned with hedge — confirm scope" : "Explicit feature mentioned",
            });
        } else {
            points.push(missing("web.features"));
        }

        const styleSpan = findSpan(/\b(?:modern|clean|simple|minimal)\b/i);
        if (styleSpan) {
            points.push({
                decision_id: "web.design_style",
                exact_text_span: styleSpan,
                extracted_value: styleSpan.text,
                negation_status: false,
                modality: "ambiguous",
                verification_status: "Unclear",
                confidence: 0.75,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: `Vague style '${styleSpan.text}' — needs references`,
            });
        } else {
            points.push(missing("web.design_style"));
        }
    }

    const hidden_scope = [];
    if (delivSpan && /\b(?:website|store|site|app)\b/i.test(delivSpan.text)) {
        hidden_scope.push({
            trigger_span: delivSpan,
            implications: hasEcom
                ? ["product catalog management", "payment gateway fees & refunds", "order notifications", "responsive checkout"]
                : ["responsive design", "cross-browser testing", "basic SEO", "analytics setup"],
            status: "Needs confirmation",
            question: hasEcom
                ? "Should the store include tax/shipping rules, order emails, and refund workflows?"
                : "Should the website include responsive design, cross-browser testing, basic SEO, and analytics setup?",
        });
    }

    const labelMap = {
        "core.deliverable": "Deliverable",
        "core.deadline": "Deadline",
        "core.budget": "Budget",
        "core.revisions": "Revisions",
        "core.content_owner": "Content Owner",
        "core.definition_of_done": "Definition of Done",
        "core.scope_boundary": "Scope Boundary",
        "web.page_count": "Page Count",
        "web.features": "Features",
        "web.design_style": "Design Style",
    };

    const priorityMap = {
        "core.deliverable": "Blocking",
        "core.deadline": "Blocking",
        "core.content_owner": "Blocking",
        "web.page_count": "Blocking",
        "web.features": "Blocking",
        "core.budget": "Important",
        "core.definition_of_done": "Important",
        "core.revisions": "Important",
        "web.design_style": "Important",
        "core.scope_boundary": "Nice to have",
    };

    const questionTextMap = {
        "core.deliverable": "What exact deliverable should be built?",
        "core.deadline": "What is the target launch date or deadline?",
        "core.budget": "What is the budget range for this project?",
        "core.revisions": "How many rounds of revisions are included?",
        "core.content_owner": "Who will provide text, images, and brand assets?",
        "core.definition_of_done": "What does 'done' look like (acceptance criteria)?",
        "core.scope_boundary": "What is explicitly NOT included in this project?",
        "web.page_count": "How many pages or screens are needed?",
        "web.features": "Which specific features must be included vs excluded?",
        "web.design_style": "What design references or examples match the look you want?",
    };

    const optionsMap = {
        "core.deadline": ["Specific date", "1 week", "2 weeks", "1 month"],
        "core.budget": ["Under $500", "$500-$2,000", "$2,000-$5,000", "$5,000+"],
        "core.content_owner": ["Client provides all", "Freelancer creates", "Mix of both"],
        "web.page_count": ["1 page", "2-5 pages", "6-10 pages", "10+ pages"],
        "web.features": ["Contact form", "Auth/Login", "Payments", "CMS/Blog"],
        "web.design_style": ["Minimal", "Corporate", "Bold/Colorful", "Share links"],
        "core.revisions": ["1 round", "2 rounds", "3 rounds"],
    };

    const questions = points
        .filter((p) => p.verification_status !== "Confirmed")
        .map((p) => ({
            decision_id: p.decision_id,
            text: questionTextMap[p.decision_id] || `Could you clarify ${labelMap[p.decision_id] || p.decision_id}?`,
            priority: priorityMap[p.decision_id] || "Important",
            reason: p.verification_status === "Unclear"
                ? `Asked because '${p.extracted_value}' is unclear and needs confirmation.`
                : `Asked because '${labelMap[p.decision_id] || p.decision_id}' was not mentioned in the request.`,
            options: optionsMap[p.decision_id] || [],
            source: "rules",
        }));

    if (useAI) {
        questions.push({
            decision_id: "core.timeline_phases",
            text: "Should the project be delivered in phased milestones?",
            priority: "Nice to have",
            reason: "AI-suggested: Phased delivery reduces risk and clarifies expectations.",
            options: ["Weekly milestones", "Single delivery", "Not sure"],
            source: "ai",
        });
    }

    const fields = points.map((p) => ({
        decision_id: p.decision_id,
        label: labelMap[p.decision_id] || p.decision_id,
        value: p.verification_status === "Confirmed" && p.extracted_value ? p.extracted_value : "To be confirmed",
        status: p.verification_status,
    }));

    const checklist = fields
        .filter((f) => f.status === "Confirmed")
        .map((f) => `${f.label}: ${f.value}`);

    return {
        masked_text,
        redactions,
        detected_domains,
        points,
        hidden_scope,
        questions: rankAndCapQuestions(questions, INITIAL_QUESTIONS_CAP),
        brief: { fields, checklist },
        meta: {
            engine: useAI ? "rules+ai" : "rules",
            warnings: [],
            ai_model: useAI ? "mock-ai" : null,
        },
    };
}

async function callAnalyseAPI(text, useAI, domain, signal) {
    if (MOCK_MODE) {
        if (text === GOLDEN_SAMPLE) {
            const response = await fetch("/fixtures/analyse_example.json", { signal });
            const fixture = await response.json();
            if (useAI) {
                try {
                    const aiRes = await fetch("/mock/ai_preview_example.json", { signal });
                    const aiData = await aiRes.json();
                    const aiQuestions = (aiData.questions || []).filter((q) => q.source === "ai");
                    fixture.questions = rankAndCapQuestions([...(fixture.questions || []), ...aiQuestions], INITIAL_QUESTIONS_CAP);
                    fixture.meta = { engine: "rules+ai", warnings: [], ai_model: "mock-ai" };
                } catch {
                    fixture.meta = { engine: "rules+ai", warnings: [], ai_model: "mock-ai" };
                }
            }
            return new Response(JSON.stringify(fixture), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            });
        }
        const mockData = buildMockAnalysis(text, domain, useAI);
        return new Response(JSON.stringify(mockData), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }

    return fetch(`${API_BASE}/analyse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
            text,
            session_id: currentSessionId,
            domain: domain || null,
            ai_opt_in: useAI,
        }),
    });
}

async function callMergeAPI(payload) {
    if (MOCK_MODE) {
        const maskedReply = maskLocalPII(payload.reply_text).masked_text;
        const replyLower = maskedReply.toLowerCase();
        const isHedged = /\b(?:maybe|around|approximately|roughly|perhaps|might|could|shayad|quickly|soon|asap|affordable)\b/i.test(replyLower);

        const budgetMatch = maskedReply.match(/(?:\$\s*[\d,]+(?:\s*[-–]\s*\$?[\d,]+)?(?:k)?|\b[\d,]+(?:k)?\s*(?:inr|usd|eur|dollars?|rs\.?)\b)/i);
        const deadlineMatch = maskedReply.match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:days?|weeks?|months?|years?)\b|\bnext\s+(?:week|month)\b/i);
        const pageMatch = maskedReply.match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*[- ]?\s*pages?\b/i);
        const featureMatch = maskedReply.match(/\b(?:contact\s+form|user\s+login|login|auth|payments?|stripe|checkout|cart|blog|cms|search|booking|chat|analytics|seo)\b/i);
        const revisionMatch = maskedReply.match(/\b(?:\d+|one|two|three|unlimited)\s+revisions?\b/i);

        const updates = new Map();
        if (budgetMatch) {
            updates.set("core.budget", isHedged ? maskedReply.slice(0, 60) : budgetMatch[0]);
        }
        if (deadlineMatch) {
            updates.set("core.deadline", isHedged ? maskedReply.slice(0, 60) : deadlineMatch[0]);
        }
        if (pageMatch) {
            updates.set("web.page_count", isHedged ? maskedReply.slice(0, 60) : pageMatch[0]);
        }
        if (featureMatch) {
            updates.set("web.features", isHedged ? maskedReply.slice(0, 60) : featureMatch[0]);
        }
        if (revisionMatch) {
            updates.set("core.revisions", isHedged ? maskedReply.slice(0, 60) : revisionMatch[0]);
        }

        const updatedPoints = (appState.points || []).map((p) => {
            if (!updates.has(p.decision_id)) return p;
            const value = updates.get(p.decision_id);
            const nextStatus = isHedged ? "Unclear" : "Confirmed";
            return {
                ...p,
                verification_status: nextStatus,
                extracted_value: value,
                modality: isHedged ? "ambiguous" : "required",
                source: "reply",
                note: isHedged ? "Hedged reply — needs confirmation" : "Updated from client reply",
            };
        });

        const answeredCount = updatedPoints.filter((p) => p.source === "reply" && p.verification_status === "Confirmed").length;
        const confirmedIds = new Set(updatedPoints.filter((p) => p.verification_status === "Confirmed").map((p) => p.decision_id));
        const updatedQuestions = (appState.questions || []).filter((q) => !confirmedIds.has(q.decision_id));

        const updatedFields = (appState.brief?.fields || []).map((f) => {
            const match = updatedPoints.find((p) => p.decision_id === f.decision_id);
            if (match && match.source === "reply") {
                return {
                    ...f,
                    value: match.verification_status === "Confirmed" ? (match.extracted_value || f.value) : (match.extracted_value || "To be confirmed"),
                    status: match.verification_status,
                };
            }
            return f;
        });

        const updatedChecklist = updatedFields
            .filter((f) => f.status === "Confirmed")
            .map((f) => `${f.label}: ${f.value}`);

        return {
            merged_points: updatedPoints,
            updated_questions: updatedQuestions,
            brief: { fields: updatedFields, checklist: updatedChecklist },
            answered_count: answeredCount,
            total_questions: (appState.questions || []).length,
        };
    }

    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response = null;
    try {
        response = await fetch(`${API_BASE}/merge`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify(payload),
        });

        let data = null;
        try {
            data = await response.json();
        } catch {
            if (!response.ok) {
                throw Object.assign(new Error(`HTTP ${response.status}`), { response });
            }
            throw new SyntaxError("Malformed JSON response");
        }

        if (!response.ok) {
            const detail = data && typeof data.detail === "string" ? data.detail : `HTTP ${response.status}`;
            throw Object.assign(new Error(detail), { response });
        }
        return data;
    } catch (err) {
        if (!err.response && response) err.response = response;
        throw new Error(classifyNetworkOrHTTPError(err, err.response));
    } finally {
        clearTimeout(timerId);
    }
}

function updateAppStateFromResponse(data) {
    if (!data) return;
    appState.domain = (domainSelect && domainSelect.value) || data.detected_domains?.[0] || null;
    appState.points = data.points || [];
    appState.questions = data.questions || [];
    appState.hiddenScope = data.hidden_scope || [];
    appState.brief = data.brief || null;
    appState.dismissedQuestions = dismissedQuestions;
    appState.currentResponse = data;
}

function setLoading(loading) {
    isAnalysing = loading;
    if (loading) {
        analyseBtn.classList.add("loading");
        analyseBtn.disabled = true;
        analyseBtn.textContent = "Analysing…";
    } else {
        analyseBtn.classList.remove("loading");
        analyseBtn.textContent = "Analyse request";
        validateInput({ clearError: false });
    }
}

function showResults() {
    inputSection?.classList.add("compact");
    editRequestBtn?.classList.remove("hidden");
    analyseBtn?.classList.add("hidden");
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function expandRequestInput() {
    inputSection?.classList.remove("compact");
    editRequestBtn?.classList.add("hidden");
    analyseBtn?.classList.remove("hidden");
    validateInput();
    requestInput.focus();
}

function resetUIAndTransientState() {
    currentResponse = null;
    selectedDecisionId = null;
    editingPointId = null;
    activeVagueTermKey = null;
    dismissedQuestions = new Set();
    questionUndoStack = [];
    selectedQuestionOptions = {};
    hiddenScopeDecisions = {};
    appState.domain = null;
    if (domainSelect) domainSelect.value = "";
    appState.points = [];
    appState.questions = [];
    appState.hiddenScope = [];
    appState.brief = null;
    appState.editedBriefFields = {};
    appState.editedBriefLabels = {};
    appState.editedPoints = {};
    appState.changeLog = [];
    appState.generatedDate = null;
    appState.dismissedQuestions = dismissedQuestions;
    appState.currentResponse = null;

    aiOptIn = false;
    syncAIToggleUI();

    inputSection?.classList.remove("compact");
    editRequestBtn?.classList.add("hidden");
    analyseBtn?.classList.remove("hidden");
    resultsSection.classList.add("hidden");
    clarifyCompletedOnce = false;
    document.getElementById("clarify-form-section")?.classList.add("hidden");
    document.getElementById("final-checklist-section")?.classList.add("hidden");

    const mergeSection = document.getElementById("merge-section");
    if (mergeSection) mergeSection.hidden = true;

    const clientReply = document.getElementById("client-reply");
    if (clientReply) clientReply.value = "";

    for (const id of ["merge-error", "merge-success", "merge-follow-up"]) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = "";
            el.classList.add("hidden");
        }
    }

    if (vagueExplainerEl) {
        vagueExplainerEl.textContent = "";
        vagueExplainerEl.classList.add("hidden");
    }

    if (undoNaBtn) {
        undoNaBtn.classList.add("hidden");
    }

    if (briefGeneratedDateEl) {
        briefGeneratedDateEl.textContent = "";
    }

    if (hiddenScopeTabBtn) {
        hiddenScopeTabBtn.textContent = "Needs confirmation";
    }
    if (questionsTabBtn) {
        questionsTabBtn.textContent = "Questions";
    }

    setPointFilter("all");
    switchTab("points");
}

function handleNewAnalysis() {
    currentSessionId = generateSessionId();
    resetUIAndTransientState();
    validateInput();
    requestInput.focus();
}

function handleTrySample() {
    requestInput.value = GOLDEN_SAMPLE;
    handleInputChange();
    requestInput.focus();
    announce("Sample request loaded");
}

async function handleClearData() {
    await clearAnalysisFromDB();
    requestInput.value = "";
    currentSessionId = generateSessionId();
    resetUIAndTransientState();
    updateCharCount();
    validateInput();
    statusLine.textContent = "";
    statusLine.classList.add("hidden");
    announce("Data cleared");
    Toast.show("Saved data cleared");
}

function handleAIToggle() {
    aiOptIn = aiToggle.checked;
    syncAIToggleUI();
    if (aiOptIn) {
        openAIPreviewModal();
    } else {
        announce("AI enhanced analysis disabled");
    }
}

async function openAIPreviewModal() {
    const rawInput = requestInput.value.trim();
    const fallbackText = currentResponse?.masked_text || "";
    const text = rawInput || fallbackText;
    if (!text) {
        aiOptIn = false;
        syncAIToggleUI();
        Toast.show("Paste a request first to preview AI data");
        return;
    }

    let previewData = buildLocalPreview(text);
    const providerLabel = document.getElementById("ai-preview-provider-label");
    if (providerLabel) providerLabel.textContent = "Checking server config...";

    renderAIPreview(previewData, text);
    if (typeof aiPreviewModal.showModal === "function") {
        if (!aiPreviewModal.open) aiPreviewModal.showModal();
    } else {
        aiPreviewModal.setAttribute("open", "");
    }
    (aiPreviewSend || aiPreviewCancel || aiPreviewClose)?.focus();

    // Fetch live zero-network server-masked payload preview
    try {
        const res = await fetch(`${API_BASE}/ai-preview`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                text,
                session_id: currentSessionId,
                domain: appState.domain || null,
                ai_opt_in: false,
            }),
        });
        if (res.ok) {
            const serverPreview = await res.json();
            renderAIPreview(serverPreview, text);
            if (providerLabel) {
                providerLabel.textContent = serverPreview.provider_configured
                    ? `Provider ready: ${serverPreview.model}`
                    : "Rules-only fallback (no AI key configured)";
            }
        } else if (providerLabel) {
            providerLabel.textContent = "Offline preview (rules-only)";
        }
    } catch {
        if (providerLabel) providerLabel.textContent = "Local preview (server unreachable)";
    }
}

function handleModalTabTrap(e) {
    if (e.key !== "Tab" || !aiPreviewModal.open) return;
    const focusables = Array.from(
        aiPreviewModal.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    }
}

function closeAIPreviewModal() {
    if (aiPreviewModal.open && typeof aiPreviewModal.close === "function") {
        aiPreviewModal.close();
    } else {
        aiPreviewModal.removeAttribute("open");
    }
    aiOptIn = false;
    syncAIToggleUI();
    aiToggle?.focus();
}

async function sendToAIProvider() {
    if (aiPreviewModal.open && typeof aiPreviewModal.close === "function") {
        aiPreviewModal.close();
    } else {
        aiPreviewModal.removeAttribute("open");
    }
    aiOptIn = true;
    syncAIToggleUI();
    if (requestInput.value.trim()) {
        await handleAnalyse();
    } else {
        Toast.show("Paste or edit request text to re-analyse with AI");
        aiToggle?.focus();
    }
}

function renderAIPreview(data, fallbackText) {
    aiPreviewMaskedText.textContent = data.masked_text || currentResponse?.masked_text || fallbackText;

    aiPreviewRedactions.textContent = "";
    const redactions = data.redactions || [];
    if (redactions.length > 0) {
        for (const r of redactions) {
            const li = document.createElement("li");
            li.textContent = `${r.kind}: ${r.placeholder} (chars ${r.start}-${r.end})`;
            aiPreviewRedactions.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No PII detected";
        aiPreviewRedactions.appendChild(li);
    }

    aiPreviewQuestions.textContent = "";
    const qs = data.questions || [];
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

    const aiFailedModel = meta?.ai_model && /ai error|rules-only/i.test(String(meta.ai_model));
    const effectiveEngine = meta?.engine === "rules+ai" && !aiFailedModel ? "rules+ai" : "rules";

    const engineBadge = document.createElement("span");
    engineBadge.className = effectiveEngine === "rules+ai" ? "status-badge ai" : "status-badge engine";
    engineBadge.textContent = effectiveEngine === "rules+ai"
        ? `Analysed with: rules + AI${meta.ai_model ? ` (${meta.ai_model})` : ""}`
        : "Analysed with: rules only";
    statusLine.appendChild(engineBadge);

    const warnings = Array.isArray(meta?.warnings) ? [...meta.warnings] : [];
    if (aiFailedModel && !warnings.some((w) => /ai unavailable/i.test(w))) {
        warnings.push("AI unavailable: rules only");
    }

    for (const warning of warnings) {
        const warnBadge = document.createElement("span");
        warnBadge.className = "status-badge warning";
        warnBadge.textContent = warning;
        statusLine.appendChild(warnBadge);
    }
}

function handleTabClick(event) {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    const tabName = btn.dataset.tab;
    if (!tabName || tabName === activeTab) return;
    switchTab(tabName);
}

function handleTabKeydown(event) {
    const tabs = Array.from(tabNav.querySelectorAll(".tab-btn"));
    if (tabs.length === 0) return;
    const currentIndex = tabs.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    if (event.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
        nextIndex = 0;
    } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
    }

    if (nextIndex !== -1) {
        event.preventDefault();
        const nextBtn = tabs[nextIndex];
        switchTab(nextBtn.dataset.tab);
        nextBtn.focus();
    }
}

function syncTabRovingFocus() {
    tabNav.querySelectorAll(".tab-btn").forEach((b) => {
        const isTarget = b.dataset.tab === activeTab;
        b.tabIndex = isTarget ? 0 : -1;
    });
}

function switchTab(tabName) {
    tabNav.querySelectorAll(".tab-btn").forEach((b) => {
        const isTarget = b.dataset.tab === tabName;
        b.classList.toggle("active", isTarget);
        b.setAttribute("aria-selected", isTarget ? "true" : "false");
        b.tabIndex = isTarget ? 0 : -1;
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
    if (mergeSection) mergeSection.hidden = true;

    updateAppStateFromResponse(data);
    if (!clarifyCompletedOnce) {
        initClarifyForm(data);
    } else {
        renderFinalChecklist(data);
    }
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
        pill.textContent = "0 items hidden (none detected)";
        redactionsSummaryEl.appendChild(pill);
        return;
    }

    const kinds = [...new Set(redactions.map((r) => r.kind))];
    const summaryPill = document.createElement("span");
    summaryPill.className = "redaction-pill";
    summaryPill.textContent = `${redactions.length} item${redactions.length === 1 ? "" : "s"} hidden (${kinds.join(", ")})`;
    redactionsSummaryEl.appendChild(summaryPill);

    for (const r of redactions) {
        const pill = document.createElement("span");
        pill.className = "redaction-pill";
        pill.textContent = `${r.kind}: ${r.placeholder}`;
        redactionsSummaryEl.appendChild(pill);
    }
}

function findVagueSpans(text) {
    if (!text) return [];
    const spans = [];
    const placeholderRanges = [];
    const phRegex = /\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\]/g;
    let phMatch;
    while ((phMatch = phRegex.exec(text)) !== null) {
        placeholderRanges.push([phMatch.index, phMatch.index + phMatch[0].length]);
    }

    for (const entry of VAGUE_TERMS) {
        const escaped = entry.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const rx = new RegExp(`(?<!\\w)${escaped}(?!\\w)`, "gi");
        let m;
        while ((m = rx.exec(text)) !== null) {
            const start = m.index;
            const end = start + m[0].length;
            const inPlaceholder = placeholderRanges.some(([ps, pe]) => start < pe && end > ps);
            if (!inPlaceholder) {
                spans.push({
                    start,
                    end,
                    termKey: entry.term.toLowerCase(),
                    matchedText: m[0],
                });
            }
        }
    }

    spans.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const nonOverlappingVague = [];
    let cursor = 0;
    for (const s of spans) {
        if (s.start >= cursor) {
            nonOverlappingVague.push(s);
            cursor = s.end;
        }
    }
    return nonOverlappingVague;
}

function renderMaskedText(data) {
    const text = data?.masked_text || "";
    maskedTextEl.textContent = "";
    if (!text) return;

    // Client-side Trust Gate check: only highlight spans where exact text matches slice(start, end)
    const pointSpans = (data.points || [])
        .filter((p) => {
            const s = p.exact_text_span;
            if (!s) return false;
            if (!Number.isInteger(s.start) || !Number.isInteger(s.end)) return false;
            if (s.start < 0 || s.end > text.length || s.start >= s.end) return false;
            return text.slice(s.start, s.end) === s.text;
        })
        .map((p) => ({
            decisionId: p.decision_id,
            start: p.exact_text_span.start,
            end: p.exact_text_span.end,
        }))
        .sort((a, b) => a.start - b.start || a.end - b.end);

    const vagueSpans = findVagueSpans(text);

    // Non-destructive sweep-line segmentation so overlapping spans never duplicate or drop text
    const boundaries = new Set([0, text.length]);
    for (const s of pointSpans) {
        boundaries.add(s.start);
        boundaries.add(s.end);
    }
    for (const v of vagueSpans) {
        boundaries.add(v.start);
        boundaries.add(v.end);
    }
    const sortedBounds = Array.from(boundaries).sort((a, b) => a - b);

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < sortedBounds.length - 1; i++) {
        const segStart = sortedBounds[i];
        const segEnd = sortedBounds[i + 1];
        if (segEnd <= segStart) continue;

        const slice = text.slice(segStart, segEnd);
        const coveringPoint =
            pointSpans.find((s) => s.decisionId === selectedDecisionId && s.start <= segStart && s.end >= segEnd) ||
            pointSpans.find((s) => s.start <= segStart && s.end >= segEnd);
        const coveringVague = vagueSpans.find((v) => v.start <= segStart && v.end >= segEnd);

        let contentNode;
        if (coveringVague) {
            const vagueMark = document.createElement("mark");
            vagueMark.className = "vague-mark";
            vagueMark.dataset.vagueTerm = coveringVague.termKey;
            vagueMark.dataset.matchedText = coveringVague.matchedText;
            vagueMark.tabIndex = 0;
            vagueMark.setAttribute("role", "button");
            vagueMark.setAttribute("aria-label", `Explain vague term ${coveringVague.matchedText}`);
            vagueMark.textContent = slice;
            contentNode = vagueMark;
        } else {
            const spanHolder = document.createDocumentFragment();
            appendTextWithRedactions(spanHolder, slice);
            contentNode = spanHolder;
        }

        if (coveringPoint) {
            const pointMark = document.createElement("mark");
            pointMark.className = coveringPoint.decisionId === selectedDecisionId ? "highlight active" : "highlight";
            pointMark.dataset.decisionId = coveringPoint.decisionId;
            pointMark.tabIndex = 0;
            pointMark.appendChild(contentNode);
            fragment.appendChild(pointMark);
        } else {
            fragment.appendChild(contentNode);
        }
    }

    maskedTextEl.appendChild(fragment);
}

function appendTextWithRedactions(parent, segment) {
    const parts = segment.split(/(\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\])/);
    for (const part of parts) {
        if (!part) continue;
        if (/^\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\]$/.test(part)) {
            const span = document.createElement("span");
            span.className = "redaction";
            span.textContent = part;
            parent.appendChild(span);
        } else {
            parent.appendChild(document.createTextNode(part));
        }
    }
}

function handleMaskedTextClick(event) {
    const vagueMark = event.target.closest("mark.vague-mark");
    if (vagueMark) {
        const termKey = vagueMark.dataset.vagueTerm;
        const matchedText = vagueMark.dataset.matchedText || vagueMark.textContent;
        const parentHighlight = vagueMark.closest("mark.highlight");
        if (parentHighlight && parentHighlight.dataset.decisionId) {
            selectPointRow(parentHighlight.dataset.decisionId, { keepVagueExplainer: true });
        }
        showVagueExplainer(termKey, matchedText);
        return;
    }

    const mark = event.target.closest("mark.highlight");
    if (mark) {
        const decisionId = mark.dataset.decisionId;
        selectPointRow(decisionId);
    }
}

function showVagueExplainer(termKey, matchedText) {
    if (!vagueExplainerEl) return;
    const entry = VAGUE_TERM_MAP.get((termKey || "").toLowerCase());
    if (!entry) return;

    activeVagueTermKey = entry.term.toLowerCase();
    vagueExplainerEl.textContent = "";
    vagueExplainerEl.classList.remove("hidden");

    const title = document.createElement("div");
    title.className = "vague-explainer-title";
    const strong = document.createElement("strong");
    strong.textContent = "Why this is vague: ";
    title.appendChild(strong);
    title.appendChild(document.createTextNode(`"${matchedText}" — ${entry.explanation}`));
    vagueExplainerEl.appendChild(title);

    if (entry.options && entry.options.length > 0) {
        const optsWrap = document.createElement("div");
        optsWrap.className = "vague-explainer-options";
        for (const option of entry.options) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "vague-option-btn";
            btn.textContent = option;
            btn.addEventListener("click", () => addSharperQuestionFromVagueTerm(entry, matchedText, option, btn));
            optsWrap.appendChild(btn);
        }
        vagueExplainerEl.appendChild(optsWrap);
    }
}

function addSharperQuestionFromVagueTerm(entry, matchedText, option, clickedBtn) {
    const slug = entry.term.toLowerCase().replace(/\W+/g, "_");
    const sharperId = entry.decision_id ? `${entry.decision_id}.vague_${slug}` : `vague.${slug}`;
    const decisionLabel = entry.decision_id
        ? entry.decision_id.split(".").pop().replace(/_/g, " ")
        : matchedText;

    const sharperQuestion = {
        decision_id: sharperId,
        text: entry.decision_id
            ? `Can you confirm "${option}" for ${decisionLabel} (instead of "${matchedText}")?`
            : `Regarding "${matchedText}": can you confirm "${option}"?`,
        priority: entry.decision_id === "core.deadline" ? "Blocking" : "Important",
        reason: `Asked because "${matchedText}" is vague — narrowed down to "${option}".`,
        options: entry.options,
        source: "rules",
    };

    const existingIdx = (appState.questions || []).findIndex((q) => q.decision_id === sharperId);
    if (existingIdx >= 0) {
        appState.questions[existingIdx] = sharperQuestion;
    } else {
        appState.questions = [sharperQuestion, ...(appState.questions || [])];
    }

    dismissedQuestions.delete(sharperId);
    appState.dismissedQuestions = dismissedQuestions;
    selectedQuestionOptions[sharperId] = option;

    if (currentResponse) {
        currentResponse.questions = appState.questions;
        saveAnalysisToDB(currentResponse);
    }

    if (vagueExplainerEl) {
        vagueExplainerEl.querySelectorAll(".vague-option-btn").forEach((b) => {
            b.classList.toggle("selected", b === clickedBtn);
        });
    }

    renderQuestions(appState.questions);
    announce(`Added sharper question for ${matchedText}`);
    Toast.show(`Added question: "${option}"`);
}

function selectPointRow(decisionId, options = {}) {
    selectedDecisionId = decisionId;
    if (!options.keepVagueExplainer && activeTab !== "points") {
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

function setPointFilter(status) {
    activePointFilter = status || "all";
    syncFilterButtons();
    if (currentResponse) {
        renderPoints(appState.points || currentResponse.points || [], appState.brief?.fields || []);
    }
}

function syncFilterButtons() {
    document.querySelectorAll(".filter-btn[data-status]").forEach((btn) => {
        const isMatch = (btn.dataset.status || "all") === activePointFilter;
        btn.classList.toggle("active", isMatch);
        btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
    });
}

function formatDecisionLabel(decisionId, fieldLabelMap) {
    if (fieldLabelMap.has(decisionId)) return fieldLabelMap.get(decisionId);
    return decisionId.split(".").pop().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderPointsSummary(points) {
    if (!pointsSummaryEl) return;
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    for (const p of points || []) {
        if (p.verification_status === "Confirmed") confirmed += 1;
        else if (p.verification_status === "Unclear") unclear += 1;
        else if (p.verification_status === "Missing") missing += 1;
    }
    pointsSummaryEl.textContent = `${confirmed} Confirmed · ${unclear} Unclear · ${missing} Missing`;
}

function renderPoints(points, briefFieldsList) {
    renderPointsSummary(points);
    pointsTableBody.textContent = "";
    const fieldLabelMap = new Map((briefFieldsList || []).map((f) => [f.decision_id, f.label]));

    const statusOrder = { Confirmed: 0, Unclear: 1, "Needs confirmation": 2, Missing: 3 };
    const filteredPoints = (points || []).filter(
        (p) => activePointFilter === "all" || p.verification_status === activePointFilter
    );
    const sortedPoints = [...filteredPoints].sort(
        (a, b) => (statusOrder[a.verification_status] ?? 99) - (statusOrder[b.verification_status] ?? 99)
    );

    for (const point of sortedPoints) {
        const label = formatDecisionLabel(point.decision_id, fieldLabelMap);
        const row = document.createElement("tr");
        row.dataset.decisionId = point.decision_id;
        row.tabIndex = 0;
        if (point.decision_id === selectedDecisionId) row.classList.add("selected");

        const handleSelect = () => {
            if (editingPointId === point.decision_id) return;
            if (point.exact_text_span) {
                selectPointRow(point.decision_id);
            } else {
                selectedDecisionId = point.decision_id;
                renderPoints(points, briefFieldsList);
                announce(`No source quote for ${label}`);
            }
        };

        row.addEventListener("click", (e) => {
            if (e.target.closest(".point-edit-btn, .point-edit-input")) return;
            handleSelect();
        });

        row.addEventListener("keydown", (e) => {
            if (e.target.closest(".point-edit-input")) return;
            if (e.key === "ArrowDown") {
                e.preventDefault();
                row.nextElementSibling?.focus();
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                row.previousElementSibling?.focus();
            } else if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) {
                e.preventDefault();
                handleSelect();
            }
        });

        const decisionCell = document.createElement("td");
        decisionCell.textContent = label;
        row.appendChild(decisionCell);

        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");
        statusBadge.className = `status-badge status-${point.verification_status.toLowerCase().replace(/\s+/g, "-")}`;
        const sym = document.createElement("span");
        sym.className = "status-symbol";
        sym.setAttribute("aria-hidden", "true");
        sym.textContent = STATUS_SYMBOLS[point.verification_status] || "•";
        statusBadge.appendChild(sym);
        statusBadge.appendChild(document.createTextNode(` ${point.verification_status}`));
        statusCell.appendChild(statusBadge);

        if (point.source === "reply" || point.source === "client_response") {
            const ansBadge = document.createElement("span");
            ansBadge.className = "client-answer-badge";
            ansBadge.textContent = "Client answer";
            statusCell.appendChild(ansBadge);
        }
        row.appendChild(statusCell);

        const valueCell = document.createElement("td");
        const editedVal = appState.editedPoints?.[point.decision_id];
        const currentVal = editedVal ?? point.extracted_value ?? "";

        if (editingPointId === point.decision_id) {
            const input = document.createElement("input");
            input.type = "text";
            input.className = "point-edit-input";
            input.value = currentVal;
            input.setAttribute("aria-label", `Edit value for ${label}`);

            let committed = false;
            const commit = () => {
                if (committed) return;
                committed = true;
                saveInlinePointEdit(point, label, input.value.trim());
            };
            const cancel = () => {
                if (committed) return;
                committed = true;
                editingPointId = null;
                renderPoints(appState.points, appState.brief?.fields || []);
            };

            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    commit();
                } else if (e.key === "Escape") {
                    e.preventDefault();
                    cancel();
                }
            });
            input.addEventListener("blur", commit);
            valueCell.appendChild(input);
            setTimeout(() => {
                input.focus();
                input.select();
            }, 0);
        } else {
            valueCell.appendChild(document.createTextNode(currentVal || "—"));
            if (point.modality && point.modality !== "none") {
                const modTag = document.createElement("span");
                modTag.className = "modality-tag";
                modTag.textContent = point.modality;
                valueCell.appendChild(modTag);
            }
            if (editedVal || point.source === "user_edit") {
                const editedBadge = document.createElement("span");
                editedBadge.className = "user-edit-badge";
                editedBadge.textContent = "edited";
                valueCell.appendChild(editedBadge);
            }
            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.className = "point-edit-btn";
            editBtn.textContent = "Edit";
            editBtn.setAttribute("aria-label", `Edit ${label} value`);
            editBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                editingPointId = point.decision_id;
                renderPoints(appState.points, appState.brief?.fields || []);
            });
            valueCell.appendChild(editBtn);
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
        if (
            point.verification_status === "Missing" &&
            (!point.note || /^not mentioned in( the)? request$/i.test(point.note))
        ) {
            noteCell.textContent = "not mentioned in the request";
        } else {
            noteCell.textContent = point.note || "—";
        }
        row.appendChild(noteCell);

        pointsTableBody.appendChild(row);
    }
}

function saveInlinePointEdit(point, label, newValue) {
    editingPointId = null;
    const oldValue = appState.editedPoints?.[point.decision_id] ?? point.extracted_value ?? "To be confirmed";

    if (!newValue || newValue === oldValue) {
        renderPoints(appState.points, appState.brief?.fields || []);
        return;
    }

    // Preserve Trust Gate: NEVER auto-promote Missing/Unclear points to Confirmed or add to checklist
    appState.editedPoints[point.decision_id] = newValue;
    point.extracted_value = newValue;
    point.source = "user_edit";

    appState.editedBriefFields[point.decision_id] = newValue;
    const briefField = appState.brief?.fields?.find((f) => f.decision_id === point.decision_id);
    if (briefField) {
        briefField.value = newValue;
    }

    appState.changeLog.push({
        label,
        field: point.decision_id,
        oldStatus: point.verification_status,
        newStatus: "Edited",
        oldValue: oldValue || "To be confirmed",
        newValue,
        source: "user_edit",
        time: new Date().toLocaleTimeString(),
    });

    if (currentResponse) {
        currentResponse.points = appState.points;
        currentResponse.brief = appState.brief;
        saveAnalysisToDB(currentResponse);
    }

    renderPoints(appState.points, appState.brief?.fields || []);
    renderBrief(appState.brief);
    renderChangeLog(appState.changeLog);
    Toast.show(`Updated ${label}`);
}

function renderHiddenScope(hiddenScope) {
    const hiddenScopeCard = document.getElementById("hidden-scope-card");
    const count = (hiddenScope || []).length;
    if (hiddenScopeTabBtn) {
        hiddenScopeTabBtn.textContent = `Needs confirmation (${count})`;
    }

    if (!hiddenScope || count === 0) {
        hiddenScopeCard.classList.add("hidden");
        hiddenScopeList.textContent = "";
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
        addBtn.textContent = decision === "added" ? "Added to questions" : "Add to my questions";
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
            if (currentResponse) saveAnalysisToDB(currentResponse);
            renderHiddenScope(hiddenScope);
            Toast.show("Added to client questions");
        });

        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "btn btn-secondary";
        skipBtn.textContent = decision === "skipped" ? "Dismissed" : "N/A";
        skipBtn.disabled = decision === "skipped";
        skipBtn.addEventListener("click", () => {
            hiddenScopeDecisions[index] = "skipped";
            if (currentResponse) saveAnalysisToDB(currentResponse);
            renderHiddenScope(hiddenScope);
            Toast.show("Implied work marked N/A");
        });

        actionsDiv.appendChild(addBtn);
        actionsDiv.appendChild(skipBtn);
        li.appendChild(actionsDiv);

        hiddenScopeList.appendChild(li);
    });
}

function refreshMergeFollowUpIfActive() {
    const mergeSection = document.getElementById("merge-section");
    const followUpEl = document.getElementById("merge-follow-up");
    const mergeSuccessEl = document.getElementById("merge-success");
    const mergeTriggered =
        (followUpEl && (!followUpEl.classList.contains("hidden") || followUpEl.textContent.trim() !== "")) ||
        (mergeSuccessEl && !mergeSuccessEl.classList.contains("hidden"));
    if (mergeSection && !mergeSection.hidden && mergeTriggered && window._mergeUI) {
        window._mergeUI.showFollowUp(appState.questions || []);
    }
}

function handleUndoQuestionNA() {
    if (questionUndoStack.length === 0) return;
    const restoredId = questionUndoStack.pop();
    dismissedQuestions.delete(restoredId);
    appState.dismissedQuestions = dismissedQuestions;
    if (currentResponse) saveAnalysisToDB(currentResponse);
    renderQuestions(appState.questions || []);
    refreshMergeFollowUpIfActive();
    announce("Restored question");
    Toast.show("Question restored");
}

function renderQuestions(questions) {
    questionsList.textContent = "";
    const allQs = questions || [];
    const activeQs = allQs.filter((q) => !dismissedQuestions.has(q.decision_id));

    if (questionsTabBtn) {
        questionsTabBtn.textContent = `Questions (${activeQs.length})`;
    }
    if (undoNaBtn) {
        undoNaBtn.classList.toggle("hidden", questionUndoStack.length === 0);
    }

    if (allQs.length === 0) {
        questionCount.textContent = "No questions";
        return;
    }

    questionCount.textContent = `${activeQs.length} active of ${allQs.length} question${allQs.length !== 1 ? "s" : ""}`;

    // Omit N/A-dismissed items from #questions-list DOM so :empty shows "No open questions"
    for (const question of activeQs) {
        const li = document.createElement("li");
        li.className = "question";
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
        naBtn.textContent = "N/A";
        naBtn.setAttribute("aria-label", `Dismiss question about ${question.decision_id}`);
        naBtn.addEventListener("click", () => {
            dismissedQuestions.add(question.decision_id);
            questionUndoStack.push(question.decision_id);
            appState.dismissedQuestions = dismissedQuestions;
            if (currentResponse) saveAnalysisToDB(currentResponse);
            renderQuestions(allQs);
            refreshMergeFollowUpIfActive();
            announce("Question dismissed");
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
        appState.changeLog.push({
            label: field.label,
            field: question.decision_id,
            oldStatus,
            newStatus: "Resolved (tentative)",
            oldValue: oldVal,
            newValue: option,
            source: "Quick option",
            time: new Date().toLocaleTimeString(),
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
        if (briefGeneratedDateEl) briefGeneratedDateEl.textContent = "";
        return;
    }

    if (briefGeneratedDateEl) {
        if (!appState.generatedDate) {
            appState.generatedDate = formatDisplayDate(new Date());
        }
        briefGeneratedDateEl.textContent = `Generated: ${appState.generatedDate}`;
    }

    briefFields.textContent = "";
    checklistItems.textContent = "";

    const statusOrder = { Confirmed: 0, Unclear: 1, "Needs confirmation": 2, Missing: 3 };
    const sortedFields = [...(brief.fields || [])].sort(
        (a, b) => (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99)
    );

    for (const field of sortedFields) {
        const dt = document.createElement("dt");
        dt.className = "brief-field-label";
        dt.dataset.field = field.decision_id;
        dt.tabIndex = 0;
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
        dd.tabIndex = 0;
        dd.setAttribute("role", "button");
        dd.setAttribute("aria-label", `Edit ${dt.textContent}: ${effectiveValue}`);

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

    // Confirmed-only checklist
    const confirmedChecklist = Array.isArray(brief.checklist) ? brief.checklist : [];
    if (confirmedChecklist.length > 0) {
        for (const item of confirmedChecklist) {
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
        const timePart = entry.time ? ` at ${entry.time}` : "";
        li.textContent = `${entry.label}: ${entry.oldValue} (${entry.oldStatus}) -> ${entry.newValue} (${entry.newStatus}) [${entry.source}${timePart}]`;
        changeLogList.appendChild(li);
    }
}

function copyQuestions() {
    const questions = (appState.questions || []).filter((q) => !dismissedQuestions.has(q.decision_id));
    if (questions.length === 0) {
        Toast.show("No active questions to copy");
        return;
    }

    const format = questionToneSelect?.value || "numbered";
    let text = "";

    if (format === "numbered") {
        text = questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
    } else if (format === "whatsapp") {
        const lines = questions.map((q, i) => `*${i + 1}.* ${q.text}${q.priority === "Blocking" ? " _(Blocking)_" : ""}`);
        text = `Hi! Quick questions before we get started:\n\n${lines.join("\n")}`;
    } else if (format === "email") {
        const body = questions.map((q, i) => `${i + 1}. [${q.priority}] ${q.text}\n   (${q.reason})`).join("\n\n");
        text = `Hi,\n\nThanks for sharing your project details. Before I prepare the final plan, could you clarify these points?\n\n${body}\n\nBest regards`;
    } else if (format === "chat") {
        const body = questions.map((q, i) => `${i + 1}) ${q.text} [${q.priority}]`).join("\n");
        text = `Quick questions before we start:\n${body}`;
    } else {
        text = questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
    }

    navigator.clipboard.writeText(text).then(() => {
        Toast.show(`Copied (${format} format)`);
        announce("Copied");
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

// ===== Guided Clarification Form (One Question at a Time) + Final Checklist =====
let clarifyItems = [];
let clarifyIndex = 0;
let clarifyAnswers = {};
let clarifyListenersBound = false;
let clarifyCompletedOnce = false;
let checklistListenersBound = false;

const MULTI_SELECT_DECISIONS = new Set([
    "web.features",
    "payments",
    "shipping",
    "core.definition_of_done",
    "core.scope_boundary",
    "web.design_style",
    "web.responsive",
    "web.seo",
    "web.analytics",
    "web.tech_stack",
]);

const EXCLUSIVE_OPTIONS = new Set([
    "Not sure yet",
    "Not defined yet",
    "Nothing excluded",
    "No preference",
    "Not needed",
    "None needed",
]);

const MUTUALLY_EXCLUSIVE_GROUPS = {
    "web.responsive": [
        ["Mobile only", "Mobile + Desktop", "Mobile + Tablet + Desktop"],
    ],
    "web.seo": [
        ["Meta tags only", "Meta + sitemap + robots.txt", "Full technical SEO (schema, structured data, Core Web Vitals)"],
    ],
};

function isMultiSelectItem(item) {
    return item && item.kind === "question" && MULTI_SELECT_DECISIONS.has(item.id);
}

function parseMultiAnswer(value) {
    if (!value) return [];
    return value.split(",").map((s) => s.trim()).filter(Boolean);
}

function resolveMultiSelectConflicts(decisionId, selectedSet, toggledOpt) {
    if (EXCLUSIVE_OPTIONS.has(toggledOpt)) {
        return new Set([toggledOpt]);
    }
    for (const ex of EXCLUSIVE_OPTIONS) {
        selectedSet.delete(ex);
    }
    const groups = MUTUALLY_EXCLUSIVE_GROUPS[decisionId] || [];
    for (const group of groups) {
        if (group.includes(toggledOpt)) {
            for (const other of group) {
                if (other !== toggledOpt) selectedSet.delete(other);
            }
        }
    }
    return selectedSet;
}

function initClarifyForm(data) {
    const section = document.getElementById("clarify-form-section");
    const checklistSection = document.getElementById("final-checklist-section");
    if (!section || !data) return;

    const items = [];
    for (const hs of data.hidden_scope || []) {
        const label = hs.trigger_span?.text || (hs.implications && hs.implications[0]) || "Implied scope";
        items.push({
            id: `hidden:${label}`,
            kind: "hidden",
            badge: "Hidden scope",
            text: hs.question || `Should this project include ${label}?`,
            reason: hs.implications?.length ? `Implies: ${hs.implications.join(", ")}` : "Needs confirmation before adding to brief.",
            options: ["Yes, include it", "No, skip it", "Discuss later"],
        });
    }
    for (const q of data.questions || []) {
        if (dismissedQuestions.has(q.decision_id)) continue;
        items.push({
            id: q.decision_id,
            kind: "question",
            badge: q.priority || "Question",
            text: q.text,
            reason: q.reason || "",
            options: Array.isArray(q.options) ? q.options : [],
            source: q.source || "rules",
        });
    }

    clarifyItems = items;
    clarifyIndex = 0;
    clarifyAnswers = {};

    if (items.length === 0) {
        section.classList.add("hidden");
        renderFinalChecklist(data);
        return;
    }

    checklistSection?.classList.add("hidden");
    bindClarifyFormListeners();
    section.classList.remove("hidden");
    renderClarifyStep();
}

function bindClarifyFormListeners() {
    if (clarifyListenersBound) return;
    clarifyListenersBound = true;

    const prevBtn = document.getElementById("clarify-prev-btn");
    const skipBtn = document.getElementById("clarify-skip-btn");
    const nextBtn = document.getElementById("clarify-next-btn");
    const inputEl = document.getElementById("clarify-answer-input");

    prevBtn?.addEventListener("click", () => {
        saveCurrentClarifyAnswer();
        if (clarifyIndex > 0) {
            clarifyIndex -= 1;
            renderClarifyStep();
        }
    });

    skipBtn?.addEventListener("click", () => {
        const item = clarifyItems[clarifyIndex];
        if (item) delete clarifyAnswers[item.id];
        advanceClarifyForm();
    });

    nextBtn?.addEventListener("click", () => {
        saveCurrentClarifyAnswer();
        advanceClarifyForm();
    });

    inputEl?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            saveCurrentClarifyAnswer();
            advanceClarifyForm();
        }
    });
}

function saveCurrentClarifyAnswer() {
    const item = clarifyItems[clarifyIndex];
    const inputEl = document.getElementById("clarify-answer-input");
    if (!item || !inputEl) return;
    const val = inputEl.value.trim();
    if (val) clarifyAnswers[item.id] = val;
}

function renderClarifyStep() {
    const item = clarifyItems[clarifyIndex];
    if (!item) return;

    const progressText = document.getElementById("clarify-progress-text");
    const progressBar = document.getElementById("clarify-progress-bar");
    const badgeEl = document.getElementById("clarify-item-badge");
    const questionEl = document.getElementById("clarify-question-text");
    const reasonEl = document.getElementById("clarify-question-reason");
    const optionsEl = document.getElementById("clarify-options");
    const inputEl = document.getElementById("clarify-answer-input");
    const prevBtn = document.getElementById("clarify-prev-btn");
    const nextBtn = document.getElementById("clarify-next-btn");

    const total = clarifyItems.length;
    if (progressText) progressText.textContent = `Question ${clarifyIndex + 1} of ${total}`;
    if (progressBar) progressBar.style.width = `${Math.round(((clarifyIndex + 1) / total) * 100)}%`;

    if (badgeEl) {
        if (item.source === "ai") {
            badgeEl.textContent = `AI-suggested · ${item.badge}`;
            badgeEl.className = "pill pill-ai";
        } else {
            badgeEl.textContent = item.badge;
            badgeEl.className = "pill " + (
                item.kind === "hidden" ? "pill-needs-confirmation" :
                item.badge === "Blocking" ? "pill-missing" :
                item.badge === "Important" ? "pill-unclear" : "pill-confirmed"
            );
        }
    }

    const isMulti = isMultiSelectItem(item);
    if (questionEl) questionEl.textContent = item.text;
    if (reasonEl) {
        const baseReason = item.reason || "";
        reasonEl.textContent = isMulti
            ? (baseReason ? `${baseReason} · Select one or more options.` : "Select one or more options.")
            : baseReason;
    }

    if (inputEl) {
        inputEl.value = clarifyAnswers[item.id] || "";
        inputEl.placeholder = isMulti
            ? "Pick one or more options above, or type comma-separated values..."
            : "Type your answer or pick an option above...";
        inputEl.focus();
    }

    // Vague-Term Resolver & AI Option Tailoring:
    // - Always available for vague/unclear terms (rules KB or AI)
    // - Available on ANY question when the user has opted into AI (tailors options to the prompt)
    const resolverWrap = document.getElementById("clarify-vague-resolver");
    const resolveBtn = document.getElementById("clarify-resolve-btn");
    const resolveSource = document.getElementById("clarify-resolve-source");
    if (resolverWrap && resolveBtn && resolveSource) {
        const matchingPoint = (currentResponse?.points || []).find((p) => p.decision_id === item.id);
        const vagueMatch = matchingPoint?.note?.match(/'([^']+)'\s*\((?:vague|hedge)\)/i);
        const ambiguousTerm = vagueMatch ? vagueMatch[1] : (item.kind === "question" && matchingPoint?.verification_status === "Unclear" && matchingPoint?.extracted_value ? matchingPoint.extracted_value : null);
        const canTailorWithAI = aiOptIn && item.kind === "question";

        if (ambiguousTerm || canTailorWithAI) {
            const targetTerm = ambiguousTerm || item.text;
            resolverWrap.classList.remove("hidden");
            resolveSource.textContent = ambiguousTerm
                ? `Ambiguous wording: "${ambiguousTerm}"`
                : "Tailor options to this specific request";
            resolveBtn.disabled = false;
            resolveBtn.textContent = aiOptIn
                ? (ambiguousTerm ? "✨ Suggest sharper options (AI)" : "✨ Tailor options (AI)")
                : "Suggest concrete options";
            resolveBtn.onclick = async () => {
                resolveBtn.disabled = true;
                resolveBtn.textContent = "Tailoring...";
                try {
                    const res = await fetch(`${API_BASE}/resolve-vague`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            term: targetTerm,
                            decision_id: item.id,
                            text: currentResponse?.masked_text || requestInput?.value || "",
                            domain: appState.domain || null,
                            use_ai: aiOptIn,
                        }),
                    });
                    if (res.ok) {
                        const resolved = await res.json();
                        if (reasonEl && resolved.explanation) reasonEl.textContent = resolved.explanation;
                        if (questionEl && resolved.question && resolved.source === "ai") questionEl.textContent = resolved.question;
                        if (Array.isArray(resolved.options) && resolved.options.length > 0) {
                            item.options = resolved.options;
                            renderClarifyStep();
                        }
                        const updatedSource = document.getElementById("clarify-resolve-source");
                        if (updatedSource) {
                            updatedSource.textContent = resolved.source === "ai"
                                ? `Refined by AI (${resolved.model})`
                                : "Concrete options from KB (rules-only)";
                        }
                    }
                } catch {
                    resolveSource.textContent = "Could not load suggestions — using existing options";
                } finally {
                    resolveBtn.disabled = false;
                    resolveBtn.textContent = aiOptIn
                        ? (ambiguousTerm ? "✨ Suggest sharper options (AI)" : "✨ Tailor options (AI)")
                        : "Suggest concrete options";
                }
            };
        } else {
            resolverWrap.classList.add("hidden");
            resolveSource.textContent = "";
        }
    }

    if (optionsEl) {
        optionsEl.textContent = "";
        const selectedSet = new Set(isMulti ? parseMultiAnswer(clarifyAnswers[item.id]) : (clarifyAnswers[item.id] ? [clarifyAnswers[item.id]] : []));
        for (const opt of item.options) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "clarify-option-btn" + (selectedSet.has(opt) ? " selected" : "");
            btn.setAttribute("aria-pressed", selectedSet.has(opt) ? "true" : "false");
            btn.textContent = opt;
            btn.addEventListener("click", () => {
                if (isMulti) {
                    let current = new Set(parseMultiAnswer(inputEl?.value || clarifyAnswers[item.id] || ""));
                    if (current.has(opt)) {
                        current.delete(opt);
                    } else {
                        current.add(opt);
                        current = resolveMultiSelectConflicts(item.id, current, opt);
                    }
                    const joined = Array.from(current).join(", ");
                    if (joined) clarifyAnswers[item.id] = joined;
                    else delete clarifyAnswers[item.id];
                    if (inputEl) inputEl.value = joined;
                    optionsEl.querySelectorAll(".clarify-option-btn").forEach((b) => {
                        const isSel = current.has(b.textContent);
                        b.classList.toggle("selected", isSel);
                        b.setAttribute("aria-pressed", isSel ? "true" : "false");
                    });
                } else {
                    clarifyAnswers[item.id] = opt;
                    if (inputEl) inputEl.value = opt;
                    optionsEl.querySelectorAll(".clarify-option-btn").forEach((b) => {
                        b.classList.remove("selected");
                        b.setAttribute("aria-pressed", "false");
                    });
                    btn.classList.add("selected");
                    btn.setAttribute("aria-pressed", "true");
                }
            });
            optionsEl.appendChild(btn);
        }
    }

    if (prevBtn) prevBtn.disabled = clarifyIndex === 0;
    if (nextBtn) nextBtn.textContent = clarifyIndex === total - 1 ? "Review Checklist ✓" : "Next →";
}

async function advanceClarifyForm() {
    if (clarifyIndex < clarifyItems.length - 1) {
        clarifyIndex += 1;
        renderClarifyStep();
        return;
    }

    const lines = [];
    for (const item of clarifyItems) {
        const answer = clarifyAnswers[item.id];
        if (!answer) continue;
        lines.push(`${item.text} ${answer}.`);
    }

    const nextBtn = document.getElementById("clarify-next-btn");
    if (lines.length > 0) {
        const replyText = lines.join(" ");
        if (nextBtn) {
            nextBtn.disabled = true;
            nextBtn.textContent = "Building checklist...";
        }

        try {
            const merged = await callMergeAPI({
                reply_text: replyText,
                domain: appState.domain || (currentResponse.detected_domains && currentResponse.detected_domains[0]) || null,
                previous_points: currentResponse.points || [],
                questions: currentResponse.questions || [],
            });
            if (merged) {
                const updatedFields = (merged.brief?.fields || currentResponse.brief?.fields || []).map((f) => ({ ...f }));
                for (const item of clarifyItems) {
                    const ans = clarifyAnswers[item.id];
                    if (!ans) continue;
                    if (item.kind === "question") {
                        const field = updatedFields.find((f) => f.decision_id === item.id);
                        if (field) {
                            field.value = ans;
                            field.status = "Confirmed";
                        }
                    }
                }
                const rebuiltChecklist = updatedFields
                    .filter((f) => f.status === "Confirmed")
                    .map((f) => `${f.label}: ${f.value}`);

                currentResponse = {
                    ...currentResponse,
                    points: merged.merged_points || currentResponse.points,
                    questions: merged.updated_questions || currentResponse.questions,
                    brief: {
                        fields: updatedFields,
                        checklist: rebuiltChecklist,
                    },
                };
                updateAppStateFromResponse(currentResponse);
                saveAnalysisToDB(currentResponse);
            }
        } catch (err) {
            Toast.show("Could not merge answers: " + err.message);
        } finally {
            if (nextBtn) {
                nextBtn.disabled = false;
                nextBtn.textContent = "Review Checklist ✓";
            }
        }
    }

    clarifyCompletedOnce = true;
    document.getElementById("clarify-form-section")?.classList.add("hidden");
    renderFinalChecklist(currentResponse);
    document.getElementById("final-checklist-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function downloadContractPDF() {
    if (!currentResponse) {
        Toast.show("No brief to export");
        return;
    }
    try {
        const res = await fetch(`${API_BASE}/export`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                version: currentResponse,
                format: "pdf",
                include_checklist: true,
            }),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        const binaryStr = atob(data.content);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = data.filename || "project-brief-contract.pdf";
        a.click();
        URL.revokeObjectURL(url);
        Toast.show("Contract PDF downloaded");
    } catch (err) {
        Toast.show("PDF export failed: " + err.message);
    }
}

function buildFreelancerCopyText(data) {
    if (!data?.brief) return "";
    const fields = data.brief.fields || [];
    const confirmed = fields.filter((f) => f.status === "Confirmed");
    const needs = fields.filter((f) => f.status === "Needs confirmation" || f.status === "Unclear");
    const missing = fields.filter((f) => f.status === "Missing");

    const lines = ["PROJECT BRIEF SUMMARY", "=====================", ""];
    if (data.detected_domains?.length) {
        lines.push(`Project Type: ${data.detected_domains.join(", ")}`, "");
    }
    if (confirmed.length) {
        lines.push("CONFIRMED SCOPE:");
        for (const f of confirmed) lines.push(`- [x] ${f.label}: ${f.value}`);
        lines.push("");
    }
    if (needs.length || data.hidden_scope?.length) {
        lines.push("NEEDS CONFIRMATION:");
        for (const f of needs) lines.push(`- [?] ${f.label}: ${f.value}`);
        for (const hs of data.hidden_scope || []) {
            lines.push(`- [?] ${hs.trigger_span?.text || "Implied scope"}: ${hs.question}`);
        }
        lines.push("");
    }
    if (missing.length) {
        lines.push("MISSING / TO BE CONFIRMED:");
        for (const f of missing) lines.push(`- [ ] ${f.label}: ${f.value}`);
        lines.push("");
    }
    lines.push("Note: Items marked Missing or Needs confirmation are excluded until agreed in writing.");
    return lines.join("\n");
}

async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (!ok) throw new Error("Copy command rejected");
    return true;
}

function bindChecklistActions() {
    if (checklistListenersBound) return;
    checklistListenersBound = true;

    document.getElementById("checklist-back-to-form-btn")?.addEventListener("click", () => {
        if (!currentResponse) return;
        clarifyCompletedOnce = false;
        initClarifyForm(currentResponse);
        document.getElementById("clarify-form-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    document.getElementById("checklist-download-pdf-btn")?.addEventListener("click", downloadContractPDF);

    document.getElementById("checklist-copy-freelancer-btn")?.addEventListener("click", async () => {
        const text = buildFreelancerCopyText(currentResponse);
        try {
            await copyTextToClipboard(text);
            Toast.show("Copied brief for freelancer!");
        } catch {
            Toast.show("Could not access clipboard");
        }
    });

    document.getElementById("checklist-save-version-btn")?.addEventListener("click", saveVersionSnapshot);
    document.getElementById("checklist-share-btn")?.addEventListener("click", createAndShowShareLink);
    document.getElementById("diff-compare-btn")?.addEventListener("click", compareSelectedVersions);
}

async function saveVersionSnapshot() {
    if (!currentResponse) {
        Toast.show("Analyse a request first");
        return;
    }
    const label = prompt("Version label (optional):", `Draft ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
    if (label === null) return;
    try {
        const res = await fetch(`${API_BASE}/versions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...currentResponse,
                session_id: currentSessionId,
                label: label.trim() || "Untitled snapshot",
                source: currentResponse.meta?.engine === "rules+ai" ? "ai_enhanced" : "manual",
            }),
        });
        if (!res.ok) throw new Error(await res.text());
        const saved = await res.json();
        currentResponse.version_id = saved.version_id;
        Toast.show(`Saved ${saved.version_meta?.label || saved.version_id}`);
        await refreshVersionHistory();
    } catch (err) {
        Toast.show("Could not save version: " + err.message);
    }
}

async function refreshVersionHistory() {
    const card = document.getElementById("version-history-card");
    const listEl = document.getElementById("version-history-list");
    const fromSel = document.getElementById("diff-from-select");
    const toSel = document.getElementById("diff-to-select");
    if (!card || !listEl || !fromSel || !toSel) return;

    try {
        const res = await fetch(`${API_BASE}/versions?session_id=${encodeURIComponent(currentSessionId)}`);
        if (!res.ok) return;
        const data = await res.json();
        const versions = data.versions || [];

        if (versions.length === 0) {
            card.classList.add("hidden");
            return;
        }
        card.classList.remove("hidden");
        listEl.textContent = "";
        fromSel.textContent = "";
        toSel.textContent = "";

        for (const v of versions) {
            const label = v.version_meta?.label || v.version_id;
            const dateStr = v.version_meta?.created_at ? new Date(v.version_meta.created_at).toLocaleString() : "";

            // Populate diff dropdowns
            const o1 = document.createElement("option");
            o1.value = v.version_id;
            o1.textContent = `${label} (${v.version_id.slice(0, 6)})`;
            fromSel.appendChild(o1);
            const o2 = o1.cloneNode(true);
            toSel.appendChild(o2);

            const row = document.createElement("div");
            row.className = "version-row";

            const meta = document.createElement("div");
            meta.className = "version-row-meta";
            const title = document.createElement("span");
            title.className = "version-row-title";
            title.textContent = label;
            const sub = document.createElement("span");
            sub.className = "version-row-sub";
            sub.textContent = `${v.version_id} · ${dateStr} · ${v.version_meta?.confirmed_count ?? 0} confirmed · ${v.version_meta?.questions_count ?? 0} questions`;
            meta.append(title, sub);

            const actions = document.createElement("div");
            actions.className = "version-row-actions";

            const loadBtn = document.createElement("button");
            loadBtn.type = "button";
            loadBtn.className = "btn btn-secondary";
            loadBtn.textContent = "Load";
            loadBtn.addEventListener("click", async () => {
                const lr = await fetch(`${API_BASE}/versions/${encodeURIComponent(v.version_id)}?session_id=${encodeURIComponent(currentSessionId)}`);
                if (!lr.ok) return Toast.show("Could not load version");
                currentResponse = await lr.json();
                clarifyCompletedOnce = true;
                updateAppStateFromResponse(currentResponse);
                renderFinalChecklist(currentResponse);
                saveAnalysisToDB(currentResponse);
                Toast.show(`Loaded ${label}`);
            });

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "btn btn-secondary";
            delBtn.textContent = "Delete";
            delBtn.addEventListener("click", async () => {
                if (!confirm(`Delete version "${label}"?`)) return;
                const dr = await fetch(`${API_BASE}/versions/${encodeURIComponent(v.version_id)}?session_id=${encodeURIComponent(currentSessionId)}`, { method: "DELETE" });
                if (dr.ok) {
                    Toast.show("Version deleted");
                    await refreshVersionHistory();
                }
            });

            actions.append(loadBtn, delBtn);
            row.append(meta, actions);
            listEl.appendChild(row);
        }

        if (versions.length >= 2) {
            fromSel.selectedIndex = 1;
            toSel.selectedIndex = 0;
        }
    } catch {
        // ignore offline errors
    }
}

async function compareSelectedVersions() {
    const fromId = document.getElementById("diff-from-select")?.value;
    const toId = document.getElementById("diff-to-select")?.value;
    const outEl = document.getElementById("version-diff-output");
    if (!fromId || !toId || !outEl) return;
    if (fromId === toId) {
        Toast.show("Pick two different versions to compare");
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/diff`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                session_id: currentSessionId,
                from_version_id: fromId,
                to_version_id: toId,
            }),
        });
        if (!res.ok) throw new Error(await res.text());
        const diff = await res.json();

        outEl.textContent = "";
        outEl.classList.remove("hidden");

        const summary = document.createElement("p");
        summary.className = "hint";
        summary.textContent = `Summary: ${diff.summary}`;
        outEl.appendChild(summary);

        const changed = (diff.field_diffs || []).filter((d) => d.change_type !== "unchanged");
        if (changed.length === 0) {
            const none = document.createElement("p");
            none.className = "hint";
            none.textContent = "No brief field changes between these two versions.";
            outEl.appendChild(none);
            return;
        }

        for (const d of changed) {
            const row = document.createElement("div");
            row.className = `diff-row ${d.change_type}`;
            const title = document.createElement("div");
            title.className = "diff-row-title";
            title.textContent = `${d.label} (${d.change_type})`;
            const detail = document.createElement("div");
            detail.className = "diff-row-detail";
            detail.textContent = `${d.old_value ?? "—"} [${d.old_status ?? "—"}]  →  ${d.new_value ?? "—"} [${d.new_status ?? "—"}]`;
            row.append(title, detail);
            outEl.appendChild(row);
        }
    } catch (err) {
        Toast.show("Could not compute diff: " + err.message);
    }
}

async function createAndShowShareLink() {
    if (!currentResponse) {
        Toast.show("Analyse a request first");
        return;
    }
    try {
        const res = await fetch(`${API_BASE}/share`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                version: {
                    ...currentResponse,
                    session_id: currentSessionId,
                },
                expires_in_days: 7,
            }),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        const shareUrl = new URL(data.url, window.location.origin).href;

        const modal = document.createElement("dialog");
        modal.className = "modal";

        const content = document.createElement("div");
        content.className = "modal-content";

        const header = document.createElement("header");
        header.className = "modal-header";
        const h2 = document.createElement("h2");
        h2.className = "section-title";
        h2.textContent = "Share Read-Only Brief";
        const closeX = document.createElement("button");
        closeX.type = "button";
        closeX.className = "modal-close";
        closeX.setAttribute("aria-label", "Close");
        closeX.textContent = "✕";
        header.append(h2, closeX);

        const body = document.createElement("div");
        body.className = "modal-body";
        const desc = document.createElement("p");
        desc.className = "modal-description";
        desc.textContent = `Read-only link (PII-masked snapshot). Expires ${new Date(data.expires_at).toLocaleDateString()}.`;
        const linkInput = document.createElement("input");
        linkInput.type = "text";
        linkInput.readOnly = true;
        linkInput.className = "share-link-box";
        linkInput.value = shareUrl;
        body.append(desc, linkInput);

        const footer = document.createElement("footer");
        footer.className = "modal-footer";
        const openBtn = document.createElement("a");
        openBtn.href = shareUrl;
        openBtn.target = "_blank";
        openBtn.rel = "noopener noreferrer";
        openBtn.className = "btn btn-secondary";
        openBtn.textContent = "Open Link";
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "btn btn-primary";
        copyBtn.textContent = "Copy Link";
        copyBtn.addEventListener("click", async () => {
            try {
                await copyTextToClipboard(shareUrl);
                Toast.show("Share link copied!");
            } catch {
                linkInput.select();
                Toast.show("Select and copy the link");
            }
        });
        footer.append(openBtn, copyBtn);

        content.append(header, body, footer);
        modal.appendChild(content);
        document.body.appendChild(modal);

        const dismiss = () => {
            if (modal.open && typeof modal.close === "function") modal.close();
            modal.remove();
        };
        closeX.addEventListener("click", dismiss);
        modal.addEventListener("click", (e) => { if (e.target === modal) dismiss(); });

        if (typeof modal.showModal === "function") modal.showModal();
        else modal.setAttribute("open", "");
        linkInput.select();
    } catch (err) {
        Toast.show("Could not create share link: " + err.message);
    }
}

function renderFinalChecklist(data) {
    const section = document.getElementById("final-checklist-section");
    const groupsEl = document.getElementById("final-checklist-groups");
    const pillsEl = document.getElementById("checklist-summary-pills");
    if (!section || !groupsEl || !data?.brief) return;

    bindChecklistActions();
    section.classList.remove("hidden");
    refreshVersionHistory();

    const fields = data.brief.fields || [];
    const confirmed = fields.filter((f) => f.status === "Confirmed");
    const needs = fields.filter((f) => f.status === "Needs confirmation" || f.status === "Unclear");
    const missing = fields.filter((f) => f.status === "Missing");

    if (pillsEl) {
        pillsEl.textContent = "";
        for (const [cls, txt] of [
            ["pill-confirmed", `Confirmed: ${confirmed.length}`],
            ["pill-needs-confirmation", `Needs confirmation: ${needs.length}`],
            ["pill-missing", `Missing: ${missing.length}`],
        ]) {
            const p = document.createElement("span");
            p.className = `pill ${cls}`;
            p.textContent = txt;
            pillsEl.appendChild(p);
        }
    }

    groupsEl.textContent = "";
    const groups = [
        { title: "Confirmed", items: confirmed, emptyText: "No confirmed items yet — click Edit on any item to confirm it." },
        { title: "Needs confirmation / Unclear", items: needs, emptyText: "None." },
        { title: "Missing", items: missing, emptyText: "Nothing missing!" },
    ];

    for (const g of groups) {
        const gDiv = document.createElement("div");
        gDiv.className = "checklist-group";

        const h4 = document.createElement("h4");
        h4.className = "checklist-group-title";
        h4.textContent = `${g.title} (${g.items.length})`;
        gDiv.appendChild(h4);

        const listDiv = document.createElement("div");
        listDiv.className = "checklist-group-list";

        if (g.items.length === 0) {
            const empty = document.createElement("p");
            empty.className = "hint";
            empty.textContent = g.emptyText;
            listDiv.appendChild(empty);
        } else {
            for (const field of g.items) {
                const statusSlug = field.status.toLowerCase().replace(/\s+/g, "-");
                const row = document.createElement("div");
                row.className = `checklist-row status-${statusSlug}`;

                const main = document.createElement("div");
                main.className = "checklist-row-main";
                const lbl = document.createElement("span");
                lbl.className = "checklist-row-label";
                lbl.textContent = field.label;

                // Show importance badge if this item has an open/asked question (Blocking / Important / Nice to have)
                const matchedQ = (data.questions || []).find((q) => q.decision_id === field.decision_id);
                if (matchedQ && field.status !== "Confirmed") {
                    const impBadge = document.createElement("span");
                    impBadge.className = "pill " + (
                        matchedQ.priority === "Blocking" ? "pill-missing" :
                        matchedQ.priority === "Important" ? "pill-unclear" : "pill-confirmed"
                    );
                    impBadge.style.marginLeft = "8px";
                    impBadge.textContent = matchedQ.priority;
                    lbl.appendChild(impBadge);
                }

                const val = document.createElement("span");
                val.className = "checklist-row-value";
                val.textContent = field.value || "To be confirmed";
                main.append(lbl, val);

                if (matchedQ && matchedQ.reason && field.status !== "Confirmed") {
                    const reasonEl = document.createElement("span");
                    reasonEl.className = "checklist-row-meta";
                    reasonEl.textContent = matchedQ.reason;
                    main.appendChild(reasonEl);
                }

                // Show exact-span quote, modality, negation, and provenance from the matching EvidenceItem
                const pt = (data.points || []).find((p) => p.decision_id === field.decision_id);
                if (pt) {
                    const metaParts = [];
                    if (pt.exact_text_span?.text) metaParts.push(`Quote: "${pt.exact_text_span.text}"`);
                    if (pt.modality && pt.modality !== "none") metaParts.push(pt.modality);
                    if (pt.negation_status) metaParts.push("negated");
                    if (pt.source) metaParts.push(`source: ${pt.source}`);
                    if (pt.note && pt.note !== "Not mentioned in request") {
                        const isInternalSpanErr = pt.note.startsWith("Span verification failed");
                        if (!isInternalSpanErr || field.status !== "Confirmed") {
                            metaParts.push(isInternalSpanErr ? "Re-verify quote" : pt.note);
                        }
                    }
                    if (metaParts.length > 0) {
                        const meta = document.createElement("span");
                        meta.className = "checklist-row-meta";
                        meta.textContent = metaParts.join(" · ");
                        main.appendChild(meta);
                    }
                }

                const actions = document.createElement("div");
                actions.className = "checklist-row-actions";
                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.className = "btn btn-secondary";
                editBtn.textContent = "Edit";
                actions.appendChild(editBtn);

                row.append(main, actions);

                editBtn.addEventListener("click", () => {
                    const existing = row.querySelector(".checklist-edit-form");
                    if (existing) {
                        existing.remove();
                        return;
                    }
                    const form = document.createElement("div");
                    form.className = "checklist-edit-form";

                    const input = document.createElement("input");
                    input.type = "text";
                    input.className = "brief-edit-input";
                    input.value = field.value === "To be confirmed" ? "" : (field.value || "");
                    input.placeholder = `Enter ${field.label.toLowerCase()}...`;

                    const optsWrap = document.createElement("div");
                    optsWrap.className = "clarify-options";
                    optsWrap.style.width = "100%";

                    const renderEditPills = (optionsList) => {
                        optsWrap.textContent = "";
                        const isMulti = MULTI_SELECT_DECISIONS.has(field.decision_id);
                        const currentSet = new Set(isMulti ? parseMultiAnswer(input.value) : (input.value ? [input.value] : []));
                        for (const optText of optionsList || []) {
                            const pill = document.createElement("button");
                            pill.type = "button";
                            pill.className = "clarify-option-btn" + (currentSet.has(optText) ? " selected" : "");
                            pill.textContent = optText;
                            pill.addEventListener("click", () => {
                                if (isMulti) {
                                    let nextSet = new Set(parseMultiAnswer(input.value));
                                    if (nextSet.has(optText)) {
                                        nextSet.delete(optText);
                                    } else {
                                        nextSet.add(optText);
                                        nextSet = resolveMultiSelectConflicts(field.decision_id, nextSet, optText);
                                    }
                                    input.value = Array.from(nextSet).join(", ");
                                    optsWrap.querySelectorAll(".clarify-option-btn").forEach((b) => {
                                        b.classList.toggle("selected", nextSet.has(b.textContent));
                                    });
                                } else {
                                    input.value = optText;
                                    optsWrap.querySelectorAll(".clarify-option-btn").forEach((b) => {
                                        b.classList.remove("selected");
                                    });
                                    pill.classList.add("selected");
                                }
                            });
                            optsWrap.appendChild(pill);
                        }
                    };

                    if (matchedQ && Array.isArray(matchedQ.options) && matchedQ.options.length > 0) {
                        renderEditPills(matchedQ.options);
                        form.appendChild(optsWrap);
                    }

                    // AI Option Fixer button inside checklist edit form
                    const aiFixBtn = document.createElement("button");
                    aiFixBtn.type = "button";
                    aiFixBtn.className = "btn btn-secondary clarify-resolve-btn";
                    aiFixBtn.textContent = aiOptIn ? "✨ Tailor options (AI)" : "Suggest options";
                    aiFixBtn.addEventListener("click", async () => {
                        aiFixBtn.disabled = true;
                        aiFixBtn.textContent = "Tailoring...";
                        try {
                            const res = await fetch(`${API_BASE}/resolve-vague`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    term: matchedQ?.text || field.label,
                                    decision_id: field.decision_id,
                                    text: currentResponse?.masked_text || requestInput?.value || "",
                                    domain: appState.domain || null,
                                    use_ai: aiOptIn,
                                }),
                            });
                            if (res.ok) {
                                const resolved = await res.json();
                                if (Array.isArray(resolved.options) && resolved.options.length > 0) {
                                    if (matchedQ) matchedQ.options = resolved.options;
                                    if (!optsWrap.parentNode) form.insertBefore(optsWrap, form.firstChild);
                                    renderEditPills(resolved.options);
                                    Toast.show(resolved.source === "ai" ? `Options tailored by AI` : "Loaded concrete options");
                                }
                            }
                        } catch {
                            Toast.show("Could not load AI options");
                        } finally {
                            aiFixBtn.disabled = false;
                            aiFixBtn.textContent = aiOptIn ? "✨ Tailor options (AI)" : "Suggest options";
                        }
                    });
                    form.appendChild(aiFixBtn);

                    const select = document.createElement("select");
                    select.className = "select";
                    for (const st of ["Confirmed", "Needs confirmation", "Unclear", "Missing"]) {
                        const opt = document.createElement("option");
                        opt.value = st;
                        opt.textContent = st;
                        if (st === field.status) opt.selected = true;
                        select.appendChild(opt);
                    }

                    const saveBtn = document.createElement("button");
                    saveBtn.type = "button";
                    saveBtn.className = "btn btn-primary";
                    saveBtn.textContent = "Save";
                    saveBtn.addEventListener("click", () => {
                        const newVal = input.value.trim();
                        field.value = newVal || "To be confirmed";
                        field.status = newVal && select.value === "Missing" ? "Confirmed" : select.value;
                        currentResponse.brief.checklist = currentResponse.brief.fields
                            .filter((f) => f.status === "Confirmed")
                            .map((f) => `${f.label}: ${f.value}`);
                        saveAnalysisToDB(currentResponse);
                        renderFinalChecklist(currentResponse);
                        Toast.show(`Updated ${field.label}`);
                    });

                    form.append(input, select, saveBtn);
                    row.appendChild(form);
                    input.focus();
                });

                listDiv.appendChild(row);
            }
        }

        gDiv.appendChild(listDiv);
        groupsEl.appendChild(gDiv);
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
