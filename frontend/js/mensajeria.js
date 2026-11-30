/**
 * mensajeria.js — Mensajería Tesista ↔ Secretaría, organizada por estudiante.
 * ---------------------------------------------------------------------------
 * La Secretaría elige primero al estudiante y luego (opcionalmente) el
 * expediente; el destinatario queda determinado por el titular de la tesis.
 * El tesista ve siempre una sola conversación con Secretaría.
 * Endpoints: GET/POST /api/messages/, PUT /api/messages/{id}/read,
 *            GET /api/messages/{id}/attachment.
 */
(function (window) {
    'use strict';

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    const Mensajeria = {
        _root: null,
        _opts: null,
        _theses: [],
        _students: [],
        _studentById: {},
        _studentByUser: {},
        _isStaff: false,
        _myId: null,
        _lastRows: [],

        async mount(opts) {
            this._opts = opts || {};
            this._root = document.getElementById(opts.containerId);
            if (!this._root) return;

            const session = (window.UI && typeof UI.session === 'function') ? UI.session() : null;
            const role = String((session && session.role) || '').toUpperCase();
            this._isStaff = role === 'SECRETARIA' || role === 'ADMINISTRADOR';
            this._myId = session ? session.user_id : null;

            const studentField = this._isStaff ? `
                <div>
                    <label class="label" for="msgStudent">Estudiante</label>
                    <select id="msgStudent" class="select">
                        <option value="">— Seleccione estudiante —</option>
                    </select>
                </div>` : `
                <div>
                    <span class="label">Destinatario</span>
                    <span class="badge badge-primary">Secretaría</span>
                </div>`;

            this._root.innerHTML = `
            <section class="card card-pad space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
                    <div class="section-title">
                        <i data-lucide="messages-square" class="w-4 h-4 text-slate-500"></i>
                        ${this._isStaff ? 'Mensajes por estudiante' : 'Mis mensajes con Secretaría'}
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" onclick="Mensajeria.load()">
                        <i data-lucide="refresh-cw" width="14" height="14"></i><span>Actualizar</span>
                    </button>
                </div>

                ${this._isStaff ? `
                <div class="space-y-2">
                    <input type="search" id="msgStudentSearch" class="input" placeholder="Buscar estudiante por nombre o código…">
                    <div id="msgThreadList" class="flex flex-wrap gap-2"></div>
                </div>` : ''}

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    ${studentField}
                    <div>
                        <label class="label" for="msgThesis">Expediente</label>
                        <select id="msgThesis" class="select">
                            <option value="">— Cargando expedientes… —</option>
                        </select>
                    </div>
                </div>

                <div id="msgList" class="space-y-3 max-h-[26rem] overflow-y-auto pr-1">
                    <p class="text-xs text-slate-400 text-center py-6"><span class="spinner"></span> Cargando mensajes…</p>
                </div>

                <div class="border-t border-slate-100 pt-4 space-y-3">
                    <label for="msgContent" class="label">Nuevo mensaje</label>
                    <textarea id="msgContent" class="input" rows="3" maxlength="2000"
                              placeholder="Escriba su mensaje para ${this._isStaff ? 'el estudiante' : 'Secretaría'}…"></textarea>
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <label class="btn btn-outline btn-sm cursor-pointer">
                            <i data-lucide="paperclip" width="14" height="14"></i><span id="msgFileName">Adjuntar archivo</span>
                            <input type="file" id="msgFile" class="hidden" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt">
                        </label>
                        <button type="button" id="msgSend" class="btn btn-primary btn-sm" onclick="Mensajeria.send()">
                            <i data-lucide="send" width="14" height="14"></i><span>Enviar mensaje</span>
                        </button>
                    </div>
                </div>
            </section>`;

            document.getElementById('msgFile')?.addEventListener('change', (e) => {
                const label = document.getElementById('msgFileName');
                if (label) label.textContent = e.target.files && e.target.files[0]
                    ? e.target.files[0].name : 'Adjuntar archivo';
            });
            document.getElementById('msgThesis')?.addEventListener('change', () => {
                this._syncRecipientFromThesis();
                this.load();
            });
            document.getElementById('msgStudent')?.addEventListener('change', () => {
                this._fillThesesForStudent();
                this.load();
            });
            document.getElementById('msgStudentSearch')?.addEventListener('input', () => this._renderThreads());

            await this._loadOptions();
            await this.load();
            if (this._isStaff) await this._renderThreads();
        },

        async _loadOptions() {
            const theses = await api.get('/theses/');
            this._theses = Array.isArray(theses) ? theses : [];

            if (this._isStaff) {
                const students = await api.get('/users/students');
                this._students = Array.isArray(students) ? students : [];
                this._studentById = {};
                this._studentByUser = {};
                this._students.forEach(s => {
                    this._studentById[String(s.id)] = s;
                    this._studentByUser[String(s.user_id)] = s;
                });
                const studentSel = document.getElementById('msgStudent');
                if (studentSel) {
                    studentSel.innerHTML = '<option value="">— Seleccione estudiante —</option>'
                        + this._students.map(s => `<option value="${s.id}">${esc(s.name)} (${esc(s.student_code)})</option>`).join('');
                }
            }

            this._fillThesesForStudent();
            const forced = this._opts && this._opts.thesisId;
            const sel = document.getElementById('msgThesis');
            if (forced && sel) {
                sel.value = String(forced);
                this._syncRecipientFromThesis();
            }
        },

        _selectedStudent() {
            if (!this._isStaff) return null;
            const id = document.getElementById('msgStudent')?.value || '';
            return this._studentById[String(id)] || null;
        },

        _fillThesesForStudent() {
            const sel = document.getElementById('msgThesis');
            if (!sel) return;
            const student = this._selectedStudent();
            const list = student
                ? this._theses.filter(t => String(t.student_id) === String(student.id))
                : (this._isStaff ? this._theses : this._theses);
            const current = sel.value;
            sel.innerHTML = '<option value="">— General / sin expediente —</option>'
                + list.map(t => `<option value="${t.id}">${esc(t.expediente_code || t.cut_code || ('EXP-' + t.id))} — ${esc(t.title || '')}</option>`).join('');
            if (current && list.some(t => String(t.id) === current)) sel.value = current;
            this._syncRecipientFromThesis();
        },

        _syncRecipientFromThesis() {
            if (!this._isStaff) return;
            const thesisId = document.getElementById('msgThesis')?.value || '';
            const thesis = this._theses.find(t => String(t.id) === String(thesisId));
            const studentSel = document.getElementById('msgStudent');
            if (thesis && studentSel) {
                const student = this._students.find(s => String(s.id) === String(thesis.student_id));
                if (student) studentSel.value = String(student.id);
            }
        },

        async _renderThreads() {
            const root = document.getElementById('msgThreadList');
            if (!root || !this._isStaff) return;
            const rows = await api.get('/messages/');
            if (!Array.isArray(rows)) { root.innerHTML = ''; return; }

            const term = (document.getElementById('msgStudentSearch')?.value || '').trim().toLowerCase();
            const groups = {};
            rows.forEach(m => {
                const counterpart = String(m.sender_id) === String(this._myId)
                    ? String(m.recipient_id || '')
                    : String(m.sender_id);
                if (!counterpart) return;
                const s = this._studentByUser[counterpart];
                if (!s) return;
                if (!groups[counterpart]) groups[counterpart] = { student: s, count: 0, last: m, unread: 0 };
                groups[counterpart].count++;
                if (!m.is_read && String(m.sender_id) !== String(this._myId)) groups[counterpart].unread++;
                if ((m.created_at || '') > (groups[counterpart].last.created_at || '')) groups[counterpart].last = m;
            });

            const items = Object.values(groups)
                .filter(g => !term || g.student.name.toLowerCase().includes(term)
                    || String(g.student.student_code).toLowerCase().includes(term))
                .sort((a, b) => (b.last.created_at || '').localeCompare(a.last.created_at || ''));

            root.innerHTML = items.length ? items.map(g => `
                <button type="button" class="btn btn-outline btn-sm" onclick="Mensajeria.selectStudent('${g.student.id}')">
                    <span>${esc(g.student.name)}</span>
                    ${g.unread ? `<span class="badge badge-warning">${g.unread}</span>` : ''}
                </button>`).join('')
                : '<p class="text-xs text-slate-400">Aún no hay conversaciones.</p>';
            if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
        },

        async selectStudent(studentId) {
            const studentSel = document.getElementById('msgStudent');
            if (studentSel) studentSel.value = String(studentId);
            this._fillThesesForStudent();
            await this.load();
        },

        async load() {
            const list = document.getElementById('msgList');
            if (!list) return;
            const thesisId = document.getElementById('msgThesis')?.value || '';
            const student = this._selectedStudent();
            let rows = await api.get('/messages/' + (thesisId ? `?thesis_id=${encodeURIComponent(thesisId)}` : ''));
            if (!Array.isArray(rows)) {
                list.innerHTML = '<p class="text-xs text-slate-500 text-center py-6">No se pudieron cargar los mensajes.</p>';
                return;
            }
            if (this._isStaff && !thesisId && student) {
                rows = rows.filter(m => String(m.sender_id) === String(student.user_id)
                    || String(m.recipient_id) === String(student.user_id));
            }
            this._lastRows = rows;
            if (!rows.length) {
                list.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">No hay mensajes en esta conversación.</p>';
                return;
            }

            list.innerHTML = rows.map(m => {
                const mine = this._myId && String(m.sender_id) === String(this._myId);
                const unread = !mine && !m.is_read;
                const attach = m.has_attachment
                    ? `<button type="button" class="btn btn-outline btn-sm mt-2" onclick="Mensajeria.download(${m.id})">
                          <i data-lucide="paperclip" width="13" height="13"></i>
                          <span>${esc(m.attachment_name || 'Descargar archivo')}</span>
                        </button>`
                    : '';
                return `<div class="rounded-xl border ${mine ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white'} p-3 ${unread ? 'ring-1 ring-amber-200' : ''}">
                    <div class="flex items-center justify-between gap-2">
                        <p class="text-[11px] font-bold text-slate-700">
                            ${esc(m.sender_name || 'Usuario')}
                            <span class="badge badge-neutral">${esc(m.sender_role || '')}</span>
                        </p>
                        <span class="text-[10px] text-slate-400">${esc(m.created_at || '')}</span>
                    </div>
                    <p class="text-[13px] text-slate-700 mt-1 whitespace-pre-wrap">${esc(m.content)}</p>
                    ${attach}
                    ${unread ? `<button type="button" class="btn btn-ghost btn-sm mt-2" onclick="Mensajeria.markRead(${m.id})">
                        <i data-lucide="check" width="13" height="13"></i><span>Marcar como leído</span>
                    </button>` : ''}
                </div>`;
            }).join('');

            list.scrollTop = list.scrollHeight;
            if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
        },

        async send() {
            const content = (document.getElementById('msgContent')?.value || '').trim();
            if (!content) {
                UI.notify('Escriba el mensaje antes de enviar.', 'warning');
                document.getElementById('msgContent')?.focus();
                return;
            }
            const thesisId = document.getElementById('msgThesis')?.value || '';
            if (!thesisId) {
                UI.notify('Seleccione el expediente del mensaje.', 'warning');
                return;
            }
            this._syncRecipientFromThesis();
            const fd = new FormData();
            fd.append('content', content);
            fd.append('thesis_id', thesisId);
            if (this._isStaff) {
                const student = this._selectedStudent();
                if (!student) {
                    UI.notify('Seleccione el estudiante destinatario.', 'warning');
                    return;
                }
                fd.append('recipient_id', student.user_id);
            }
            const file = document.getElementById('msgFile')?.files?.[0];
            if (file) fd.append('attachment', file);

            const btn = document.getElementById('msgSend');
            UI.setLoading(btn, true, 'Enviando…');
            const res = await api.post('/messages/', fd);
            UI.setLoading(btn, false);
            if (!res || res.error) {
                UI.notify((res && res.error) || 'No se pudo enviar el mensaje.', 'error');
                return;
            }
            document.getElementById('msgContent').value = '';
            const fileInput = document.getElementById('msgFile');
            if (fileInput) fileInput.value = '';
            const label = document.getElementById('msgFileName');
            if (label) label.textContent = 'Adjuntar archivo';
            UI.notify('Mensaje enviado correctamente.', 'success');
            await this.load();
            await this._renderThreads();
        },

        async markRead(id) {
            await api.put(`/messages/${id}/read`, {});
            await this.load();
            await this._renderThreads();
        },

        async download(id) {
            try {
                const blob = await api.getBlob(`/messages/${id}/attachment`);
                const meta = (this._lastRows || []).find(m => String(m.id) === String(id));
                const name = (meta && meta.attachment_name) || 'archivo';
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            } catch (e) {
                UI.notify('No se pudo descargar el archivo.', 'error');
            }
        }
    };

    window.Mensajeria = Mensajeria;
})(window);
