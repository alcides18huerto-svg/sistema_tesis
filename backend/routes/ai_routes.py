import io
import os
import tempfile
from datetime import datetime

import pandas as pd
from flask import Blueprint, request, jsonify
from backend.ai.pandas.data_analysis import analyze_thesis_dataset
from backend.ai.nlp.text_analysis import extract_keywords, compute_similarity
from backend.ai.nlp.structure import check_structure
from backend.ai.sklearn.supervised import (
    predict_approval_probability,
    get_model_info,
    train_model,
    reset_model,
)
from backend.services.text_extraction import (
    extract_text,
    save_to_cache,
    save_structure_document,
    load_cached_texts,
    count_corpus,
    list_structure_documents,
    delete_structure_document,
    MIN_USEFUL_CHARS,
)
from backend.services.document_service import DocumentService, UPLOAD_FOLDER
from backend.services.audit_service import AuditService
from backend.services import llm_service
from backend.models.thesis import Thesis
from backend.models.dictamen import Dictamen
from backend.models.jury import Jury
from backend.models.evaluation import Evaluation
from backend.models.observation import Observation
from backend.utils.decorators import (
    token_required,
    role_required,
    get_request_user,
    get_request_role,
)
from backend.utils.access_control import can_access_thesis_id, db_get_thesis

ai_bp = Blueprint('ai_bp', __name__)

MAX_TEXT_LENGTH = 5000
SIMILARITY_SNIPPET = 20000  # límite por texto en las comparaciones Jaccard
ANALYZABLE_EXTS = ('pdf', 'docx', 'doc')


def _safe_int(value, default, minimum=None, maximum=None):
    try:
        n = int(value)
    except (TypeError, ValueError):
        return None
    if minimum is not None and n < minimum:
        return None
    if maximum is not None and n > maximum:
        return None
    return n


@ai_bp.route('/stats', methods=['GET'])
@token_required
def get_ai_stats():
    """
    Retorna estadísticas descriptivas del dataset de tesis (Pandas + NumPy).
    """
    stats = analyze_thesis_dataset()
    return jsonify(stats), 200


@ai_bp.route('/predict', methods=['POST'])
@token_required
def predict():
    """
    Predice la probabilidad de aprobación de una tesis con Random Forest (Scikit-learn).
    Body JSON: { num_observations, days_elapsed, area_id }
    """
    data = request.get_json(silent=True) or {}
    num_obs = _safe_int(data.get('num_observations', 0), 0, minimum=0, maximum=1000)
    days_elapsed = _safe_int(data.get('days_elapsed', 5), 5, minimum=0, maximum=3650)
    area_id = _safe_int(data.get('area_id', 1), 1, minimum=1, maximum=100)
    if num_obs is None or days_elapsed is None or area_id is None:
        return jsonify({"error": "Parámetros numéricos inválidos"}), 400

    prediction = predict_approval_probability(num_obs, days_elapsed, area_id)
    return jsonify(prediction), 200


@ai_bp.route('/nlp/keywords', methods=['POST'])
@token_required
def nlp_keywords():
    """
    Extrae palabras clave de un texto usando tokenización + stopwords en español.
    Body JSON: { text: "...", top_n: 10 }
    """
    data = request.get_json(silent=True) or {}
    text = data.get('text', '') or ''
    top_n = _safe_int(data.get('top_n', 10), 10, minimum=1, maximum=50) or 10

    if not isinstance(text, str) or not text.strip():
        return jsonify({"error": "El campo 'text' es requerido y no puede estar vacío."}), 400
    if len(text) > MAX_TEXT_LENGTH:
        return jsonify({"error": f"El texto supera el máximo de {MAX_TEXT_LENGTH} caracteres."}), 400

    keywords = extract_keywords(text, top_n=top_n)
    return jsonify({"keywords": keywords, "total": len(keywords)}), 200


