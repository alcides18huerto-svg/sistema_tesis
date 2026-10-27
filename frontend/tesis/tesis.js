/**
 * Módulo de Tesis y Documentos
 */
let allTheses = [];

document.addEventListener('DOMContentLoaded', async () => {
    if (typeof checkSession === 'function') checkSession();

    if (document.getElementById('theses-grid')) {
        await loadTheses();
    }

    if (document.getElementById('detailContainer')) {
        await loadThesisDetail();
    }

    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegisterSubmit);
    }
});

/**
 * Registrar nuevo expediente vía POST /api/theses/ (datos reales, sin mock)
 */
async function handleRegisterSubmit(e) {
    e.preventDefault();
    const resultEl = document.getElementById('regResult');
    const title = document.getElementById('regTitle')?.value.trim();
    const studentCode = document.getElementById('regStudentCode')?.value.trim();
    const school = document.getElementById('regSchool')?.value.trim();
    const advisor = document.getElementById('regAdvisor')?.value.trim();
    const expediente = document.getElementById('regExpediente')?.value.trim();

    if (!title || !studentCode) {
        if (resultEl) { resultEl.style.display = 'block'; resultEl.innerHTML = '<p style="color:var(--color-danger);">⚠️ Ingrese el título y el código real del estudiante.</p>'; }
        return;
    }

    const res = await api.post('/theses/', {
        title: title,
        student_code: studentCode,
        advisor_name: advisor || '',
        expediente_code: expediente || '',
        school: school || ''
    });

    if (res.error) {
        if (resultEl) { resultEl.style.display = 'block'; resultEl.innerHTML = `<p style="color:var(--color-danger);">❌ No se pudo registrar: ${escapeHTML(res.error)}</p>`; }
        return;
    }

    if (resultEl) {
        resultEl.style.display = 'block';
        resultEl.innerHTML = `<p style="color:var(--color-success);">✅ Expediente registrado exitosamente con ID ${res.id}. <a href="listado.php" style="text-decoration:underline;">Ver listado</a></p>`;
    }
    document.getElementById('registerForm').reset();
}

async function loadTheses() {
    const grid = document.getElementById('theses-grid');

    try {
        const data = await api.get('/theses/');
        if (data.error) throw new Error(data.error);
        
        allTheses = data;
        renderTheses(allTheses);
    } catch (e) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:var(--space-8);color:var(--color-danger);">
            <p>Error cargando expedientes: ${escapeHTML(String(e.message))}</p>
        </div>`;
    }
}

function renderTheses(list) {
    const grid = document.getElementById('theses-grid');
    const count = document.getElementById('result-count');

    if (count) {
        count.textContent = `${list.length} expediente${list.length !== 1 ? 's' : ''} encontrado${list.length !== 1 ? 's' : ''}`;
    }

    if (list.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:var(--space-8);color:var(--color-text-muted);">
            <div style="font-size:2.5rem;margin-bottom:var(--space-3);">📭</div>
            <p>No se encontraron expedientes con los filtros seleccionados.</p>
        </div>`;
        return;
    }

    grid.innerHTML = list.map(t => buildCard(t)).join('');
}

function filterTheses() {
    const search = document.getElementById('searchInput').value.toLowerCase();
    const status = document.getElementById('statusFilter').value;

    const filtered = allTheses.filter(t => {
        const matchSearch = !search ||
            (t.title  && t.title.toLowerCase().includes(search)) ||
            (t.author && t.author.toLowerCase().includes(search));
        const matchStatus = !status || t.status === status;
        return matchSearch && matchStatus;
    });

    renderTheses(filtered);
}

