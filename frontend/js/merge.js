/**
 * Merge UI Module
 * Handles client reply input, submit, change log computation, and follow-up display.
 */
export class MergeUI {
    constructor(api, state, render) {
        this.api = api;
        this.state = state;
        this.render = render;
        this.container = document.getElementById("merge-section");
        this.replyInput = document.getElementById("client-reply");
        this.submitBtn = document.getElementById("merge-submit");
        this.isMerging = false;
        this.bindEvents();
    }

    bindEvents() {
        this.submitBtn?.addEventListener("click", () => this.handleMerge());
        this.replyInput?.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                this.handleMerge();
            }
        });
    }

    async handleMerge() {
        if (this.isMerging) return;

        const replyText = this.replyInput?.value.trim();
        if (!replyText) {
            this.showError("Please enter a client reply");
            return;
        }

        this.isMerging = true;
        this.setLoading(true);
        this.hideError();

        const previousPoints = this.state.points || [];
        const prevById = new Map(previousPoints.map((p) => [p.decision_id, p]));
        const labelById = new Map((this.state.brief?.fields || []).map((f) => [f.decision_id, f.label]));

        try {
            const response = await this.api.merge({
                reply_text: replyText,
                domain: this.state.domain,
                previous_points: previousPoints,
                questions: this.state.questions || [],
            });

            this.state.points = response.merged_points || [];
            this.state.questions = response.updated_questions || [];
            this.state.brief = response.brief || null;

            const newChanges = [];
            for (const item of this.state.points) {
                const prev = prevById.get(item.decision_id);
                const statusChanged = !prev || prev.verification_status !== item.verification_status;
                const valueChanged = !prev || prev.extracted_value !== item.extracted_value;
                if (item.source === "reply" && (statusChanged || valueChanged)) {
                    newChanges.push({
                        label: labelById.get(item.decision_id) || item.decision_id,
                        oldStatus: prev ? prev.verification_status : "Missing",
                        newStatus: item.verification_status,
                        oldValue: prev?.extracted_value || "To be confirmed",
                        newValue: item.extracted_value || "To be confirmed",
                        source: "Client answer",
                        time: new Date().toLocaleTimeString(),
                    });
                }
            }
            if (newChanges.length > 0) {
                this.state.changeLog = [...(this.state.changeLog || []), ...newChanges];
            }

            if (this.state.currentResponse) {
                this.state.currentResponse = {
                    ...this.state.currentResponse,
                    points: this.state.points,
                    questions: this.state.questions,
                    brief: this.state.brief,
                };
            }

            this.render.all(this.state);
            const answered = Number(response.answered_count) || 0;
            const total = Number(response.total_questions) || 0;
            if (answered > 0) {
                this.showSuccess(`Merged reply: ${answered} of ${total} questions confirmed.`);
            } else if (newChanges.length > 0) {
                this.showSuccess(`Merged reply: 0 confirmed (${newChanges.length} updated as Unclear — needs confirmation).`);
            } else {
                this.showSuccess("Merged reply: no questions confirmed yet.");
            }
            this.showFollowUp(this.state.questions);
            this.replyInput.value = "";
        } catch (err) {
            this.showError(err.message || "Merge failed");
        } finally {
            this.isMerging = false;
            this.setLoading(false);
        }
    }

    setLoading(loading) {
        if (!this.submitBtn || !this.replyInput) return;
        this.submitBtn.disabled = loading;
        this.submitBtn.textContent = loading ? "Merging..." : "Merge";
        this.replyInput.disabled = loading;
    }

    showError(msg) {
        const el = document.getElementById("merge-error");
        if (el) {
            el.textContent = msg;
            el.classList.remove("hidden");
        }
    }

    hideError() {
        const el = document.getElementById("merge-error");
        if (el) el.classList.add("hidden");
    }

    showSuccess(msg) {
        const el = document.getElementById("merge-success");
        if (el) {
            el.textContent = msg;
            el.classList.remove("hidden");
        }
    }

    showFollowUp(questions) {
        const el = document.getElementById("merge-follow-up");
        if (!el) return;
        const rawDismissed = this.state.dismissedQuestions;
        const dismissed = rawDismissed instanceof Set
            ? rawDismissed
            : new Set(Array.isArray(rawDismissed) ? rawDismissed : []);
        const activeQuestions = (questions || []).filter((q) => !dismissed.has(q.decision_id));
        const blocking = activeQuestions.filter((q) => q.priority === "Blocking");
        if (blocking.length > 0) {
            const list = blocking.map((q) => q.text).join(" · ");
            el.textContent = `Still open (${blocking.length} Blocking): ${list}`;
            el.classList.remove("hidden");
        } else if (activeQuestions.length > 0) {
            el.textContent = `${activeQuestions.length} non-blocking question${activeQuestions.length > 1 ? "s" : ""} remain.`;
            el.classList.remove("hidden");
        } else {
            el.textContent = "All questions resolved — brief is ready to copy or download.";
            el.classList.remove("hidden");
        }
    }
}
