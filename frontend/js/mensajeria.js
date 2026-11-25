/**
 * mensajeria.js — Panel de mensajería bidireccional Tesista ↔ Secretaría.
 * Permite enviar mensajes con archivo adjunto y ver la conversación por
 * expediente. Detecta el rol del usuario para mostrar el destinatario.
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

        async mount(opts) {
            this._opts = opts || {};
            this._root = document.getElementById(opts.containerId);
            if (!this._root) return;

            const session = (window.UI && typeof UI.session === 'function') ? UI.session() : null;
            const role = String((session && session.role) || '').toUpperCase();
            const isStaff = role === 'SECRETARIA' || role === 'ADMINISTRADOR';
            this._isStaff = isStaff;
            this._myId = session ? session.user_id : null;

            const recipientField = isStaff
                ? `<div>
                     <label class="label" for="msgRecipient">Para (tesista)</label>
                     <select id="msgRecipient" class="select">
                       <option value="">— Cargando tesistas… —</option>
                     </select>
                   </div>`
                : '';

            this._root.innerHTML = `
            <section class="card card-pad space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
                    <div class="section-title">
                        <i data-lucide="messages-square" class="w-4 h-4 text-slate-500"></i>
                        ${isStaff ? 'Mensajes de expedientes' : 'Mis mensajes con Secretaría'}
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" onclick="Mensajeria.load()">
                        <i data-lucide="refresh-cw" width="14" height="14"></i><span>Actualizar</span>
                    </button>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="label" for="msgThesis">Expediente</label>
                        <select id="msgThesis" class="select">
                          <option value="">— Cargando expedientes… —</option>
                        </select>
                    </div>
                    ${recipientField}
                </div>

                <div id="msgList" class="space-y-3 max-h-[26rem] overflow-y-auto pr-1">
                    <p class="text-xs text-slate-400 text-center py-6"><span class="spinner"></span> Cargando mensajes…</p>
                </div>

                <div class="border-t border-slate-100 pt-4 space-y-3">
                    <label for="msgContent" class="label">Nuevo mensaje</label>
                    <textarea id="msgContent" class="input" rows="3" maxlength="2000"
                              placeholder="Escriba su mensaje para ${isStaff ? 'el tesista' : 'Secretaría'}…"></textarea>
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

            const fileInput = document.getElementById('msgFile');
            if (fileInput) {
                fileInput.addEventListener('change', () => {
                    const label = document.getElementById('msgFileName');
                    if (label) label.textContent = fileInput.files && fileInput.files[0]
                        ? fileInput.files[0].name : 'Adjuntar archivo';
                });
            }
            document.getElementById('msgThesis')?.addEventListener('change', () => this.load());

            await this._loadOptions();
            await this.load();
        },

        async _loadOptions() {
            const theses = await api.get('/theses/');
            this._theses = Array.isArray(theses) ? theses : [];
            const sel = document.getElementById('msgThesis');
            if (sel) {
                sel.innerHTML = '<option value="">— General / sin expediente —</option>'
                    + this._theses.map(t => `<option value="${t.id}">${esc(t.expediente_code || t.cut_code || ('EXP-' + t.id))} — ${esc(t.title || '')}</option>`).join('');
            }

            if (this._isStaff) {
                const students = await api.get('/users/students');
                const rec = document.getElementById('msgRecipient');
                if (rec) {
                    const list = Array.isArray(students) ? students : [];
                    rec.innerHTML = '<option value="">— Seleccione tesista —</option>'
                        + list.map(s => `<option value="${s.user_id}">${esc(s.name)} (${esc(s.student_code)})</option>`).join('');
                }
            }

            const forced = this._opts && this._opts.thesisId;
            if (forced && sel) sel.value = String(forced);
        },

        async load() {
            const list = document.getElementById('msgList');
            if (!list) return;
            const thesisId = document.getElementById('msgThesis')?.value || '';
            const url = '/messages/' + (thesisId ? `?thesis_id=${encodeURIComponent(thesisId)}` : '');
            const rows = await api.get(url);
            if (!Array.isArray(rows)) {
                list.innerHTML = '<p class="text-xs text-slate-500 text-center py-6">No se pudieron cargar los mensajes.</p>';
                return;
            }
            this._lastRows = rows;
            if (!rows.length) {
                list.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">No hay mensajes para este expediente. Sea el primero en escribir.</p>';
                return;
            }

            list.innerHTML = rows.map(m => {
                const mine = this._myId && String(m.sender_id) === String(this._myId);
                const unread = !mine && !m.is_read;
                const attach = m.has_attachment
                    ? `<button type="button" class="btn btn-outline btn-sm mt-2"
                              onclick="Mensajeria.download(${m.id})">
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
            if (this._isStaff) {
                const rec = document.getElementById('msgRecipient')?.value || '';
                if (!rec) {
                    UI.notify('Seleccione el tesista destinatario.', 'warning');
                    return;
                }
            }

            const fd = new FormData();
            fd.append('content', content);
            fd.append('thesis_id', thesisId);
            if (this._isStaff) fd.append('recipient_id', document.getElementById('msgRecipient').value);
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
            const text = document.getElementById('msgContent');
            if (text) text.value = '';
            const fileInput = document.getElementById('msgFile');
            if (fileInput) fileInput.value = '';
            const label = document.getElementById('msgFileName');
            if (label) label.textContent = 'Adjuntar archivo';
            UI.notify('Mensaje enviado correctamente.', 'success');
            this.load();
        },

        async markRead(id) {
            await api.put(`/messages/${id}/read`, {});
            this.load();
        },

        /** Descarga autenticada del adjunto (el proxy exige el JWT en la cabecera). */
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
