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
        const replyText = this.replyInput?.value.trim();
        if (!replyText) {
            this.showError("Please enter a client reply");
            return;
        }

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
                    });
                }
            }
            if (newChanges.length > 0) {
                this.state.changeLog = [...newChanges, ...(this.state.changeLog || [])];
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
            this.showSuccess(`Merged reply: ${response.answered_count} of ${response.total_questions} questions confirmed.`);
            this.showFollowUp(this.state.questions);
            this.replyInput.value = "";
        } catch (err) {
            this.showError(err.message || "Merge failed");
        } finally {
            this.setLoading(false);
        }
    }

    setLoading(loading) {
        if (!this.submitBtn || !this.replyInput) return;
        this.submitBtn.disabled = loading;
        this.submitBtn.textContent = loading ? "Merging..." : "Merge reply";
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
        const blocking = (questions || []).filter((q) => q.priority === "Blocking");
        if (blocking.length > 0) {
            el.textContent = `${blocking.length} blocking question${blocking.length > 1 ? "s" : ""} still remain — review the Questions tab to follow up instead of guessing.`;
            el.classList.remove("hidden");
        } else if ((questions || []).length > 0) {
            el.textContent = `${questions.length} non-blocking question${questions.length > 1 ? "s" : ""} remain.`;
            el.classList.remove("hidden");
        } else {
            el.textContent = "All questions resolved — brief is ready to copy or download.";
            el.classList.remove("hidden");
        }
    }
}
