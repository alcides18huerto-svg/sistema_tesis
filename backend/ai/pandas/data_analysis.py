import pandas as pd
import numpy as np

def _empty_stats():
    # Estadísticas en cero cuando aún no hay datos reales en la base de datos.
    return {
        "media_dias": 0.0,
        "mediana_dias": 0.0,
        "desviacion_dias": 0.0,
        "total_tesis": 0,
        "distribucion_resultados": {},
        "correlacion_obs_dias": 0.0
    }


def _thesis_evaluations(thesis):
    # Devuelve todas las evaluaciones asociadas a los jurados de una tesis.
    evaluations = []
    for jury in thesis.juries:
        evaluations.extend(jury.evaluations)
    return evaluations

def analyze_thesis_dataset():
    """
    Analiza estadísticas descriptivas de los expedientes usando Pandas y NumPy
    """
    # Estadísticas calculadas a partir de los datos REALES de la base de datos.
    from backend.models.thesis import Thesis
    theses = Thesis.query.all()

    rows = []
    for t in theses:
        evaluations = _thesis_evaluations(t)
        completed = [e for e in evaluations if e.completed_date or e.status in ('APROBADO', 'OBSERVADO', 'RECHAZADO')]
        num_obs = sum(len(e.observations) for e in evaluations)
        dias = 0
        for e in completed:
            if e.start_date and e.completed_date:
                dias = max(dias, (e.completed_date - e.start_date).days)
        rows.append({
            'resultado': t.status or 'REGISTRADO',
            'dias_evaluacion': dias,
            'num_observaciones': num_obs
        })

    if not rows:
        return _empty_stats()

    df = pd.DataFrame(rows)
    dias = df['dias_evaluacion']
    obs = df['num_observaciones']

    correlacion = obs.corr(dias)
    stats = {
        "media_dias": float(dias.mean()),
        "mediana_dias": float(dias.median()),
        "desviacion_dias": float(dias.std()) if len(dias) > 1 else 0.0,
        "total_tesis": int(len(df)),
        "distribucion_resultados": {str(k): int(v) for k, v in df['resultado'].value_counts().to_dict().items()},
        "correlacion_obs_dias": float(correlacion) if (len(dias) > 1 and not np.isnan(correlacion)) else 0.0
    }
    return stats
