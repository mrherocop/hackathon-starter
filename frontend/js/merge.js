/**
 * Merge UI Module
 * Handles client reply input, submit, and results display
 */
export class MergeUI {
    constructor(api, state, render) {
        this.api = api;
        this.state = state;
        this.render = render;
        this.container = document.getElementById('merge-section');
        this.replyInput = document.getElementById('client-reply');
        this.submitBtn = document.getElementById('merge-submit');
        this.bindEvents();
    }

    bindEvents() {
        this.submitBtn?.addEventListener('click', () => this.handleMerge());
        this.replyInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleMerge();
            }
        });
    }

    async handleMerge() {
        const replyText = this.replyInput?.value.trim();
        if (!replyText) {
            this.showError('Please enter a reply');
            return;
        }

        this.setLoading(true);
        this.hideError();

        try {
            const response = await this.api.merge({
                reply_text: replyText,
                domain: this.state.domain,
                previous_points: this.state.points,
                questions: this.state.questions
            });

            // Update state with merged results
            this.state.points = response.merged_points;
            this.state.questions = response.updated_questions;
            this.state.brief = response.brief;

            // Re-render everything
            this.render.all(this.state);
            this.showSuccess(`Merged! ${response.answered_count} of ${response.total_questions} questions answered.`);

            // Clear reply input
            this.replyInput.value = '';
        } catch (err) {
            this.showError(err.message || 'Merge failed');
        } finally {
            this.setLoading(false);
        }
    }

    setLoading(loading) {
        this.submitBtn.disabled = loading;
        this.submitBtn.textContent = loading ? 'Merging...' : 'Merge Reply';
        this.replyInput.disabled = loading;
    }

    showError(msg) {
        const el = document.getElementById('merge-error');
        if (el) {
            el.textContent = msg;
            el.classList.remove('hidden');
        }
    }

    hideError() {
        const el = document.getElementById('merge-error');
        if (el) el.classList.add('hidden');
    }

    showSuccess(msg) {
        const el = document.getElementById('merge-success');
        if (el) {
            el.textContent = msg;
            el.classList.remove('hidden');
            setTimeout(() => el.classList.add('hidden'), 4000);
        }
    }
}