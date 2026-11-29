/**
 * posgrado.js — Gestión integral de Posgrado UNHEVAL (Líneas M2.1 y M2.2).
 */
'use strict';

let academicCatalog = null;

const PROGRAMS_BY_LINE = {
    'M2.1': [
        'Maestría en Psicología',
        'Doctorado en Psicología',
        'Maestría en Educación',
        'Doctorado en Educación',
        'Maestría en Gestión Pública',
        'Doctorado en Ciencias de la Salud'
    ],
    'M2.2': [
        'Segunda Especialidad Profesional en Psicología Clínica y de la Salud',
        'Segunda Especialidad Profesional en Psicología Educativa',
        'Segunda Especialidad Profesional en Neuropsicología'
    ]
};

document.addEventListener('DOMContentLoaded', async () => {
    if (typeof checkSession === 'function') checkSession();
    await loadAcademicConfig();
    await loadPosgradoExpedientes();
    if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
});

async function loadAcademicConfig() {
    try {
        const data = await api.get('/theses/academic-config');
        if (data && typeof data === 'object') {
            academicCatalog = data;
        }
    } catch (_e) {
        console.warn('[Posgrado] No se pudo cargar catálogo remoto, usando predeterminado.');
    }
}

window.onAcademicLineChange = function () {
    const line = document.getElementById('expAcademicLine')?.value || 'M2.1';
    const select = document.getElementById('expProgramType');
    const lblTitle = document.getElementById('lblExpTitle');
    const lblStudent = document.getElementById('lblStudentCode');

    const programs = (academicCatalog && academicCatalog[line]?.programs?.map(p => p.name))
        || PROGRAMS_BY_LINE[line]
        || [];

    if (select) {
        select.innerHTML = programs.map(p => `<option value="${UI.escapeAttr(p)}">${UI.escapeHTML(p)}</option>`).join('');
    }

    if (lblTitle) {
        lblTitle.textContent = line === 'M2.2'
            ? 'Título del Trabajo Académico o Proyecto de Tesis *'
            : 'Título del Proyecto de Tesis *';
    }

    if (lblStudent) {
        lblStudent.textContent = line === 'M2.2'
            ? 'Código de Estudiante / Especialista *'
            : 'Código de Estudiante / Maestrando *';
    }
};

window.handleCreateExpediente = async function (event) {
    event.preventDefault();
    const btn = document.getElementById('btnSubmitExpediente');
    const line = document.getElementById('expAcademicLine')?.value || 'M2.1';
    const title = (document.getElementById('expTitle')?.value || '').trim();
    const studentCode = (document.getElementById('expStudentCode')?.value || '').trim();
    const programType = (document.getElementById('expProgramType')?.value || '').trim();
    const researchLine = (document.getElementById('expResearchLine')?.value || '').trim();

    if (!title || !studentCode) {
        UI.notify('Por favor complete todos los campos obligatorios.', 'error');
        return;
    }

    UI.setLoading(btn, true, 'Registrando…');

    try {
        const payload = {
            title,
            student_code: studentCode,
            academic_line: line,
            program_type: programType,
            research_line: researchLine,
            stage: 1
        };

        const res = await api.post('/theses/', payload);
        UI.setLoading(btn, false);

        if (!res || res.error || !res.id) {
            UI.notify(res?.error || 'No se pudo crear el expediente.', 'error');
            return;
        }

        UI.notify(`Expediente creado exitosamente. CUT asignado: ${res.cut_code || res.id}`, 'success');
        document.getElementById('newExpedienteForm')?.reset();
        window.onAcademicLineChange();
        await loadPosgradoExpedientes();

    } catch (err) {
        UI.setLoading(btn, false);
        UI.notify(`Error al registrar expediente: ${err.message}`, 'error');
    }
};

async function loadPosgradoExpedientes() {
    const tbody = document.getElementById('thesesTableBody') || document.getElementById('expTableBody');
    if (!tbody) return;

    try {
        const list = await api.get('/theses/');
        if (!Array.isArray(list)) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-slate-400">Sin datos de expedientes</td></tr>';
            return;
        }

        const badge = document.getElementById('expTotalBadge');
        if (badge) badge.textContent = list.length;

        tbody.innerHTML = list.map(t => {
            const line = t.academic_line || 'M2.1';
            const lineTag = line === 'M2.2'
                ? '<span class="badge badge-warning text-[10px]">M2.2 · Seg. Especialidad</span>'
                : '<span class="badge badge-primary text-[10px]">M2.1 · Maestría/Doctorado</span>';

            return `
                <tr>
                    <td class="font-mono text-[11px] font-bold text-slate-700">${UI.escapeHTML(t.cut_code || UI.expedienteCode(t))}</td>
                    <td>
                        <p class="font-bold text-slate-800 text-xs">${UI.escapeHTML(t.author || 'Tesista registrado')}</p>
                        <p class="text-[10px] text-slate-400">${UI.escapeHTML(t.student_code || '—')}</p>
                    </td>
                    <td class="max-w-xs">
                        <p class="truncate text-xs font-medium" title="${UI.escapeAttr(t.title)}">${UI.escapeHTML(t.title)}</p>
                        <p class="text-[10px] text-slate-500">${UI.escapeHTML(t.program_type || '')}</p>
                    </td>
                    <td>${lineTag}</td>
                    <td><span class="badge badge-neutral text-[10px]">${UI.escapeHTML(t.stage_status || t.status)}</span></td>
                    <td>
                        <a href="../secretaria/ver-expediente.php?id=${encodeURIComponent(t.id)}" class="btn btn-outline btn-sm text-[11px] py-1">
                            <i data-lucide="eye" class="w-3.5 h-3.5"></i>
                            <span>Ver</span>
                        </a>
                    </td>
                </tr>
            `;
        }).join('');

        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-red-500">Error al cargar expedientes: ${UI.escapeHTML(err.message)}</td></tr>`;
    }
}