@ai_bp.route('/nlp/similarity', methods=['POST'])
@token_required
def nlp_similarity():
    """
    Calcula la similitud (Jaccard) entre dos textos de tesis.
    Body JSON: { text1: "...", text2: "..." }
    """
    data = request.get_json(silent=True) or {}
    text1 = data.get('text1', '') or ''
    text2 = data.get('text2', '') or ''

    if not isinstance(text1, str) or not isinstance(text2, str):
        return jsonify({"error": "Los campos 'text1' y 'text2' deben ser texto."}), 400
    if not text1.strip() or not text2.strip():
        return jsonify({"error": "Los campos 'text1' y 'text2' son requeridos."}), 400
    if len(text1) > MAX_TEXT_LENGTH or len(text2) > MAX_TEXT_LENGTH:
        return jsonify({"error": f"Los textos superan el máximo de {MAX_TEXT_LENGTH} caracteres."}), 400

    similarity = compute_similarity(text1, text2)
    label = "Alta" if similarity >= 0.4 else "Media" if similarity >= 0.2 else "Baja"

    return jsonify({
        "similarity": round(similarity, 4),
        "similarity_percent": round(similarity * 100, 2),
        "label": label,
        "text1_preview": text1[:80] + "..." if len(text1) > 80 else text1,
        "text2_preview": text2[:80] + "..." if len(text2) > 80 else text2
    }), 200


@ai_bp.route('/nlp/wordcloud', methods=['GET'])
@token_required
def nlp_wordcloud():
    """
    Genera datos de nube de palabras a partir de títulos históricos de tesis.
    Retorna lista de { word, frequency } ordenada por frecuencia descendente.
    """
    sample_titles = [
        "Implementación de Algoritmos de Machine Learning para Optimización del Proceso de Revisión de Tesis",
        "Sistema de Recomendación Basado en Filtrado Colaborativo para Gestión Académica",
        "Procesamiento de Lenguaje Natural para Clasificación de Textos Académicos",
        "Modelo Predictivo con Árboles de Decisión para Evaluación de Tesis Universitarias",
        "Redes Neuronales Aplicadas a la Detección de Plagio en Documentos Académicos",
        "Análisis de Datos con Python para el Control de Calidad en la Educación Superior",
        "Sistema Inteligente de Gestión de Procesos Académicos con Aprendizaje Automático",
        "Optimización de Algoritmos de Clustering para Agrupación de Expedientes Universitarios",
        "Deep Learning para Reconocimiento de Patrones en Documentación Académica",
        "Minería de Datos para Predicción del Rendimiento Estudiantil en la UNHEVAL",
        "Implementación de un Sistema de Inteligencia Artificial para Gestión de Tesis",
        "Aplicación de Visión por Computadora en el Análisis de Documentos PDF Académicos",
        "Desarrollo de un Framework de Evaluación Automatizada para Tesis de Ingeniería",
        "Análisis Estadístico del Desempeño Académico con Técnicas de Big Data",
        "Modelo de Clasificación Supervisada para Predicción de Aprobación de Expedientes"
    ]
    full_text = " ".join(sample_titles)
    keywords = extract_keywords(full_text, top_n=20)
    return jsonify({"wordcloud": keywords}), 200


# =====================================================================
# Revisión completa de una tesis con IA para el jurado
# =====================================================================

def _pick_analysis_document(thesis):
    """Documento oficial analizable de la tesis (prioriza PDF/Word de tesis)."""
    docs = [d for d in thesis.documents
            if (d.file_path or '').rsplit('.', 1)[-1].lower() in ANALYZABLE_EXTS]
    if not docs:
        return None
    for preferred in ('PDF_TESIS', 'WORD_TESIS'):
        for d in docs:
            if d.type == preferred:
                return d
    return docs[0]


def _count_observations(thesis_id: int) -> int:
    return (Observation.query
            .join(Evaluation)
            .join(Jury)
            .filter(Jury.thesis_id == thesis_id)
            .count())


def _days_elapsed(thesis) -> int:
    if not thesis.submission_date:
        return 0
    return max(0, (datetime.utcnow() - thesis.submission_date).days)


def _similarity_report(thesis, text: str) -> dict:
    """Compara el texto de la tesis contra el corpus (cache + títulos)."""
    snippet = (text or '')[:SIMILARITY_SNIPPET]
    matches = []

    for item in load_cached_texts(exclude_thesis_id=thesis.id):
        percent = round(compute_similarity(snippet, item['text'][:SIMILARITY_SNIPPET]) * 100, 2)
        matches.append({
            "thesis_id": item.get('thesis_id'),
            "title": item.get('title') or 'Tesis sin título',
            "similarity_percent": percent,
            "source": "documento",
        })

    # Títulos de otras tesis como referencia mínima (aunque no haya corpus).
    others = (Thesis.query
              .filter(Thesis.id != thesis.id)
              .order_by(Thesis.submission_date.desc())
              .limit(50)
              .all())
    for other in others:
        if any(m['thesis_id'] == other.id and m['source'] == 'documento'
               for m in matches):
            continue
        percent = round(compute_similarity(snippet, other.title or '') * 100, 2)
        matches.append({
            "thesis_id": other.id,
            "title": other.title,
            "similarity_percent": percent,
            "source": "titulo",
        })

    matches.sort(key=lambda m: m['similarity_percent'], reverse=True)
    top = matches[:5]
    if not top:
        return {
            "max_percent": None,
            "label": "Sin datos",
            "matches": [],
            "available": False,
        }

    max_pct = top[0]['similarity_percent']
    label = "Alta" if max_pct >= 40 else "Media" if max_pct >= 20 else "Baja"
    return {
        "max_percent": max_pct,
        "label": label,
        "matches": top,
        "available": True,
    }


