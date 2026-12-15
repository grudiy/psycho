import { createApp } from 'vue/dist/vue.esm-bundler.js';
import '../css/app.css';

const LABEL_COLORS = [
    { name: 'Green', value: '#216e4e' },
    { name: 'Yellow', value: '#7f5f01' },
    { name: 'Orange', value: '#a54800' },
    { name: 'Red', value: '#ae2e24' },
    { name: 'Purple', value: '#803fa5' },
    { name: 'Blue', value: '#0055cc' },
    { name: 'Teal', value: '#206a83' },
];

createApp({
    data() {
        return {
            cases: [], activeCase: null, activeSession: null, sessions: [], loading: true, routeLoading: false, creatingSession: false, knownLabels: [],
            search: '', tagFilter: '', fromDate: '', toDate: '',
            dialog: null, saving: false, error: '', deleteCaseError: '', deleteCaseConfirmation: '', editingCaseName: false, editingCaseIntro: false, summaryCopyFeedback: '',
            attachmentPreviews: [],
            activeAttachmentPreview: null,
            attachmentZoom: 1,
            labelPalette: LABEL_COLORS, labelSearch: '', labelModalOpen: false, labelEditorOpen: false, labelEditingId: null, labelSaving: false, labelError: '',
            labelForm: { name: '', color: LABEL_COLORS[0].value },
            caseForm: { nickname: '', gender: '', birth_year: '', intro: '' },
            sessionForm: { session_date: new Date().toISOString(), summary: '', action_plan: '', tags: [], attachments: [] },
        };
    },
    computed: {
        activeCases() {
            return this.cases.filter((clientCase) => !clientCase.is_archived);
        },
        archivedCases() {
            return this.cases.filter((clientCase) => clientCase.is_archived);
        },
        timeline() {
            return this.sessions.filter((session) => {
                const matchesTag = !this.tagFilter || (session.tags || []).some((tag) => tag.toLowerCase().includes(this.tagFilter.replace(/^#/, '').toLowerCase()));
                const sessionDate = this.localDateKey(session.session_date);

                return matchesTag && (!this.fromDate || sessionDate >= this.fromDate) && (!this.toDate || sessionDate <= this.toDate);
            }).map((session) => ({ ...session, kind: 'session', date: session.session_date })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        },
        filteredLabels() {
            const query = this.labelSearch.trim().toLowerCase();

            return this.knownLabels.filter((label) => label.name.toLowerCase().includes(query));
        },
    },
    async mounted() {
        window.addEventListener('popstate', this.loadCurrentRoute);
        window.addEventListener('keydown', this.handleGlobalKeydown);
        await Promise.all([this.loadCases(), this.loadCurrentRoute(), this.loadLabels()]);
    },
    beforeUnmount() {
        window.removeEventListener('keydown', this.handleGlobalKeydown);
        this.clearAttachmentPreviews();
    },
    methods: {
        async api(url, options = {}) {
            const response = await fetch(url, { headers: { Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content, ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) }, ...options });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                const messages = payload.errors ? Object.values(payload.errors).flat().join(' ') : payload.message;
                throw new Error(messages || 'Unable to save your changes.');
            }
            return payload;
        },
        async loadCases() {
            this.loading = true;
            try {
                this.cases = await this.api(`/api/cases${this.search ? `?search=${encodeURIComponent(this.search)}` : ''}`);
            } catch (error) { this.error = error.message; }
            this.loading = false;
        },
        async loadLabels() {
            try { this.knownLabels = await this.api('/api/labels'); } catch (error) { this.error = error.message; }
        },
        async loadCurrentRoute() {
            const pathname = decodeURIComponent(window.location.pathname);
            const match = pathname.match(/^\/case\/([^/]+?)(-session-add|\/session\/([^/]+))?\/?$/);

            this.error = '';
            this.activeCase = null;
            this.activeSession = null;
            this.creatingSession = false;

            if (!match) {
                this.routeLoading = false;
                return;
            }

            this.routeLoading = true;
            try {
                const caseId = match[1].trim();
                const data = await this.api(`/api/cases/${encodeURIComponent(caseId)}`);
                this.activeCase = { ...data.case, id: String(data.case.id).trim() };
                this.caseForm = { ...this.activeCase, gender: this.displayGender(data.case.gender) || '', intro: data.case.intro || '' };
                this.sessions = data.sessions.map((session) => ({ ...session, id: String(session.id).trim(), client_case_id: String(session.client_case_id).trim() }));
                this.tagFilter = '';
                this.fromDate = '';
                this.toDate = '';

                if (match[2] === '-session-add' || match[3] === 'new') {
                    this.creatingSession = true;
                    this.sessionForm = { session_date: new Date().toISOString(), summary: '', action_plan: '', tags: [], attachments: [] };
                } else if (match[3]) {
                    this.activeSession = this.sessions.find((session) => session.id === match[3].trim()) || null;

                    if (!this.activeSession) {
                        throw new Error('Session not found in this case.');
                    }
                }
            } catch (error) { this.error = error.message; }
            finally { this.routeLoading = false; }
        },
        async navigate(path, replace = false) {
            if (!path.endsWith('-session-add')) {
                this.clearAttachmentPreviews();
            }

            if (window.location.pathname !== path) {
                if (replace) {
                    window.history.replaceState({}, '', path);
                } else {
                    window.history.pushState({}, '', path);
                }
            }

            await this.loadCurrentRoute();
        },
        async openCase(item) {
            await this.navigate(`/case/${encodeURIComponent(String(item.id).trim())}`);
        },
        async openSession(item) {
            await this.navigate(`/case/${encodeURIComponent(String(this.activeCase.id).trim())}/session/${encodeURIComponent(String(item.id).trim())}`);
        },
        async goHome() {
            await this.navigate('/');
        },
        newCase() { this.caseForm = { nickname: '', gender: '', birth_year: '', intro: '' }; this.dialog = 'case'; this.error = ''; this.deleteCaseError = ''; this.deleteCaseConfirmation = ''; },
        async saveCaseField() {
            const payload = {
                nickname: this.caseForm.nickname,
                gender: this.caseForm.gender || null,
                birth_year: this.caseForm.birth_year || null,
                intro: this.caseForm.intro || '',
            };
            if (payload.nickname === this.activeCase.nickname && payload.gender === (this.displayGender(this.activeCase.gender) || null) && String(payload.birth_year || '') === String(this.activeCase.birth_year || '') && payload.intro === (this.activeCase.intro || '')) return;

            this.saving = true;
            this.error = '';
            try {
                const updatedCase = await this.api(`/api/cases/${encodeURIComponent(this.activeCase.id)}`, { method: 'PUT', body: JSON.stringify(payload) });
                this.activeCase = { ...updatedCase, id: String(updatedCase.id).trim() };
                this.caseForm = { ...this.activeCase, gender: this.displayGender(this.activeCase.gender) || '', intro: this.activeCase.intro || '' };
                await this.loadCases();
            } catch (error) {
                this.error = error.message;
            } finally {
                this.saving = false;
            }
        },
        async toggleCaseArchive() {
            this.saving = true;
            this.error = '';

            try {
                await this.api(`/api/cases/${encodeURIComponent(this.activeCase.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        nickname: this.caseForm.nickname,
                        gender: this.caseForm.gender || null,
                        birth_year: this.caseForm.birth_year || null,
                        intro: this.caseForm.intro || '',
                        is_archived: !this.activeCase.is_archived,
                    }),
                });
                await this.loadCases();
                await this.navigate('/', true);
            } catch (error) {
                this.error = error.message;
            } finally {
                this.saving = false;
            }
        },
        async copySessionSummary() {
            try {
                await navigator.clipboard.writeText(this.activeSession.summary || '');
                this.summaryCopyFeedback = 'Copied';
            } catch {
                this.summaryCopyFeedback = 'Copy failed';
            }

            window.setTimeout(() => {
                this.summaryCopyFeedback = '';
            }, 1800);
        },
        startEditingCaseName() {
            this.editingCaseName = true;
            this.$nextTick(() => this.$refs.caseNameInput?.focus());
        },
        finishEditingCaseName() {
            this.editingCaseName = false;
            this.saveCaseField();
        },
        handleCaseNameKeydown(event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                event.currentTarget.blur();
            } else if (event.key === 'Escape') {
                this.caseForm.nickname = this.activeCase.nickname;
                this.editingCaseName = false;
                event.currentTarget.blur();
            }
        },
        startEditingCaseIntro() {
            this.editingCaseIntro = true;
            this.$nextTick(() => this.$refs.caseIntroInput?.focus());
        },
        finishEditingCaseIntro() {
            this.editingCaseIntro = false;
            this.saveCaseField();
        },
        handleCaseIntroKeydown(event) {
            if (event.key === 'Escape') {
                this.caseForm.intro = this.activeCase.intro || '';
                this.editingCaseIntro = false;
                event.currentTarget.blur();
            }
        },
        newSession() { this.clearAttachmentPreviews(); this.sessionForm = { session_date: new Date().toISOString(), summary: '', action_plan: '', tags: [], attachments: [] }; this.error = ''; this.navigate(`/case/${encodeURIComponent(String(this.activeCase.id).trim())}-session-add`); },
        handleAttachmentChange(event) {
            this.clearAttachmentPreviews();
            this.sessionForm.attachments = Array.from(event.target.files || []);
            this.attachmentPreviews = this.sessionForm.attachments.map((file) => ({
                name: file.name,
                url: URL.createObjectURL(file),
            }));
        },
        clearAttachmentPreviews() {
            this.attachmentPreviews.forEach((preview) => URL.revokeObjectURL(preview.url));
            this.attachmentPreviews = [];
        },
        openAttachmentPreview(preview) {
            this.activeAttachmentPreview = preview;
            this.attachmentZoom = 1;
        },
        closeAttachmentPreview() {
            this.activeAttachmentPreview = null;
            this.attachmentZoom = 1;
        },
        zoomAttachment(event) {
            const zoomStep = event.deltaY < 0 ? 0.15 : -0.15;
            this.attachmentZoom = Math.min(4, Math.max(0.5, Math.round((this.attachmentZoom + zoomStep) * 100) / 100));
        },
        increaseAttachmentZoom() {
            this.attachmentZoom = Math.min(4, Math.round((this.attachmentZoom + 0.25) * 100) / 100);
        },
        decreaseAttachmentZoom() {
            this.attachmentZoom = Math.max(0.5, Math.round((this.attachmentZoom - 0.25) * 100) / 100);
        },
        handleGlobalKeydown(event) {
            if (event.key === 'Escape' && this.activeAttachmentPreview) {
                this.closeAttachmentPreview();
            }
        },
        editSession() { this.sessionForm = { ...this.activeSession, session_date: this.activeSession.session_date, summary: this.activeSession.summary || '', action_plan: this.activeSession.action_plan || '', tags: this.activeSession.tags || [], attachments: [] }; this.dialog = 'editSession'; this.error = ''; },
        labelStyle(name) {
            const label = this.knownLabels.find((item) => item.name.toLowerCase() === name.toLowerCase());

            return { backgroundColor: label?.color || '#64748b', color: '#fff' };
        },
        isLabelSelected(name) {
            return this.sessionForm.tags.some((tag) => tag.toLowerCase() === name.toLowerCase());
        },
        toggleSessionLabel(name) {
            const selectedIndex = this.sessionForm.tags.findIndex((tag) => tag.toLowerCase() === name.toLowerCase());

            if (selectedIndex === -1) {
                this.sessionForm.tags.push(name);
            } else {
                this.sessionForm.tags.splice(selectedIndex, 1);
            }
        },
        openLabelManager() {
            this.labelSearch = '';
            this.labelEditorOpen = false;
            this.labelError = '';
            this.labelModalOpen = true;
        },
        closeLabelManager() {
            this.labelModalOpen = false;
            this.labelEditorOpen = false;
            this.labelError = '';
        },
        startCreateLabel() {
            this.labelEditingId = null;
            this.labelForm = { name: '', color: this.labelPalette[0].value };
            this.labelEditorOpen = true;
            this.labelError = '';
        },
        startEditLabel(label) {
            this.labelEditingId = label.id;
            this.labelForm = { name: label.name, color: label.color };
            this.labelEditorOpen = true;
            this.labelError = '';
        },
        cancelLabelEdit() {
            this.labelEditorOpen = false;
            this.labelEditingId = null;
            this.labelError = '';
        },
        async saveLabel() {
            this.labelSaving = true;
            this.labelError = '';

            try {
                const payload = { name: this.labelForm.name.trim(), color: this.labelForm.color };

                if (this.labelEditingId) {
                    const result = await this.api(`/api/labels/${encodeURIComponent(this.labelEditingId)}`, { method: 'PUT', body: JSON.stringify(payload) });
                    this.knownLabels = this.knownLabels.map((label) => label.id === result.label.id ? result.label : label).sort((a, b) => a.name.localeCompare(b.name));
                    this.sessionForm.tags = this.sessionForm.tags.map((tag) => tag.toLowerCase() === result.previous_name.toLowerCase() ? result.label.name : tag);
                } else {
                    const label = await this.api('/api/labels', { method: 'POST', body: JSON.stringify(payload) });
                    this.knownLabels = [...this.knownLabels, label].sort((a, b) => a.name.localeCompare(b.name));

                    if (!this.isLabelSelected(label.name)) {
                        this.sessionForm.tags.push(label.name);
                    }
                }

                this.labelEditorOpen = false;
                this.labelEditingId = null;
                this.labelSearch = '';
            } catch (error) {
                this.labelError = error.message;
            } finally {
                this.labelSaving = false;
            }
        },
        async saveCase() {
            this.saving = true; this.error = '';
            try {
                const editingId = this.caseForm.id;
                const payload = { nickname: this.caseForm.nickname, gender: this.caseForm.gender, birth_year: this.caseForm.birth_year || null, intro: this.caseForm.intro };
                if (editingId) {
                    await this.api(`/api/cases/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
                    await this.loadCases();
                    await this.loadCurrentRoute();
                } else {
                    const created = await this.api('/api/cases', { method: 'POST', body: JSON.stringify(payload) });
                    await this.loadCases();
                    await this.navigate(`/case/${encodeURIComponent(String(created.id).trim())}`);
                }
                this.dialog = null;
            }
            catch (error) { this.error = error.message; } finally { this.saving = false; }
        },
        async deleteCase() {
            this.deleteCaseError = '';
            if (this.deleteCaseConfirmation !== this.activeCase.nickname) {
                this.deleteCaseError = 'Enter the case name exactly to confirm deletion.';
                return;
            }

            this.saving = true;
            try {
                await this.api(`/api/cases/${this.activeCase.id}`, { method: 'DELETE', body: JSON.stringify({ confirmation: this.deleteCaseConfirmation }) });
                this.dialog = null;
                await this.loadCases();
                await this.navigate('/', true);
            } catch (error) { this.deleteCaseError = error.message; } finally { this.saving = false; }
        },
        async saveSession() {
            this.saving = true; this.error = '';
            const body = new FormData();
            body.append('summary', this.sessionForm.summary || '');
            body.append('action_plan', this.sessionForm.action_plan || '');
            this.sessionForm.tags.forEach((tag, index) => body.append(`tags[${index}]`, tag));
            if (!this.sessionForm.tags.length) body.append('tags[0]', '');
            this.sessionForm.attachments.forEach((attachment, index) => body.append(`attachments[${index}]`, attachment));
            try {
                const editingId = this.sessionForm.id;
                if (editingId) {
                    body.append('_method', 'PUT');
                    await this.api(`/api/cases/${this.activeCase.id}/sessions/${editingId}`, { method: 'POST', body });
                    await this.loadCases();
                    await this.loadCurrentRoute();
                } else {
                    await this.api(`/api/cases/${this.activeCase.id}/sessions`, { method: 'POST', body });
                    await this.loadCases();
                    await this.navigate(`/case/${encodeURIComponent(String(this.activeCase.id).trim())}`);
                }
                this.clearAttachmentPreviews();
                this.dialog = null;
            }
            catch (error) { this.error = error.message; } finally { this.saving = false; }
        },
        async deleteSession() {
            this.saving = true;
            this.error = '';
            try {
                await this.api(`/api/cases/${this.activeCase.id}/sessions/${this.activeSession.id}`, { method: 'DELETE' });
                this.dialog = null;
                await this.loadCases();
                await this.navigate(`/case/${this.activeCase.id}`, true);
            } catch (error) { this.error = error.message; } finally { this.saving = false; }
        },
        localDateKey(value) {
            const date = new Date(value);

            if (Number.isNaN(date.getTime())) {
                return '';
            }

            return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        },
        formatDate(value) { return value ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T12:00:00`)) : 'Undated'; },
        formatDateTime(value, includeWeekday = false) {
            if (!value) {
                return 'Undated';
            }

            const options = { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };

            if (includeWeekday) {
                options.weekday = 'long';
            }

            return new Intl.DateTimeFormat(undefined, options).format(new Date(value));
        },
        formatLatestActivity(value) {
            if (!value) {
                return '—';
            }

            const date = new Date(value);
            const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const formattedDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone }).format(date);
            const formattedTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(date);

            return `${formattedDate}, ${formattedTime}`;
        },
        displayGender(gender) { return ({ 'Жіноча': 'Female', 'Чоловіча': 'Male', 'Інше': 'Other', 'Не вказано': 'Unspecified' })[gender] || gender; },
        async refresh() { await this.loadCases(); if (this.activeCase) await this.openCase(this.activeCase); },
    },
    template: `
      <div class="shell">
        <aside class="sidebar">
          <a class="brand brand-home" href="/" aria-label="Quiet Room — home" @click.prevent="goHome"><div class="brand-mark"><img class="brand-logo" src="/images/quiet-room-flower-logo.svg" alt=""></div><div><div class="brand-name">Quiet Room</div><div class="brand-sub">practice workspace</div></div></a>
          <div class="sidebar-label">Your cases <span style="float:right">{{ cases.length }}</span></div>
          <div class="search"><span>⌕</span><input v-model="search" @input="loadCases" placeholder="Search cases…"></div>
          <nav class="case-nav">
            <button v-for="item in activeCases" :key="item.id" class="case-link" :class="{active: activeCase?.id === item.id}" @click="openCase(item)">
              <span class="case-avatar">{{ item.nickname.slice(0,1).toUpperCase() }}</span><span class="case-link-copy"><span class="case-link-title">{{ item.nickname }}</span> <span class="case-link-meta"><span class="case-session-count">{{ item.sessions_count }} sessions<span v-if="item.sessions_max_session_date" class="case-session-tooltip" role="tooltip">Latest activity: {{ formatLatestActivity(item.sessions_max_session_date) }}</span></span></span></span>
            </button>
          </nav>
          <div v-if="archivedCases.length" class="archived-sidebar-list"><div class="sidebar-label archived-sidebar-label">Archived</div><nav><button v-for="item in archivedCases" :key="item.id" class="case-link archived-case-link" :class="{active: activeCase?.id === item.id}" @click="openCase(item)"><span class="case-avatar">{{ item.nickname.slice(0,1).toUpperCase() }}</span><span class="case-link-copy"><span class="case-link-title">{{ item.nickname }}</span> <span class="case-link-meta">{{ item.sessions_count }} sessions</span></span></button></nav></div>
          <button class="new-case" @click="newCase">＋ &nbsp;New case</button>
          <div class="sidebar-foot">Keep only what helps you remember the work. Use coded names and avoid unnecessary personal details.</div>
        </aside>
        <main class="main">
          <header class="topbar"><div class="crumb"><span v-if="activeSession"><button class="button-plain" @click="goHome">Cases</button> / <button class="button-plain" @click="navigate('/case/' + activeCase.id)">{{ activeCase.nickname }}</button> / <strong>Session</strong></span><span v-else-if="activeCase"><button class="button-plain" @click="goHome">Cases</button> / <strong>{{ activeCase.nickname }}</strong></span><strong v-else>Cases</strong></div><div class="profile"><span class="profile-dot">P</span><span>Psychoanalyst</span></div></header>
          <section v-if="routeLoading" class="content"><div class="blank">Loading case…</div></section>
          <section v-else-if="!activeCase" class="content">
            <div class="page-head"><div><div class="eyebrow">Workspace</div><h1 class="page-title">Your cases</h1><p class="page-subtitle">Private notes to support thoughtful work with every story.</p></div><button class="button button-primary" @click="newCase">＋ Create case</button></div>
            <div class="metrics"><div class="metric"><div class="metric-label">Active cases</div><div class="metric-value">{{ activeCases.length }}</div></div><div class="metric"><div class="metric-label">Sessions logged</div><div class="metric-value">{{ cases.reduce((sum, item) => sum + item.sessions_count, 0) }}</div></div><div class="metric"><div class="metric-label">Cases with sessions</div><div class="metric-value">{{ cases.filter((item) => item.sessions_count > 0).length }}</div></div></div>
            <div class="section-head"><div class="section-title">Active cases</div><div class="section-note">Select a card to open its history</div></div>
            <div v-if="loading" class="blank">Loading cases…</div>
            <template v-else>
              <div v-if="activeCases.length" class="case-grid"><article v-for="item in activeCases" :key="item.id" class="case-card" @click="openCase(item)"><div class="card-top"><div class="case-avatar">{{ item.nickname.slice(0,1).toUpperCase() }}</div><div><div class="card-title">{{ item.nickname }}</div><div class="card-meta">{{ [displayGender(item.gender), item.birth_year].filter(Boolean).join(' · ') || 'Coded profile' }}</div></div></div><p class="card-intro">{{ item.intro || 'No introduction added yet.' }}</p><div class="card-foot"><span>◷ &nbsp;{{ item.sessions_count }} sessions</span><span style="margin-left:auto">Open →</span></div></article></div>
              <section v-if="archivedCases.length" class="archived-case-section"><div class="section-head"><div><div class="section-title">Archived cases</div><div class="section-note">Kept separate from active work</div></div></div><div class="case-grid"><article v-for="item in archivedCases" :key="item.id" class="case-card archived-case-card" @click="openCase(item)"><div class="card-top"><div class="case-avatar">{{ item.nickname.slice(0,1).toUpperCase() }}</div><div><div class="card-title-row"><div class="card-title">{{ item.nickname }}</div><span class="archived-badge">Archived</span></div><div class="card-meta">{{ [displayGender(item.gender), item.birth_year].filter(Boolean).join(' · ') || 'Coded profile' }}</div></div></div><p class="card-intro">{{ item.intro || 'No introduction added yet.' }}</p><div class="card-foot"><span>◷ &nbsp;{{ item.sessions_count }} sessions</span><span style="margin-left:auto">Open →</span></div></article></div></section>
              <div v-if="!cases.length" class="blank"><div class="blank-mark">✳</div><div class="blank-title">Nothing here yet</div><p>Create your first case to keep sessions and notes together.</p><button class="button button-primary" @click="newCase">Create first case</button></div>
            </template>
          </section>
          <section v-else-if="creatingSession" class="content">
            <div class="page-head"><div><div class="eyebrow">{{ activeCase.nickname }}</div><h1 class="page-title">New session</h1><p class="page-subtitle">The session date and time are generated automatically in your current timezone.</p></div><button class="button button-plain" @click="navigate('/case/' + activeCase.id)">← Back to case</button></div>
            <form class="session-editor" @submit.prevent="saveSession">
              <div class="field session-date-field"><label>Session date</label><input :value="formatDateTime(sessionForm.session_date)" disabled><small>Generated when this form is opened and shown in your current timezone.</small></div>
              <div class="field full"><label>Discussion and conclusions</label><textarea class="session-writing" v-model="sessionForm.summary" maxlength="12000" placeholder="Themes, observations, and conclusions…"></textarea><small>{{ (sessionForm.summary || '').length }}/12000</small></div>
              <div class="field full"><label>Action plan</label><textarea class="session-writing" v-model="sessionForm.action_plan" maxlength="5000" placeholder="Actions to take or topics to revisit…"></textarea><small>{{ (sessionForm.action_plan || '').length }}/5000</small></div>
              <div class="field full"><label>Attachments</label><input type="file" accept="image/*" multiple @change="handleAttachmentChange"><small>Add up to 10 images, each up to 10 MB.</small><div v-if="attachmentPreviews.length" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px"><figure v-for="preview in attachmentPreviews" :key="preview.url" style="width:116px;margin:0"><button type="button" @click="openAttachmentPreview(preview)" :aria-label="'Open full preview of ' + preview.name" style="display:block;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left"><img :src="preview.url" :alt="preview.name" style="display:block;width:116px;height:84px;object-fit:cover;border:1px solid #e3e8e3;border-radius:8px"><figcaption style="margin-top:4px;overflow:hidden;color:#9aa39d;font-size:9px;text-overflow:ellipsis;white-space:nowrap">{{ preview.name }}</figcaption></button></figure></div></div>
              <div class="field full"><label>Labels</label><div class="label-selection"><span v-if="!sessionForm.tags.length" class="label-empty">No labels selected</span><span v-for="tag in sessionForm.tags" :key="tag" class="label-chip" :style="labelStyle(tag)">{{ tag }}</span><button type="button" class="button button-soft" @click="openLabelManager">Manage labels</button></div><small>Choose labels for this session or manage their names and colors.</small></div>
              <div v-if="error" class="error">{{ error }}</div><div class="modal-actions"><button type="button" class="button button-plain" @click="navigate('/case/' + activeCase.id)">Cancel</button><button class="button button-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save session' }}</button></div>
            </form>
          </section>
          <section v-else-if="activeSession" class="content">
            <div class="page-head"><div><div class="eyebrow">{{ activeCase.nickname }}</div><h1 class="page-title">Session</h1><p class="page-subtitle">{{ formatDateTime(activeSession.session_date) }} <span>· {{ activeSession.id }}</span></p></div><div class="page-actions"><button class="button button-soft" @click="editSession">Edit session</button><button class="button button-danger" @click="dialog='deleteSession'; error=''">Delete session</button><button class="button button-plain" @click="navigate('/case/' + activeCase.id)">← Back to case</button></div></div>
            <div class="detail-grid session-detail-grid"><article class="detail-card"><div class="session-detail-heading"><div class="section-title">Discussion and conclusions</div><button type="button" class="button button-soft session-copy-button" @click="copySessionSummary">{{ summaryCopyFeedback || 'Copy' }}</button></div><div class="preview-copy">{{ activeSession.summary || 'No notes added.' }}</div></article><article class="detail-card"><div class="section-title">Action plan</div><div class="preview-copy">{{ activeSession.action_plan || 'No actions added.' }}</div></article></div>
            <div v-if="activeSession.tags?.length" class="tag-list"><span v-for="tag in activeSession.tags" :key="tag" class="tag" :style="labelStyle(tag)">#{{ tag }}</span></div>
            <section class="session-attachments" v-if="activeSession.attachments?.length"><div class="section-head"><div class="section-title">Attachments</div></div><div class="session-attachment-grid"><button v-for="file in activeSession.attachments" :key="file.id" type="button" class="session-attachment-preview" @click="openAttachmentPreview({url: '/api/session-attachments/' + encodeURIComponent(String(file.id).trim()), name: file.name})" :aria-label="'Open ' + file.name"><img :src="'/api/session-attachments/' + encodeURIComponent(String(file.id).trim())" :alt="file.name"><span>{{ file.name }}</span></button></div></section>
          </section>
          <section v-else class="content">
            <div class="case-banner"><div class="banner-row"><div class="banner-title"><div class="case-avatar">{{ activeCase.nickname.slice(0,1).toUpperCase() }}</div><div><button v-if="!editingCaseName" type="button" class="case-title-button" @click="startEditingCaseName"><h1>{{ activeCase.nickname }}</h1></button><input v-else ref="caseNameInput" v-model="caseForm.nickname" class="case-name-input" required maxlength="80" @blur="finishEditingCaseName" @keydown="handleCaseNameKeydown"><p>Case ID {{ activeCase.id }} <span v-if="activeCase.is_archived" class="case-archived-badge">Archived</span></p></div></div><div class="case-profile-fields"><label>Gender<select v-model="caseForm.gender" @change="saveCaseField"><option value="">Unspecified</option><option>Female</option><option>Male</option><option>Other</option></select></label><label>Year of birth<input v-model="caseForm.birth_year" type="number" min="1900" :max="new Date().getFullYear()" @blur="saveCaseField" placeholder="Not specified"></label></div><div class="page-actions"><button type="button" class="button button-archive" :disabled="saving" @click="toggleCaseArchive">{{ activeCase.is_archived ? 'Restore case' : 'Archive case' }}</button><button class="button button-primary" @click="newSession">＋ Add session</button></div></div><div class="case-banner-stats"><div><span>Sessions</span><strong>{{ sessions.length }}</strong></div><div><span>Latest activity</span><strong>{{ formatLatestActivity(timeline[0]?.date) }}</strong></div></div><div class="case-intro-row"><button v-if="!editingCaseIntro" type="button" class="case-intro-display" :class="{empty: !caseForm.intro}" title="Click to edit" @click="startEditingCaseIntro"><span class="case-intro-text">{{ caseForm.intro || '＋ Add short introduction' }}</span><span class="case-intro-edit-hint" aria-hidden="true">✎ Edit</span></button><textarea v-else id="case-intro" ref="caseIntroInput" v-model="caseForm.intro" class="case-intro-input" maxlength="500" @blur="finishEditingCaseIntro" @keydown="handleCaseIntroKeydown" placeholder="Add a short introduction…"></textarea><span v-if="saving" class="section-note">Saving…</span></div><div v-if="error" class="error">{{ error }}</div></div>
            <div class="section-head session-list-head"><div><div class="section-title">Sessions</div><div class="section-note" style="margin-top:4px">Sessions, labels, and dates</div></div><button class="button button-soft" @click="newSession">＋ Add session</button></div>
            <div class="filters session-list-filters"><div class="filter-search"><input v-model="tagFilter" placeholder="⌕ Filter by label, e.g. #dream"></div><label>From <input v-model="fromDate" type="date"></label><label>To <input v-model="toDate" type="date"></label></div>
            <div v-if="timeline.length" class="timeline"><div v-for="item in timeline" :key="item.id" class="timeline-item"><span class="timeline-dot"></span><article class="timeline-card" @click="openSession(item)"><div class="timeline-header"><span class="timeline-date">{{ formatDateTime(item.date) }}</span></div><p class="timeline-text">{{ item.summary || 'No session notes added yet.' }}</p><div v-if="item.tags?.length" class="tag-list"><span v-for="tag in item.tags" :key="tag" class="tag" :style="labelStyle(tag)">#{{ tag }}</span></div><div v-if="item.attachments?.length" class="timeline-attachments"><button v-for="file in item.attachments" :key="file.id" type="button" class="timeline-attachment-preview" @click.stop="openAttachmentPreview({url: '/api/session-attachments/' + encodeURIComponent(String(file.id).trim()), name: file.name})" :aria-label="'Open ' + file.name"><img :src="'/api/session-attachments/' + encodeURIComponent(String(file.id).trim())" :alt="file.name"></button></div></article></div></div>
            <div v-else class="empty-timeline">No sessions match these filters.</div>
            <section class="danger-zone case-danger-zone"><div class="danger-title">Danger zone</div><p>Deleting this case permanently removes all its sessions and attachments.</p><div class="field"><label>Type <strong>{{ activeCase.nickname }}</strong> to confirm deletion</label><input v-model="deleteCaseConfirmation" autocomplete="off" :placeholder="activeCase.nickname"></div><button type="button" class="button button-danger" :disabled="deleteCaseConfirmation !== activeCase.nickname || saving" @click="deleteCase">Delete case</button><div v-if="deleteCaseError" class="error">{{ deleteCaseError }}</div></section>
          </section>
        </main>
      </div>
      <div v-if="dialog" class="modal-backdrop" @click.self="dialog=null"><section class="modal"><h2>{{ dialog==='case'?'New case':dialog==='session'?'Session notes':dialog==='editSession'?'Edit session':dialog==='deleteSession'?'Delete session?':'New entry' }}</h2><p v-if="dialog==='case'" class="modal-desc">Keep identifying details to a minimum and use a coded name.</p>
        <form v-if="dialog==='case'" @submit.prevent="saveCase"><div class="form-grid"><div class="field"><label>Coded name *</label><input v-model="caseForm.nickname" required maxlength="80" placeholder="For example, Nickname"></div><div class="field"><label>Gender</label><select v-model="caseForm.gender"><option value="">Unspecified</option><option>Female</option><option>Male</option><option>Other</option></select></div><div class="field"><label>Year of birth</label><input v-model="caseForm.birth_year" type="number" min="1900" :max="new Date().getFullYear()" placeholder="Optional"></div><div class="field full"><label>Short introduction</label><textarea v-model="caseForm.intro" maxlength="500" placeholder="Work context only; avoid unnecessary personal details"></textarea><small>{{ (caseForm.intro || '').length }}/500</small></div></div><div v-if="error" class="error">{{ error }}</div><div class="modal-actions"><button type="button" class="button button-plain" @click="dialog=null">Cancel</button><button class="button button-primary" :disabled="saving">Create case</button></div></form>
        <form v-else-if="dialog==='session' || dialog==='editSession'" @submit.prevent="saveSession"><div class="form-grid"><div class="field"><label>Session date and time</label><input :value="formatDateTime(sessionForm.session_date)" disabled></div><div class="field"><label>Labels</label><div class="label-selection"><span v-if="!sessionForm.tags.length" class="label-empty">No labels selected</span><span v-for="tag in sessionForm.tags" :key="tag" class="label-chip" :style="labelStyle(tag)">{{ tag }}</span><button type="button" class="button button-soft" @click="openLabelManager">Manage labels</button></div></div><div class="field full"><label>Discussion and conclusions</label><textarea v-model="sessionForm.summary" maxlength="12000" placeholder="Key themes and observations…"></textarea><small>{{ (sessionForm.summary || '').length }}/12000</small></div><div class="field full"><label>Action plan</label><textarea v-model="sessionForm.action_plan" maxlength="5000" placeholder="Actions to take or topics to revisit…"></textarea></div></div><div v-if="error" class="error">{{ error }}</div><div class="modal-actions"><button type="button" class="button button-plain" @click="dialog=null">Cancel</button><button class="button button-primary" :disabled="saving">{{ dialog==='editSession'?'Save changes':'Save session' }}</button></div></form>
        <form v-else-if="dialog==='deleteSession'" @submit.prevent="deleteSession"><p>This permanently deletes the session. Notes linked to it will remain in the case as standalone entries.</p><div v-if="error" class="error">{{ error }}</div><div class="modal-actions"><button type="button" class="button button-plain" @click="dialog=null">Cancel</button><button class="button button-danger" :disabled="saving">Delete session</button></div></form>
        <form v-else @submit.prevent="saveEntry"><div class="form-grid"><div class="field"><label>Entry type *</label><select v-model="entryForm.type"><option value="dream">Dream</option><option value="drawing">Drawing</option><option value="note">Note</option></select></div><div class="field"><label>Date</label><input v-model="entryForm.occurred_at" type="date"></div><div class="field full"><label>Title *</label><input v-model="entryForm.title" required maxlength="160" placeholder="A short title"></div><div class="field full"><label>Description</label><textarea v-model="entryForm.content" maxlength="12000" placeholder="Add context or observations…"></textarea></div><div class="field"><label>Tags</label><input v-model="entryForm.tagsText" placeholder="dream, water"></div><div class="field"><label>Link to a session</label><select v-model="entryForm.therapy_session_id"><option value="">Standalone entry</option><option v-for="session in sessions" :key="session.id" :value="session.id">{{ formatDateTime(session.session_date) }}</option></select></div><div class="field full"><label>Image</label><input type="file" accept="image/*" @change="entryForm.attachment=$event.target.files[0]"><small>JPG, PNG, or another image, up to 10 MB.</small></div></div><div v-if="error" class="error">{{ error }}</div><div class="modal-actions"><button type="button" class="button button-plain" @click="dialog=null">Cancel</button><button class="button button-primary" :disabled="saving">Save entry</button></div></form>
      </section></div>
      <div v-if="labelModalOpen" class="modal-backdrop label-manager-backdrop" @click.self="closeLabelManager"><section class="label-manager-modal" role="dialog" aria-modal="true" aria-labelledby="label-manager-title"><header><h2 id="label-manager-title">{{ labelEditorOpen ? (labelEditingId ? 'Edit label' : 'Create a new label') : 'Labels' }}</h2><button type="button" class="button button-plain label-manager-close" aria-label="Close labels" @click="closeLabelManager">×</button></header><template v-if="!labelEditorOpen"><input v-model="labelSearch" class="label-manager-search" type="search" placeholder="Search labels…"><h3>Labels</h3><div class="label-manager-list"><div v-for="label in filteredLabels" :key="label.id" class="label-manager-row"><button type="button" class="label-toggle" :aria-pressed="isLabelSelected(label.name)" @click="toggleSessionLabel(label.name)"><span class="label-color-block" :style="labelStyle(label.name)">{{ label.name }}</span><span class="label-check">{{ isLabelSelected(label.name) ? '✓' : '' }}</span></button><button type="button" class="label-edit-button" :aria-label="'Edit ' + label.name" @click="startEditLabel(label)">✎</button></div><p v-if="!filteredLabels.length" class="label-empty">{{ knownLabels.length ? 'No labels match your search.' : 'No labels yet.' }}</p></div><button type="button" class="label-create-button" @click="startCreateLabel">Create a new label</button></template><form v-else class="label-editor-form" @submit.prevent="saveLabel"><label for="label-name">Name</label><input id="label-name" v-model="labelForm.name" maxlength="40" required placeholder="Label name"><label>Color</label><div class="label-color-palette"><button v-for="color in labelPalette" :key="color.value" type="button" class="label-color-option" :class="{selected: labelForm.color === color.value}" :style="{backgroundColor: color.value}" :aria-label="color.name" :title="color.name" @click="labelForm.color = color.value"><span v-if="labelForm.color === color.value">✓</span></button></div><div class="label-preview-sample" :style="{backgroundColor: labelForm.color}">{{ labelForm.name.trim() || 'New label' }}</div><div v-if="labelError" class="error">{{ labelError }}</div><div class="modal-actions"><button type="button" class="button button-plain" @click="cancelLabelEdit">Cancel</button><button class="button button-primary" :disabled="labelSaving">{{ labelSaving ? 'Saving…' : 'Save label' }}</button></div></form></section></div>
      <div v-if="preview" class="modal-backdrop" @click.self="preview=null"><section class="modal"><div class="timeline-header"><div><span class="kind-pill" :class="{warm:preview.kind==='entry'}">{{ preview.kind==='session'?'Session':labelType(preview.type) }}</span><h2 style="margin-top:10px">{{ preview.kind==='session'?'Meeting':preview.title }}</h2></div><button class="button button-plain" @click="preview=null">Close ✕</button></div><p class="modal-desc">{{ formatDate(preview.date) }}</p><div v-if="preview.kind==='session'"><div class="section-title">Discussion</div><div class="preview-copy">{{ preview.summary || 'No notes.' }}</div><div v-if="preview.action_plan" class="section-title" style="margin-top:18px">Action plan</div><div v-if="preview.action_plan" class="preview-copy">{{ preview.action_plan }}</div></div><div v-else><div class="preview-copy">{{ preview.content || 'No description added.' }}</div><div v-if="preview.tags?.length" class="tag-list"><span v-for="tag in preview.tags" :key="tag" class="tag">#{{ tag }}</span></div><img v-if="preview.attachment_path" class="preview-image" :src="'/api/entries/' + preview.id + '/attachment'" :alt="preview.attachment_name"></div><div v-if="preview.kind==='session' && preview.tags?.length" class="tag-list"><span v-for="tag in preview.tags" :key="tag" class="tag">#{{ tag }}</span></div></section></div>
      <div v-if="activeAttachmentPreview" class="modal-backdrop attachment-preview-backdrop" @click.self="closeAttachmentPreview"><section class="attachment-preview-modal" role="dialog" aria-modal="true" :aria-label="activeAttachmentPreview.name"><header><span class="attachment-preview-name">{{ activeAttachmentPreview.name }}</span><div class="attachment-preview-controls"><button type="button" class="attachment-zoom-button" aria-label="Zoom out" title="Zoom out" :disabled="attachmentZoom <= 0.5" @click="decreaseAttachmentZoom">−</button><span class="attachment-zoom-level">{{ Math.round(attachmentZoom * 100) }}%</span><button type="button" class="attachment-zoom-button" aria-label="Zoom in" title="Zoom in" :disabled="attachmentZoom >= 4" @click="increaseAttachmentZoom">+</button><button type="button" class="button button-plain attachment-preview-close" aria-label="Close preview" title="Close" @click="closeAttachmentPreview">×</button></div></header><div class="attachment-image-viewport" @wheel.prevent.stop="zoomAttachment"><img class="attachment-preview-image" :src="activeAttachmentPreview.url" :alt="activeAttachmentPreview.name" :style="{width: (attachmentZoom * 100) + '%', height: (attachmentZoom * 100) + '%'}" draggable="false"></div></section></div>
    `,
}).mount('#app');
