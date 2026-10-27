"""Modelo supervisado de aprobación de tesis (Random Forest).

Estados posibles del modelo:
- `entrenado`: entrenado por el administrador con datos reales (persistido
  en MODEL_PATH con metadata en META_PATH).
- `sintetico`: datos de demostración, usado como respaldo inicial.

El resto del sistema solo debe usar `predict_approval_probability()`,
`get_model_info()` y `train_model()`.
"""
import os
import json
from datetime import datetime

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split

MODEL_DIR = os.environ.get(
    'AI_MODEL_DIR',
    os.path.join(os.path.dirname(__file__), 'artifacts')
)
MODEL_PATH = os.path.join(MODEL_DIR, 'model.joblib')
META_PATH = os.path.join(MODEL_DIR, 'model_meta.json')

FEATURE_NAMES = ['num_observations', 'days_elapsed', 'area_id']
N_ESTIMATORS = 20

# Datos sintéticos de demostración (PEA) — respaldo si no hay modelo entrenado.
_SYNTHETIC_X = np.array([
    [0, 5, 1], [1, 7, 1], [0, 6, 2], [2, 10, 2], [4, 14, 1],
    [5, 15, 3], [1, 8, 3], [0, 4, 4], [3, 12, 4], [6, 15, 2]
])
_SYNTHETIC_Y = np.array([1, 1, 1, 1, 0, 0, 1, 1, 0, 0])

_cache = {"model": None, "meta": None}


def _synthetic_meta():
    return {
        "source": "sintetico",
        "trained_at": None,
        "samples": len(_SYNTHETIC_Y),
        "accuracy": None,
        "model": "RandomForestClassifier",
        "n_estimators": N_ESTIMATORS,
        "features": FEATURE_NAMES,
    }


def _load_persisted():
    """Carga model.joblib + metadata si existen; None en caso contrario."""
    if not (os.path.exists(MODEL_PATH) and os.path.exists(META_PATH)):
        return None, None
    try:
        with open(META_PATH, encoding='utf-8') as f:
            meta = json.load(f)
        return joblib.load(MODEL_PATH), meta
    except Exception:  # noqa: BLE001 — artefacto corrupto: volver al sintético
        return None, None


def get_model():
    """Modelo activo (entrenado por admin si existe, si no sintético)."""
    if _cache["model"] is not None:
        return _cache["model"], _cache["meta"]

    model, meta = _load_persisted()
    if model is None:
        model = RandomForestClassifier(n_estimators=N_ESTIMATORS, random_state=42)
        model.fit(_SYNTHETIC_X, _SYNTHETIC_Y)
        meta = _synthetic_meta()

    _cache["model"] = model
    _cache["meta"] = meta
    return model, meta


def get_model_info() -> dict:
    """Estado del modelo activo para el panel de administración."""
    _, meta = get_model()
    info = dict(meta)
    info["persisted"] = os.path.exists(MODEL_PATH)
    return info


def train_model(rows, source: str = 'dataset_subido') -> dict:
    """
    Entrena el RandomForest con los datos proporcionados y lo persiste.

    rows: lista de tuplas/listas [num_observations, days_elapsed, area_id, approved]
    Retorna la metadata del entrenamiento; lanza ValueError si los datos no
    son válidos (muy pocos, columnas no numéricas o sin ambas clases).
    """
    X = np.array([[float(r[0]), float(r[1]), float(r[2])] for r in rows])
    y = np.array([int(r[3]) for r in rows])

    if len(X) < 4:
        raise ValueError("Se requieren al menos 4 registros para entrenar.")
    if len(np.unique(y)) < 2:
        raise ValueError("El dataset debe contener ejemplos aprobados (1) "
                         "y no aprobados (0).")

    # Con pocos datos no se puede dividir: entrenar y evaluar sobre el mismo set.
    if len(X) >= 10:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.25, random_state=42)
    else:
        X_train, y_train, X_test, y_test = X, y, X, y

    model = RandomForestClassifier(n_estimators=N_ESTIMATORS, random_state=42)
    model.fit(X_train, y_train)
    accuracy = float(accuracy_score(y_test, model.predict(X_test)))

    meta = {
        "source": source,
        "trained_at": datetime.utcnow().isoformat(timespec='seconds'),
        "samples": int(len(X)),
        "accuracy": round(accuracy, 4),
        "model": "RandomForestClassifier",
        "n_estimators": N_ESTIMATORS,
        "features": FEATURE_NAMES,
    }

    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    with open(META_PATH, 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    _cache["model"] = model
    _cache["meta"] = meta
    return meta


def reset_model():
    """Descarta el modelo entrenado y vuelve al sintético (pruebas/admin)."""
    _cache["model"] = None
    _cache["meta"] = None
    for path in (MODEL_PATH, META_PATH):
        try:
            if os.path.exists(path):
                os.remove(path)
        except OSError:
            pass


def predict_approval_probability(num_observations: int, days_elapsed: int, area_id: int):
    """
    Predice la probabilidad de aprobación de una tesis utilizando Scikit-learn
    """
    model, _meta = get_model()
    features = np.array([[num_observations, days_elapsed, area_id]])
    proba = model.predict_proba(features)[0]
    prob_aprobado = float(proba[1]) if len(proba) > 1 else float(proba[0])

    prediction_label = "PROBABLE_APROBACION" if prob_aprobado >= 0.60 else "RIESGO_OBSERVACION"

    return {
        "probability_approval": round(prob_aprobado * 100, 2),
        "prediction": prediction_label,
        "model": "RandomForestClassifier (Scikit-learn)",
        "features": {
            "num_observations": num_observations,
            "days_elapsed": days_elapsed,
            "area_id": area_id
        }
    }