def _selected_reference_examples(thesis, raw_ids, user, role, current_text):
    """Compara con hasta dos expedientes accesibles y con resultado final."""
    if raw_ids is None:
        return [], None
    if not isinstance(raw_ids, list) or len(raw_ids) > 2:
        return None, (jsonify({"error": "Seleccione como máximo dos tesis de referencia."}), 400)
    if any(not isinstance(value, int) or isinstance(value, bool) or value < 1
           for value in raw_ids):
        return None, (jsonify({"error": "Los identificadores de referencia no son válidos."}), 400)
    if len(set(raw_ids)) != len(raw_ids):
        return None, (jsonify({"error": "No se puede seleccionar dos veces la misma referencia."}), 400)

    examples = []
    categories = set()
    current_has_text = len(current_text or '') >= MIN_USEFUL_CHARS
    for reference_id in raw_ids:
        reference = db_get_thesis(reference_id)
        if not reference:
            return None, (jsonify({"error": "Una tesis de referencia ya no existe."}), 404)
        if reference.id == thesis.id:
            return None, (jsonify({"error": "La tesis revisada no puede ser su propia referencia."}), 400)
        if not can_access_thesis_id(user, role, reference.id):
            return None, (jsonify({"error": "No tiene permiso para usar una tesis de referencia."}), 403)

        status = (reference.status or '').upper()
        if status in ('APROBADO', 'SUSTENTADO'):
            category, category_label = 'favorable', 'Resultado favorable'
        elif status in ('OBSERVADO', 'RECHAZADO'):
            category, category_label = 'requiere_revision', 'Requiere revisión'
        else:
            return None, (jsonify({
                "error": "Solo se pueden usar tesis aprobadas, sustentadas, observadas o rechazadas."
            }), 400)
        if category in categories:
            return None, (jsonify({
                "error": "Elija como máximo un ejemplo favorable y uno que requiera revisión."
            }), 400)
        categories.add(category)

        reference_text = ''
        document = _pick_analysis_document(reference)
        if document:
            safe_name = (document.file_path or '').replace('\\', '/').split('/')[-1]
            reference_text = extract_text(
                os.path.join(UPLOAD_FOLDER, safe_name)
            ).get('text') or ''

        has_reference_text = len(reference_text) >= MIN_USEFUL_CHARS
        if current_has_text and has_reference_text:
            left = current_text[:SIMILARITY_SNIPPET]
            right = reference_text[:SIMILARITY_SNIPPET]
            source = 'documento'
        else:
            left = thesis.title or ''
            right = reference.title or ''
            source = 'titulo'

        examples.append({
            "thesis_id": reference.id,
            "title": reference.title or 'Tesis sin título',
            "status": status,
            "category": category,
            "category_label": category_label,
            "similarity_percent": round(compute_similarity(left, right) * 100, 2),
            "source": source,
        })

    return examples, None


def _prediction_report(thesis) -> dict:
    """Predicción con datos reales de la tesis (observaciones, días, área)."""
    num_obs = _count_observations(thesis.id)
    days = _days_elapsed(thesis)
    # El modelo Thesis no tiene campo de área temática: se usa el valor por
    # defecto del modelo predictivo (1).
    prediction = predict_approval_probability(num_obs, days, area_id=1)
    model_info = get_model_info()
    prediction["model_source"] = model_info.get("source", "sintetico")
    prediction["training_samples"] = model_info.get("samples", 0)
    return prediction