function buildCard(t) {
    const statusMap = {
        'EN_REVISION': { color: 'var(--color-warning)', label: 'En Revisión' },
        'APROBADO':    { color: 'var(--color-success)', label: 'Aprobado'    },
        'OBSERVADO':   { color: 'var(--color-danger)',  label: 'Observado'   },
        'REGISTRADO':  { color: 'var(--color-primary)', label: 'Registrado'  },
        'RECHAZADO':   { color: '#ef4444',              label: 'Rechazado'   },
    };
    const s = statusMap[t.status] || { color: 'var(--color-text-muted)', label: String(t.status || 'Desconocido') };
    const tlIcons = { 'verde': '🟢', 'amarillo': '🟡', 'rojo': '🔴' };
    const tl = t.traffic_light ? `<span title="Semáforo de plazo">${tlIcons[t.traffic_light] || ''}</span>` : '';
    const date = t.submission_date ? t.submission_date.split(' ')[0] : '';
    const id = String(t.id || '');
    const detalleUrl = 'detalle.php?id=' + encodeURIComponent(id);

    return `
        <div class="card" onclick="window.location.href='detalle.php?id=${id}'" style="cursor:pointer; transition: transform 0.15s ease, box-shadow 0.15s ease;"
             onmouseover="this.style.transform='translateY(-3px)'" onmouseout="this.style.transform=''">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:var(--space-2);">
                <span style="background:var(--color-surface-hover);padding:2px 10px;border-radius:12px;color:${s.color};font-size:0.8rem;font-weight:500;">
                    ${escapeHTML(s.label)}
                </span>
                <div style="display:flex;align-items:center;gap:var(--space-1);">
                    ${tl}
                    <span style="font-size:0.78rem; color:var(--color-text-muted);">${id ? 'ID-' + id : ''}</span>
                </div>
            </div>
            <h3 style="margin:var(--space-2) 0; font-size:0.95rem; line-height:1.4;">${escapeHTML(t.title)}</h3>
            <p style="color:var(--color-text-muted); font-size:0.82rem;">${escapeHTML(t.author)} · ${date}</p>
        </div>`;
}

function escapeHTML(str) {
    const d = document.createElement('div');
    d.textContent = str || '';
    return d.innerHTML;
}

/* ============================================
   DETALLE DE TESIS
   ============================================ */
async function loadThesisDetail() {
    const urlParams = new URLSearchParams(window.location.search);
    const thesisId = urlParams.get('id');

    if (!thesisId) {
        document.getElementById('loadingState').innerHTML = '<p>No se especificó un expediente.</p>';
        return;
    }

    try {
        const data = await api.get(`/theses/${thesisId}`);
        if (data.error) throw new Error(data.error);
        renderThesisDetails(data);
    } catch (e) {
        document.getElementById('loadingState').innerHTML = `<p style="color:var(--color-danger)">Error cargando expediente: ${escapeHTML(String(e.message))}</p>`;
    }
}

