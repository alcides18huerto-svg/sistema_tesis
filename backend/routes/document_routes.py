import os

from flask import Blueprint, request, jsonify, send_from_directory
from backend.services.document_service import DocumentService
from backend.services.audit_service import AuditService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.validators import sanitize_string, get_extension
from backend.utils.access_control import can_access_document, can_access_thesis_id, user_is_staff
from backend.services.document_service import (
    UPLOAD_FOLDER,
    TEMPLATE_FOLDER,
    JURY_REPORT_TEMPLATE,
    ALLOWED_TYPES,
    JURY_ONLY_TYPES,
)

document_bp = Blueprint('document_bp', __name__)


def _doc_forbidden():
    return jsonify({"error": "No tiene permiso para acceder a este documento"}), 403


@document_bp.route('/file/<int:document_id>', methods=['GET'])
@token_required
def download_document(document_id):
    doc = DocumentService.get_by_id(document_id)
    if not doc:
        return jsonify({"error": "Documento no encontrado"}), 404
    if not can_access_document(get_request_user(), get_request_role(), doc):
        return _doc_forbidden()
    # 'download=1' fuerza la descarga; por defecto se sirve inline para previsualizar (PDF).
    is_download = request.args.get('download', '0').lower() in ('1', 'true', 'yes')
    # file_path debe ser solo el nombre del archivo (sin directorios)
    safe_name = os_basename(doc.file_path)
    return send_from_directory(
        UPLOAD_FOLDER,
        safe_name,
        as_attachment=is_download,
        download_name=doc.name,
        mimetype=DocumentService.get_mimetype(safe_name)
    )


def os_basename(path: str) -> str:
    return (path or '').replace('\\', '/').split('/')[-1]


@document_bp.route('/jury-report-template', methods=['GET'])
@role_required('JURADO', 'SECRETARIA', 'ADMINISTRADOR')
def download_jury_report_template():
    """Word del informe de etapa que el jurado descarga, revisa y devuelve en PDF."""
    if not os.path.isfile(os.path.join(TEMPLATE_FOLDER, JURY_REPORT_TEMPLATE)):
        return jsonify({"error": "La plantilla Word del informe del jurado no está disponible."}), 404
    return send_from_directory(
        TEMPLATE_FOLDER,
        JURY_REPORT_TEMPLATE,
        as_attachment=True,
        download_name='Informe_de_etapa_Jurado.docx',
        mimetype=DocumentService.get_mimetype(JURY_REPORT_TEMPLATE)
    )


@document_bp.route('/contents/<int:document_id>', methods=['GET'])
@token_required
def document_contents(document_id):
    # Devuelve el contenido (lista de archivos) de un documento tipo carpeta .zip.
    doc = DocumentService.get_by_id(document_id)
    if not doc:
        return jsonify({"error": "Documento no encontrado"}), 404
    if not can_access_document(get_request_user(), get_request_role(), doc):
        return _doc_forbidden()
    if not DocumentService.is_zip_file(doc.file_path):
        return jsonify({"error": "El documento no es una carpeta comprimida (.zip)"}), 400
    entries, error = DocumentService.list_zip_contents(document_id)
    if error:
        return jsonify({"error": error}), 400
    return jsonify({
        "id": doc.id,
        "name": doc.name,
        "is_folder": True,
        "total": len(entries),
        "files": entries
    }), 200


@document_bp.route('/thesis/<int:thesis_id>', methods=['GET'])
@token_required
def list_documents(thesis_id):
    if not can_access_thesis_id(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver los documentos de esta tesis"}), 403
    docs = DocumentService.get_by_thesis(thesis_id)
    result = []
    for d in docs:
        result.append({
            "id": d.id,
            "name": d.name,
            "type": d.type,
            "file_path": os_basename(d.file_path),
            "extension": get_extension(d.file_path),
            "mime_type": DocumentService.get_mimetype(d.file_path),
            "is_office": DocumentService.is_office_file(d.file_path),
            "is_folder": DocumentService.is_zip_file(d.file_path),
            "uploaded_at": d.uploaded_at.strftime("%Y-%m-%d %H:%M") if d.uploaded_at else None
        })
    return jsonify(result), 200


@document_bp.route('/upload', methods=['POST'])
@role_required('TESISTA', 'SECRETARIA', 'ADMINISTRADOR', 'JURADO')
def upload_document():
    # El personal (Secretaría/Admin) puede subir documentos a cualquier expediente.
    # El estudiante puede subir documentos a su propia tesis con los tipos
    # permitidos en ALLOWED_TYPES del DocumentService.
    if 'file' not in request.files:
        return jsonify({"error": "No se envió ningún archivo"}), 400

    file = request.files['file']
    thesis_id = request.form.get('thesis_id', type=int)
    name = sanitize_string(request.form.get('name', ''))
    doc_type = request.form.get('type') or None
    if not thesis_id:
        return jsonify({"error": "thesis_id es requerido"}), 400

    user = get_request_user()
    role = get_request_role()
    if not can_access_thesis_id(user, role, thesis_id):
        return jsonify({"error": "No tiene permiso para subir documentos a esta tesis"}), 403
    if role == 'JURADO':
        if (doc_type or '') != 'INFORME_JURADO':
            return jsonify({"error": "El jurado solo puede subir el informe firmado de la etapa."}), 403
    elif not user_is_staff(role) and (
        (doc_type or '') not in ALLOWED_TYPES or (doc_type or '') in JURY_ONLY_TYPES
    ):
        return jsonify({"error": "Tipo de documento no permitido para el estudiante"}), 403

    doc, error = DocumentService.upload(thesis_id, file, name, doc_type)
    if error:
        return jsonify({"error": error}), 400
    AuditService.log(
        f"Documento '{doc.name}' subido a tesis ID {thesis_id}",
        entity_type="DOCUMENT",
        entity_id=doc.id
    )

    return jsonify({
        "message": "Documento subido exitosamente",
        "document": {
            "id": doc.id,
            "name": doc.name,
            "type": doc.type,
            "file_path": os_basename(doc.file_path),
            "extension": get_extension(doc.file_path),
            "mime_type": DocumentService.get_mimetype(doc.file_path),
            "is_office": DocumentService.is_office_file(doc.file_path),
            "is_folder": DocumentService.is_zip_file(doc.file_path)
        }
    }), 201


@document_bp.route('/<int:document_id>', methods=['DELETE'])
@role_required('SECRETARIA', 'ADMINISTRADOR')
def delete_document(document_id):
    success, error = DocumentService.delete(document_id)
    if not success:
        return jsonify({"error": error}), 404

    AuditService.log(f"Documento ID {document_id} eliminado", entity_type="DOCUMENT", entity_id=document_id)
    return jsonify({"message": "Documento eliminado exitosamente"}), 200


@document_bp.route('/types', methods=['GET'])
@token_required
def get_document_types():
    return jsonify(DocumentService.get_allowed_types()), 200