def _local_review(thesis, stage='BORRADOR') -> dict:
    """Análisis local de la tesis: extracción, estructura, palabras clave,
    similitud con el corpus y predicción. Compartido por la revisión local
    y por la revisión con el asistente IA externo.

    `stage` ajusta el análisis al momento del procedimiento (PROYECTO,
    BORRADOR o SUSTENTACION).
    """
    warnings = []
    doc = _pick_analysis_document(thesis)
    extraction = {"text": "", "characters": 0, "method": "none", "warning": None}
    document_info = None

    if doc:
        document_info = {"id": doc.id, "name": doc.name, "type": doc.type}
        safe_name = (doc.file_path or '').replace('\\', '/').split('/')[-1]
        extraction = extract_text(os.path.join(UPLOAD_FOLDER, safe_name))
        if extraction.get("warning"):
            warnings.append(extraction["warning"])
    else:
        warnings.append("La tesis no tiene un documento analizable (PDF/Word).")

    text = extraction.get("text") or ""
    has_text = len(text) >= MIN_USEFUL_CHARS

    analysis_text = text if has_text else f"{thesis.title or ''}"
    if has_text:
        save_to_cache(thesis.id, thesis.title, text)

    structure = check_structure(text) if has_text else None
    if not has_text and doc:
        warnings.append(
            "No se pudo evaluar la estructura por falta de texto extraíble."
        )

    keywords = extract_keywords(analysis_text, top_n=10)
    similarity = _similarity_report(thesis, analysis_text)
    prediction = _prediction_report(thesis)

    # Ajuste dinámico: la probabilidad debe reflejar señales reales del análisis
    # (estructura, similitud, disponibilidad de texto), no solo el modelo base.
    try:
        base_prob = float(prediction.get("probability_approval", 0) or 0)
        factor = 1.0
        if structure and isinstance(structure, dict):
            completeness = float(structure.get("completeness_pct", 0) or 0)
            # Penaliza fuertemente documentos incompletos y premia estructura s?lida.
            factor *= 0.30 + 0.70 * (completeness / 100.0)
        elif not has_text:
            factor *= 0.75

        sim_label = (similarity or {}).get("label")
        sim_max = float((similarity or {}).get("max_percent", 0) or 0)
        if sim_label == "Alta" or sim_max >= 40:
            factor *= 0.75
        elif sim_label == "Media" or sim_max >= 20:
            factor *= 0.90

        adjusted = max(1.0, min(99.0, round(base_prob * factor, 2)))
        prediction["probability_approval"] = adjusted
        prediction["prediction"] = "PROBABLE_APROBACION" if adjusted >= 60 else "RIESGO_OBSERVACION"
        prediction["dynamic_adjustment"] = {
            "base_probability": round(base_prob, 2),
            "applied_factor": round(factor, 4),
            "signals": {
                "structure_completeness_pct": (structure or {}).get("completeness_pct") if structure else None,
                "similarity_label": sim_label,
                "similarity_max_percent": sim_max,
                "has_text": has_text,
            },
        }
    except Exception:
        # Si el ajuste falla, se conserva la predicci?n base del modelo.
        pass

    # An?lisis adaptado por etapa
    stage_analysis = None
    if stage == 'PROYECTO':
        stage_analysis = {
            "focus": "Proyecto de Trabajo",
            "criteria": ["Planteamiento del problema", "Objetivos", "Hipótesis",
                         "Justificación", "Marco teórico referencial", "Matriz de consistencia"],
            "tip": "Verifique que el proyecto contenga la matriz de consistencia y la operacionalización de variables."
        }
    elif stage == 'SUSTENTACION':
        stage_analysis = {
            "focus": "Sustentación",
            "suggested_questions": [],
            "tip": "La IA sugiere preguntas basadas en los títulos de secciones y palabras clave del documento."
        }
        if keywords:
            top_words = [k['word'] for k in keywords[:5]]
            stage_analysis["suggested_questions"] = [
                f"¿Cómo define y delimita el concepto de '{top_words[0]}' en su investigación?" if len(top_words) > 0 else "",
                f"¿Qué metodología utilizó para abordar '{top_words[1] if len(top_words) > 1 else top_words[0]}'?",
                f"¿Cuáles son las principales limitaciones de su estudio respecto a '{top_words[2] if len(top_words) > 2 else top_words[0]}'?",
                "¿Cómo contribuye su investigación al campo de estudio y qué recomendaciones plantea?",
                "¿Los resultados obtenidos son consistentes con su hipótesis inicial? Explique.",
            ]
            stage_analysis["suggested_questions"] = [q for q in stage_analysis["suggested_questions"] if q]

    return {
        "document": document_info,
        "text": text,
        "has_text": has_text,
        "extraction": {
            "characters": extraction.get("characters", 0),
            "method": extraction.get("method", "none"),
            "has_text": has_text,
        },
        "structure": structure,
        "keywords": keywords,
        "similarity": similarity,
        "prediction": prediction,
        "stage_analysis": stage_analysis,
        "warnings": warnings,
    }


