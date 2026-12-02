/**
 * mensajeria.js — Mensajería de tesistas y jurados con Secretaría.
 * ---------------------------------------------------------------------------
 * Secretaría responde por ID del tesista, sin depender del expediente.
 * Tesistas y jurados ven sus conversaciones con Secretaría.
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
        _teachers: [],
        _studentById: {},
        _studentByUser: {},
        _contactByKey: {},
        _contactByUser: {},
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

            const contactField = this._isStaff ? '' : `
                <div>
                    <span class="label">Destinatario</span>
                    <span class="badge badge-primary">Secretaría</span>
                </div>`;

            this._root.innerHTML = `
            <section class="card card-pad space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
                    <div class="section-title">
                        <i data-lucide="messages-square" class="w-4 h-4 text-slate-500"></i>
                        ${this._isStaff ? 'Mensajes de tesistas' : 'Mis mensajes con Secretaría'}
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" onclick="Mensajeria.load()">
                        <i data-lucide="refresh-cw" width="14" height="14"></i><span>Actualizar</span>
                    </button>
                </div>

                ${this._isStaff ? `
                <div class="space-y-3">
                    <input type="search" id="msgStudentSearch" class="input"
                           placeholder="Buscar por ID, código o nombre del tesista…">
                    <div class="table-wrap">
                        <table class="table is-compact">
                            <thead>
                                <tr>
                                    <th>ID</th><th>Tesista</th><th>Código</th>
                                    <th>Último mensaje</th><th>Fecha</th>
                                    <th>Pendientes</th><th>Acción</th>
                                </tr>
                            </thead>
                            <tbody id="msgThreadList">
                                <tr><td colspan="7" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando conversaciones…
                                </td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>` : ''}

                <div class="${this._isStaff ? 'hidden' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}">
                    ${contactField}
                    <div ${this._isStaff ? 'class="hidden"' : ''}>
                        <label class="label" for="msgThesis">Expediente</label>
                        <select id="msgThesis" class="select">
                            <option value="">— Cargando expedientes… —</option>
                        </select>
                    </div>
                </div>

                <div id="msgConversation" class="${this._isStaff ? 'hidden' : ''} space-y-3 border-t border-slate-100 pt-4">
                ${this._isStaff ? `
                    <div class="flex items-center justify-between gap-3">
                        <div>
                            <span class="label">Conversación seleccionada</span>
                            <p id="msgConversationTitle" class="font-semibold text-slate-800">—</p>
                        </div>
                        <button type="button" class="btn btn-outline btn-sm" onclick="Mensajeria.closeConversation()">
                            <i data-lucide="x" width="14" height="14"></i><span>Cerrar</span>
                        </button>
                    </div>` : ''}
                <div id="msgList" class="max-h-[26rem] overflow-y-auto">
                    <p class="text-xs text-slate-400 text-center py-6"><span class="spinner"></span> Cargando mensajes…</p>
                </div>

                <div class="border-t border-slate-100 pt-4 space-y-3">
                    <label for="msgContent" class="label">Nuevo mensaje</label>
                    <textarea id="msgContent" class="input" rows="3" maxlength="2000"
                              placeholder="Escriba su mensaje para ${this._isStaff ? 'el destinatario' : 'Secretaría'}…"></textarea>
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <label class="btn btn-outline btn-sm cursor-pointer">
                            <i data-lucide="paperclip" width="14" height="14"></i><span id="msgFileName">Adjuntar archivo (opcional)</span>
                            <input type="file" id="msgFile" class="hidden" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt">
                        </label>
                        <button type="button" id="msgSend" class="btn btn-primary btn-sm" onclick="Mensajeria.send()">
                            <i data-lucide="send" width="14" height="14"></i><span>Enviar mensaje</span>
                        </button>
                    </div>
                </div>
                </div>
            </section>`;

            document.getElementById('msgFile')?.addEventListener('change', (e) => {
                const label = document.getElementById('msgFileName');
                if (label) label.textContent = e.target.files && e.target.files[0]
                    ? e.target.files[0].name : 'Adjuntar archivo (opcional)';
            });
            document.getElementById('msgThesis')?.addEventListener('change', () => {
                this._syncRecipientFromThesis();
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
                const [students] = await Promise.all([api.get('/users/students')]);
                this._students = Array.isArray(students) ? students : [];
                this._teachers = [];
                this._studentById = {};
                this._studentByUser = {};
                this._contactByKey = {};
                this._contactByUser = {};
                this._students.forEach(s => {
                    this._studentById[String(s.id)] = s;
                    this._studentByUser[String(s.user_id)] = s;
                    const contact = { ...s, type: 'TESISTA', key: `TESISTA:${s.id}` };
                    this._contactByKey[contact.key] = contact;
                    this._contactByUser[String(s.user_id)] = contact;
                });
            }

            if (!this._isStaff) this._fillThesesForStudent();
            const forced = this._opts && this._opts.thesisId;
            const sel = document.getElementById('msgThesis');
            if (forced && sel) {
                sel.value = String(forced);
                this._syncRecipientFromThesis();
            }
        },

        _selectedContact() {
            if (!this._isStaff) return null;
            return this._contactByKey[this._selectedContactKey || ''] || null;
        },

        _fillThesesForStudent() {
            const sel = document.getElementById('msgThesis');
            if (!sel) return;
            const contact = this._selectedContact();
            const list = contact
                ? this._theses.filter(t => contact.type === 'TESISTA'
                    ? String(t.student_id) === String(contact.id)
                    : (Array.isArray(t.jury_teacher_ids)
                        && t.jury_teacher_ids.some(id => String(id) === String(contact.id))))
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
                const current = this._selectedContact();
                if (!current) {
                    const student = this._students.find(s => String(s.id) === String(thesis.student_id));
                    if (student) studentSel.value = `TESISTA:${student.id}`;
                }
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
                const sentByStaff = String(m.sender_role || '').toUpperCase() === 'SECRETARIA'
                    || String(m.sender_role || '').toUpperCase() === 'ADMINISTRADOR';
                const counterpart = sentByStaff
                    ? String(m.recipient_id || '')
                    : String(m.sender_id || '');
                if (!counterpart) return;
                const contact = this._contactByUser[counterpart];
                if (!contact) return;
                if (!groups[counterpart]) groups[counterpart] = { contact, count: 0, last: m, unread: 0 };
                groups[counterpart].count++;
                if (!m.is_read && String(m.sender_id) !== String(this._myId)) groups[counterpart].unread++;
                if ((m.created_at || '') > (groups[counterpart].last.created_at || '')) groups[counterpart].last = m;
            });

            const items = Object.values(groups)
                .filter(g => !term || g.contact.name.toLowerCase().includes(term)
                    || String(g.contact.student_code || g.contact.teacher_code || '').toLowerCase().includes(term)
                    || g.contact.type.toLowerCase().includes(term))
                .sort((a, b) => (b.last.created_at || '').localeCompare(a.last.created_at || ''));

            root.innerHTML = items.length ? items.map(g => `
                <tr>
                    <td class="mono font-semibold">#${esc(g.contact.id)}</td>
                    <td>${esc(g.contact.name)}</td>
                    <td class="mono">${esc(g.contact.student_code || '—')}</td>
                    <td class="truncate" style="max-width:22rem" title="${esc(g.last.content || '')}">
                        ${esc(g.last.content || '—')}
                    </td>
                    <td>${esc(g.last.created_at || '—')}</td>
                    <td>${g.unread
                        ? `<span class="badge badge-warning">${g.unread}</span>`
                        : '<span class="badge badge-neutral">0</span>'}</td>
                    <td>
                        <button type="button" class="btn btn-primary btn-sm"
                                onclick="Mensajeria.selectContact('${g.contact.key}')">
                            <i data-lucide="reply" width="13" height="13"></i><span>Responder</span>
                        </button>
                    </td>
                </tr>`).join('')
                : '<tr><td colspan="7" class="text-center text-muted" style="padding:2rem">Aún no hay conversaciones.</td></tr>';
            if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
        },

        async selectContact(contactKey) {
            this._selectedContactKey = String(contactKey);
            const contact = this._selectedContact();
            const panel = document.getElementById('msgConversation');
            panel?.classList.remove('hidden');
            const title = document.getElementById('msgConversationTitle');
            if (title && contact) {
                title.textContent = `#${contact.id} · ${contact.name} · ${contact.student_code || 'Sin código'}`;
            }
            await this.load();
            document.getElementById('msgContent')?.focus();
            panel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },

        closeConversation() {
            this._selectedContactKey = '';
            document.getElementById('msgConversation')?.classList.add('hidden');
        },

        async load() {
            const list = document.getElementById('msgList');
            if (!list) return;
            const contact = this._selectedContact();
            const thesisId = document.getElementById('msgThesis')?.value || '';
            if (this._isStaff && !contact) {
                list.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Seleccione Responder en una conversación.</p>';
                return;
            }
            let rows = await api.get('/messages/' + (
                this._isStaff
                    ? `?student_id=${encodeURIComponent(contact.id)}`
                    : (thesisId ? `?thesis_id=${encodeURIComponent(thesisId)}` : '')
            ));
            if (!Array.isArray(rows)) {
                list.innerHTML = '<p class="text-xs text-slate-500 text-center py-6">No se pudieron cargar los mensajes.</p>';
                return;
            }
            this._lastRows = rows;
            if (!rows.length) {
                list.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">No hay mensajes en esta conversación.</p>';
                return;
            }

            list.innerHTML = `<div class="table-wrap"><table class="table is-compact">
                <thead><tr><th>Remitente</th><th>Mensaje</th><th>Adjunto</th><th>Fecha</th><th>Estado</th></tr></thead>
                <tbody>${rows.map(m => {
                const mine = this._myId && String(m.sender_id) === String(this._myId);
                const unread = !mine && !m.is_read;
                const attach = m.has_attachment
                    ? `<button type="button" class="btn btn-outline btn-sm mt-2" onclick="Mensajeria.download(${m.id})">
                          <i data-lucide="paperclip" width="13" height="13"></i>
                          <span>${esc(m.attachment_name || 'Descargar archivo')}</span>
                        </button>`
                    : '';
                return `<tr class="${unread ? 'bg-amber-50' : ''}">
                    <td>${esc(m.sender_name || 'Usuario')}<span class="badge badge-neutral ml-1">${esc(m.sender_role || '')}</span></td>
                    <td class="whitespace-pre-wrap">${esc(m.content)}</td>
                    <td>${attach || '—'}</td>
                    <td>${esc(m.created_at || '—')}</td>
                    <td>${unread
                        ? `<button type="button" class="btn btn-ghost btn-sm" onclick="Mensajeria.markRead(${m.id})">Marcar leído</button>`
                        : '<span class="badge badge-neutral">Leído</span>'}</td>
                </tr>`;
            }).join('')}</tbody></table></div>`;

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
            if (!this._isStaff && !thesisId) {
                UI.notify('Seleccione el expediente del mensaje.', 'warning');
                return;
            }
            this._syncRecipientFromThesis();
            const payload = {
                content,
            };
            if (thesisId) payload.thesis_id = thesisId;
            if (this._isStaff) {
                const contact = this._selectedContact();
                if (!contact) {
                    UI.notify('Seleccione Responder en la fila del tesista.', 'warning');
                    return;
                }
                payload.student_id = contact.id;
            }
            const file = document.getElementById('msgFile')?.files?.[0];

            const btn = document.getElementById('msgSend');
            UI.setLoading(btn, true, 'Enviando…');
            let res;
            if (file) {
                const fd = new FormData();
                Object.entries(payload).forEach(([key, value]) => fd.append(key, value));
                fd.append('attachment', file);
                res = await api.post('/messages/', fd);
            } else {
                // Un mensaje de texto no necesita pasar por el flujo de carga
                // de archivos: el adjunto es completamente opcional.
                res = await api.post('/messages/', payload);
            }
            UI.setLoading(btn, false);
            if (!res || res.error) {
                UI.notify((res && res.error) || 'No se pudo enviar el mensaje.', 'error');
                return;
            }
            document.getElementById('msgContent').value = '';
            const fileInput = document.getElementById('msgFile');
            if (fileInput) fileInput.value = '';
            const label = document.getElementById('msgFileName');
            if (label) label.textContent = 'Adjuntar archivo (opcional)';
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