function renderThesisDetails(t) {
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('detailContainer').style.display = 'block';

    const statusMap = {
        'EN_REVISION': { color: 'var(--color-warning)', label: 'En Revisión' },
        'APROBADO':    { color: 'var(--color-success)', label: 'Aprobado'    },
        'OBSERVADO':   { color: 'var(--color-danger)',  label: 'Observado'   },
        'REGISTRADO':  { color: 'var(--color-primary)', label: 'Registrado'  },
        'RECHAZADO':   { color: '#ef4444',              label: 'Rechazado'   }
    };
    const s = statusMap[t.status] || { color: 'var(--color-primary)', label: t.status || 'En Proceso' };

    document.getElementById('thesisTitle').textContent = t.title || 'Sin título';
    const badge = document.getElementById('thesisStatusBadge');
    badge.textContent = s.label;
    badge.style.color = s.color;

    document.getElementById('thesisMeta').textContent =
        `EXP-2026-${String(t.id).padStart(3, '0')} · ${t.author || 'Estudiante UNHEVAL'} · Cód. ${t.student_code || ''}`;

    document.getElementById('infoStatus').textContent = s.label;
    document.getElementById('infoStatus').style.color = s.color;
    document.getElementById('infoDate').textContent = t.submission_date || '—';

    const expedienteEl = document.getElementById('infoExpediente');
    if (expedienteEl) expedienteEl.textContent = t.expediente_code || `EXP-${String(t.id).padStart(3, '0')}`;

    // Días hábiles restantes según semáforo del backend
    const daysEl = document.getElementById('remainingDays');
    if (daysEl) {
        if (t.traffic_light && typeof t.traffic_light === 'object') {
            daysEl.textContent = t.traffic_light.remaining_days ?? '—';
            daysEl.style.color = (t.traffic_light.color === 'ROJO' || t.traffic_light.color === 'VENCIDO')
                ? 'var(--color-danger)' : (t.traffic_light.color === 'AMARILLO' ? 'var(--color-warning)' : 'var(--color-success)');
        } else {
            daysEl.textContent = '—';
            daysEl.style.color = 'var(--color-text-muted)';
        }
    }

    const advisorEl = document.getElementById('infoAdvisor');
    if (advisorEl) advisorEl.textContent = t.advisor_name || 'Pendiente de designación por Secretaría';

    // Jurados
    if (t.juries && t.juries.length > 0) {
        const juryUl = document.getElementById('juryList');
        const roleLabels = { 'PRESIDENTE': 'Presidente', 'SECRETARIO': 'Secretario', 'VOCAL': 'Vocal' };
        const roleIcons  = { 'PRESIDENTE': '👨‍🏫',        'SECRETARIO': '👨‍🏫',         'VOCAL': '👩‍🏫' };
        juryUl.innerHTML = t.juries.map(j => {
            const role = roleLabels[j.role] || j.role;
            const icon = roleIcons[j.role] || '👤';
            return `<li style="padding:var(--space-2) 0; border-bottom:1px solid var(--glass-border);">
                ${icon} <b>${role}:</b> ${escapeHTML(j.teacher_name)}
                <span style="font-size:0.75rem; color:var(--color-text-muted);">(${j.evaluation_status || 'Pendiente'})</span>
            </li>`;
        }).join('');
    } else {
        const juryUl = document.getElementById('juryList');
        if (juryUl) juryUl.innerHTML = '<li style="color:var(--color-text-muted); font-size:0.85rem;">Jurado aún no asignado.</li>';
    }

    // Documentos (con visualización real del contenido desde el backend)
    const docsList = document.getElementById('docsList');
    if (docsList) {
        if (t.documents && t.documents.length > 0) {
            const typeMap = {
                'PDF_TESIS': 'Tesis Oficial',
                'WORD_TESIS': 'Documento Word',
                'CARPETA_ADJUNTOS': 'Carpeta de Adjuntos',
                'INFORME_SIMILITUD': 'Informe de Similitud',
                'CARTA_APROBACION': 'Carta de Aprobación',
                'FICHA_INSCRIPCION': 'Ficha de Inscripción',
                'CERTIFICADO': 'Certificado'
            };
            const iconMap = { 'pdf': '📕', 'doc': '📘', 'docx': '📘', 'zip': '🗂️' };
            docsList.innerHTML = t.documents.map(d => {
                const ext = d.extension || (d.file_name || '').split('.').pop().toLowerCase();
                const icon = iconMap[ext] || '📄';
                window.__docFileNames = window.__docFileNames || {};
                window.__docFileNames[d.id] = d.file_name || '';
                const typeLabel = typeMap[d.type] || d.type || 'Documento';
                return `
                <li style="padding:var(--space-2) 0; border-bottom:1px solid var(--glass-border); display:flex; justify-content:space-between; align-items:center; gap:var(--space-2);">
                    <span style="cursor:pointer;" onclick="showThesisDocument(${d.id})">${icon} ${escapeHTML(d.file_name)} <span style="font-size:0.75rem;color:var(--color-text-muted);">(${escapeHTML(typeLabel)})</span></span>
                    <span style="display:flex; gap:6px;">
                        <button class="btn btn-outline" style="padding:4px 10px; font-size:0.8rem;"
                                onclick="showThesisDocument(${d.id})">Ver</button>
                        <button class="btn btn-outline" style="padding:4px 10px; font-size:0.8rem;"
                                onclick="downloadDocument(${d.id})">Descargar</button>
                    </span>
                </li>`;
            }).join('');

            // Guardar documentos para poder mostrar su contenido al hacer clic.
            window.__thesisDocuments = t.documents;
            // Mostrar automáticamente el contenido del primer documento.
            showThesisDocument(t.documents[0].id);
        } else {
            docsList.innerHTML = '<li style="color:var(--color-text-muted); font-size:0.85rem;">Sin documentos adjuntos.</li>';
        }
    }
}

/**
 * Muestra el contenido real del documento seleccionado en el visor.
 */
function showThesisDocument(docId) {
    const container = document.getElementById('docViewerContainer');
    if (!container) return;
    const docs = window.__thesisDocuments || [];
    const doc = docs.find(d => d.id === docId) || docs[0];
    if (!doc) return;
    if (typeof renderDocumentContent === 'function') {
        renderDocumentContent(container, doc);
    }
}

/**
 * Descarga un documento del backend enviando el token JWT (el endpoint está protegido).
 */
async function downloadDocument(documentId, fileName) {
    let token = (typeof getCachedToken === 'function') ? getCachedToken() : null;
    if (!token && typeof getApiToken === 'function') token = await getApiToken();

    if (!token) {
        alert('⚠️ Su sesión no tiene token válido. Vuelva a iniciar sesión.');
        return;
    }

    if (!fileName && window.__docFileNames && window.__docFileNames[documentId]) {
        fileName = window.__docFileNames[documentId];
    }
    fileName = fileName || `documento_${documentId}.pdf`;

    try {
        const response = await fetch(`${API_BASE_URL}/documents/file/${documentId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
            throw new Error(`El servidor respondió ${response.status}`);
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName || `documento_${documentId}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        alert('❌ No se pudo descargar el documento: ' + e.message);
    }
}