def _thesis_metadata(thesis) -> str:
    """Línea de contexto del expediente para el prompt del asistente."""
    try:
        author = thesis.author
        author_name = (f"{author.user.first_name} {author.user.last_name}"
                       if author and author.user else "No registrado")
    except Exception:  # noqa: BLE001
        author_name = "No registrado"

    bits = [
        f"Autor: {author_name}",
        f"Estado: {getattr(thesis, 'status', None) or 'N/D'}",
        f"Etapa: {getattr(thesis, 'stage', None) or 'N/D'}",
        f"Línea de investigación: {getattr(thesis, 'research_line', None) or 'N/D'}",
        f"Código de expediente: {getattr(thesis, 'expediente_code', None) or 'N/D'}",
    ]
    if getattr(thesis, 'submission_date', None):
        bits.append(f"Fecha de ingreso: {thesis.submission_date.strftime('%Y-%m-%d')}")
    return "; ".join(bits)


@ai_bp.route('/review/<int:thesis_id>', methods=['POST'])
@token_required
def review_thesis(thesis_id):
    """
    Revisión completa de una tesis: estructura académica, palabras clave,
    similitud con otras tesis y predicción de aprobación.

    Adaptada por etapa (?stage=PROYECTO|BORRADOR|SUSTENTACION):
    - PROYECTO: evalúa estructura del plan y matriz de consistencia.
    - BORRADOR: evalúa tesis completa, resultados y similitud.
    - SUSTENTACION: sugiere preguntas clave de defensa.

    Pensada como sugerencia para el jurado: no bloquea ni registra
    cambios sobre la evaluación.
    """
    user, role = get_request_user(), get_request_role()

    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        body = {}
    stage = request.args.get('stage')
    if not stage:
        stage = body.get('stage', 'BORRADOR')
    if isinstance(stage, str):
        stage = stage.strip().upper()
    if stage not in ('PROYECTO', 'BORRADOR', 'SUSTENTACION'):
        stage = 'BORRADOR'

    thesis = db_get_thesis(thesis_id)
    if not thesis:
        return jsonify({"error": "Tesis no encontrada"}), 404

    if not can_access_thesis_id(user, role, thesis_id):
        return jsonify({"error": "No tiene permiso para revisar esta tesis"}), 403

    local = _local_review(thesis, stage)
    reference_examples, error_response = _selected_reference_examples(
        thesis, body.get('reference_ids'), user, role, local["text"]
    )
    if error_response:
        return error_response

    return jsonify({
        "thesis_id": thesis.id,
        "title": thesis.title,
        "stage": stage,
        "document": local["document"],
        "extraction": local["extraction"],
        "structure": local["structure"],
        "keywords": local["keywords"],
        "similarity": local["similarity"],
        "prediction": local["prediction"],
        "reference_examples": reference_examples,
        "stage_analysis": local.get("stage_analysis"),
        "warnings": local["warnings"],
        "generated_at": datetime.utcnow().isoformat(timespec='seconds'),
    }), 200


# =====================================================================
# Asistente externo (LLM OpenAI-compatible): configuración y revisión
# =====================================================================

@ai_bp.route('/llm/config', methods=['GET'])
@role_required('ADMINISTRADOR')
def get_llm_config():
    """Configuración de conexión del asistente IA (key solo enmascarada)."""
    return jsonify(llm_service.get_public_config()), 200


@ai_bp.route('/llm/config', methods=['PUT'])
@role_required('ADMINISTRADOR')
def update_llm_config():
    """
    Guarda la conexión con el proveedor IA compatible con OpenAI.
    Body: { base_url, model, api_key?, enabled }
    Si api_key viene vacío, se conserva la clave ya guardada.
    """
    data = request.get_json(silent=True) or {}
    base_url = (data.get('base_url') or '').strip()
    model_name = (data.get('model') or '').strip()
    api_key = (data.get('api_key') or '').strip()
    enabled = bool(data.get('enabled', False))

    if not base_url.startswith(('http://', 'https://')):
        return jsonify({"error": "La URL base debe comenzar con http:// o https://"}), 400
    if len(base_url) > 255:
        return jsonify({"error": "La URL base no puede superar 255 caracteres."}), 400
    if not model_name or len(model_name) > 120:
        return jsonify({"error": "Indique un modelo válido (máx. 120 caracteres)."}), 400
    if api_key and not (6 <= len(api_key) <= 500):
        return jsonify({"error": "La API key debe tener entre 6 y 500 caracteres."}), 400

    invalid = llm_service.validate_provider_url(base_url)
    if invalid:
        return jsonify({"error": invalid}), 400

    user = get_request_user()
    try:
        config = llm_service.save_config(
            base_url=base_url,
            model_name=model_name,
            api_key=api_key,
            enabled=enabled,
            updated_by=getattr(user, 'id', None),
        )
    except llm_service.LLMError as exc:
        return jsonify({"error": str(exc)}), 400

    AuditService.log(
        f"Conexión del asistente IA actualizada ({config['model']} @ "
        f"{config['base_url']}, {'activa' if config['enabled'] else 'inactiva'})",
        entity_type="AI_LLM_CONFIG",
        entity_id=1,
    )
    return jsonify({
        "message": "Configuración del asistente IA guardada",
        "config": config,
    }), 200


@ai_bp.route('/llm/test', methods=['POST'])
@role_required('ADMINISTRADOR')
def test_llm_connection():
    """Verifica URL + modelo (y API key si se registró) con una llamada mínima al proveedor."""
    try:
        result = llm_service.test_connection()
    except llm_service.LLMError as exc:
        AuditService.log(f"Prueba de conexión con el proveedor IA fallida: {exc}",
                         entity_type="AI_LLM_CONFIG", entity_id=1)
        return jsonify({"error": str(exc)}), 502

    AuditService.log(
        f"Conexión con el proveedor IA verificada (modelo {result['model']}, "
        f"{result['latency_ms']} ms)",
        entity_type="AI_LLM_CONFIG", entity_id=1,
    )
    return jsonify(result), 200


@ai_bp.route('/llm-review/<int:thesis_id>', methods=['POST'])
@token_required
def llm_review_thesis(thesis_id):
    """
    Revisión asistida por IA externa (LLM) + análisis local del sistema.

    Body opcional: { instructions: "instrucciones extra del evaluador" }
    Devuelve el análisis local completo más el dictamen del asistente.
    """
    user, role = get_request_user(), get_request_role()

    thesis = db_get_thesis(thesis_id)
    if not thesis:
        return jsonify({"error": "Tesis no encontrada"}), 404
    if not can_access_thesis_id(user, role, thesis_id):
        return jsonify({"error": "No tiene permiso para revisar esta tesis"}), 403

    if not llm_service.is_enabled():
        return jsonify({
            "error": ("El asistente IA no está habilitado o no está configurado. "
                      "Un administrador debe habilitarlo en el panel.")
        }), 400

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        data = {}
    instructions = str(data.get('instructions') or '')[:500]

    local = _local_review(thesis)
    local_report = {k: v for k, v in local.items() if k != 'text'}
    reference_examples, error_response = _selected_reference_examples(
        thesis, data.get('reference_ids'), user, role, local["text"]
    )
    if error_response:
        return error_response
    local_report["reference_examples"] = reference_examples

    try:
        llm_result = llm_service.review_with_llm(
            title=thesis.title or '',
            metadata=_thesis_metadata(thesis),
            document_text=local["text"],
            local_report=local_report,
            extra_instructions=instructions,
        )
    except llm_service.LLMError as exc:
        return jsonify({
            "error": str(exc),
            "local": local_report,
        }), 502

    AuditService.log(
        f"Asistente IA revisó la tesis '{(thesis.title or '')[:60]}'",
        entity_type="THESIS", entity_id=thesis.id,
    )

    return jsonify({
        "thesis_id": thesis.id,
        "title": thesis.title,
        "document": local["document"],
        "extraction": local["extraction"],
        "structure": local["structure"],
        "keywords": local["keywords"],
        "similarity": local["similarity"],
        "prediction": local["prediction"],
        "reference_examples": reference_examples,
        "warnings": local["warnings"],
        "assistant": llm_result["review"],
        "model": llm_result.get("model"),
        "usage": llm_result.get("usage", {}),
        "generated_at": datetime.utcnow().isoformat(timespec='seconds'),
    }), 200


# =====================================================================
# Entrenamiento de modelos y corpus (solo ADMINISTRADOR)
# =====================================================================

TRAIN_COLUMNS = ('num_observations', 'days_elapsed', 'area_id', 'approved')
MAX_STRUCTURE_FILES = 20
MAX_STRUCTURE_FILE_MB = 20


def _to_binary(value):
    """Normaliza la etiqueta aprobado a 1/0."""
    if isinstance(value, str):
        v = value.strip().upper()
        if v in ('APROBADO', 'TRUE', '1', 'SI', 'SÍ'):
            return 1
        if v in ('OBSERVADO', 'RECHAZADO', 'FALSE', '0', 'NO'):
            return 0
        raise ValueError(value)
    return 1 if bool(int(value)) else 0


def _rows_from_payload(data):
    """Normaliza {rows:[...]} o {csv:'...'} a filas [obs, días, área, approved]."""
    if isinstance(data.get('rows'), list):
        rows = []
        for i, r in enumerate(data['rows']):
            if not isinstance(r, dict):
                return None, f"Fila {i + 1}: debe ser un objeto con {TRAIN_COLUMNS}."
            try:
                rows.append([
                    int(r['num_observations']),
                    int(r['days_elapsed']),
                    int(r['area_id']),
                    _to_binary(r['approved']),
                ])
            except (KeyError, TypeError, ValueError):
                return None, (f"Fila {i + 1}: columnas requeridas "
                              f"{', '.join(TRAIN_COLUMNS)} con valores numéricos.")
        return rows, None

    if isinstance(data.get('csv'), str) and data['csv'].strip():
        try:
            df = pd.read_csv(io.StringIO(data['csv']))
        except Exception:  # noqa: BLE001
            return None, "El CSV no se pudo interpretar. Verifique el formato."
        missing = [c for c in TRAIN_COLUMNS if c not in df.columns]
        if missing:
            return None, f"El CSV no tiene las columnas: {', '.join(missing)}."
        try:
            rows = [[int(a), int(b), int(c), _to_binary(d)]
                    for a, b, c, d in zip(
                        df['num_observations'], df['days_elapsed'],
                        df['area_id'], df['approved'])]
        except (TypeError, ValueError):
            return None, "El CSV contiene valores no numéricos en las columnas requeridas."
        return rows, None

    return None, "Envíe 'rows' (lista JSON) o 'csv' (texto CSV) con el dataset."


@ai_bp.route('/model/info', methods=['GET'])
@token_required
def ai_model_info():
    """Estado del modelo predictivo y tamaño del corpus NLP."""
    historical_count = 0
    try:
        historical_count = Dictamen.query.count()
    except Exception:
        pass

    structures = list_structure_documents()
    return jsonify({
        "model": get_model_info(),
        "corpus": {"entries": count_corpus()},
        "structures_count": len(structures),
        "historical_samples_available": historical_count,
    }), 200


@ai_bp.route('/train', methods=['POST'])
@role_required('ADMINISTRADOR')
def ai_train():
    """
    Reentrena el modelo predictivo con un dataset subido por el admin.
    Body JSON: { rows: [{num_observations, days_elapsed, area_id, approved}...] }
              o { csv: "num_observations,days_elapsed,area_id,approved\\n..." }
    """
    data = request.get_json(silent=True) or {}
    rows, error = _rows_from_payload(data)
    if error:
        return jsonify({"error": error}), 400

    try:
        meta = train_model(rows, source='dataset_subido')
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    AuditService.log(
        f"Modelo IA reentrenado con dataset subido ({meta['samples']} muestras, "
        f"accuracy {meta['accuracy']})",
        entity_type="AI_MODEL",
    )
    return jsonify({"message": "Modelo entrenado exitosamente", "model": meta}), 200


@ai_bp.route('/train/historical', methods=['POST'])
@role_required('ADMINISTRADOR')
def ai_train_historical():
    """Reentrena el modelo con los datos históricos del sistema (BD)."""
    rows = []
    theses = Thesis.query.all()
    for thesis in theses:
        dictamen = Dictamen.query.filter_by(thesis_id=thesis.id).first()
        if not dictamen:
            continue
        label = 1 if dictamen.result == 'APROBADO' else 0
        for jury in thesis.juries:
            for ev in jury.evaluations:
                num_obs = len(ev.observations)
                start = ev.start_date or thesis.submission_date
                end = ev.completed_date or ev.due_date
                days = max(0, (end - start).days) if (start and end) else 15
                rows.append([num_obs, days, 1, label])

    if len(rows) < 4:
        return jsonify({
            "error": (f"Datos históricos insuficientes: {len(rows)} registros. "
                      "Se requieren al menos 4 tesis con dictamen.")
        }), 400

    try:
        meta = train_model(rows, source='historico_sistema')
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    AuditService.log(
        f"Modelo IA reentrenado con datos históricos ({meta['samples']} muestras, "
        f"accuracy {meta['accuracy']})",
        entity_type="AI_MODEL",
    )
    return jsonify({"message": "Modelo entrenado con el histórico", "model": meta}), 200


@ai_bp.route('/train/structures', methods=['POST'])
@role_required('ADMINISTRADOR')
def ai_train_structures():
    """
    Sube documentos de estructura/plantilla de tesis (PDF/DOCX) y los añade
    al corpus NLP que alimenta la similitud de la revisión con IA.
    Multipart form-data, campo 'files' (1..MAX_STRUCTURE_FILES archivos).
    """
    files = request.files.getlist('files')
    files = [f for f in files if f and f.filename]
    if not files:
        return jsonify({"error": "No se envió ningún archivo."}), 400
    if len(files) > MAX_STRUCTURE_FILES:
        return jsonify({"error": f"Máximo {MAX_STRUCTURE_FILES} archivos por carga."}), 400

    added, skipped = [], []
    for file in files:
        ext = (file.filename.rsplit('.', 1)[-1].lower()
               if '.' in file.filename else '')
        if ext not in ANALYZABLE_EXTS:
            skipped.append({"name": file.filename, "reason": "Formato no analizable (PDF/DOCX)."})
            continue

        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=f'.{ext}') as tmp:
                file.save(tmp)
                tmp_path = tmp.name
            if os.path.getsize(tmp_path) > MAX_STRUCTURE_FILE_MB * 1024 * 1024:
                skipped.append({"name": file.filename,
                                "reason": f"Supera {MAX_STRUCTURE_FILE_MB} MB."})
                continue

            extraction = extract_text(tmp_path)
            if extraction.get('characters', 0) < MIN_USEFUL_CHARS:
                skipped.append({"name": file.filename,
                                "reason": "Sin texto extraíble (¿documento escaneado?)."})
                continue

            if save_structure_document(file.filename, extraction['text']):
                added.append({"name": file.filename,
                              "characters": extraction['characters']})
            else:
                skipped.append({"name": file.filename, "reason": "No se pudo guardar en el corpus."})
        except Exception as exc:  # noqa: BLE001 — un archivo malo no aborta la carga
            skipped.append({"name": file.filename, "reason": f"Error de lectura: {exc}"})
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

    if added:
        AuditService.log(
            f"{len(added)} documento(s) de estructura añadidos al corpus IA",
            entity_type="AI_CORPUS",
        )

    return jsonify({
        "message": f"{len(added)} documento(s) añadidos al corpus.",
        "added": added,
        "skipped": skipped,
        "corpus": {"entries": count_corpus()},
    }), 201 if added else 400


@ai_bp.route('/structures', methods=['GET'])
@token_required
def get_structures():
    """Lista de documentos de estructura en el corpus NLP."""
    docs = list_structure_documents()
    return jsonify({
        "total": len(docs),
        "structures": docs,
    }), 200


@ai_bp.route('/structures/<path:doc_id>', methods=['DELETE'])
@role_required('ADMINISTRADOR')
def delete_structure(doc_id):
    """Elimina un documento de estructura del corpus NLP."""
    if not doc_id:
        return jsonify({"error": "ID de documento requerido"}), 400
    ok = delete_structure_document(doc_id)
    if not ok:
        return jsonify({"error": "No se encontró el documento de estructura"}), 404
    AuditService.log(
        f"Documento de estructura eliminado del corpus IA: {doc_id}",
        entity_type="AI_CORPUS",
    )
    return jsonify({
        "message": "Documento de estructura eliminado exitosamente",
        "corpus": {"entries": count_corpus()},
    }), 200


@ai_bp.route('/model/reset', methods=['POST'])
@role_required('ADMINISTRADOR')
def reset_ai_model():
    """Restablece el modelo a su estado sintético por defecto."""
    reset_model()
    meta = get_model_info()
    AuditService.log(
        "Modelo predictivo de IA restablecido a estado inicial (sintético)",
        entity_type="AI_MODEL",
    )
    return jsonify({
        "message": "Modelo restablecido al estado sintético de demostración",
        "model": meta,
    }), 200

