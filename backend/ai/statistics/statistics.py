import numpy as np
from collections import Counter


def descriptive_stats(data_list):
    """
    Estadísticas descriptivas completas para análisis académico.
    """
    if not data_list:
        return {"error": "Sin datos."}

    arr = np.array(data_list, dtype=float)
    return {
        "n": len(arr),
        "mean": round(float(np.mean(arr)), 2),
        "median": round(float(np.median(arr)), 2),
        "mode": int(Counter(data_list).most_common(1)[0][0]) if data_list else None,
        "std_population": round(float(np.std(arr)), 2),
        "std_sample": round(float(np.std(arr, ddof=1)), 2) if len(arr) > 1 else 0,
        "variance": round(float(np.var(arr)), 2),
        "cv": round(float(np.std(arr) / np.mean(arr) * 100), 2) if np.mean(arr) != 0 else 0,
        "iqr": round(float(np.percentile(arr, 75) - np.percentile(arr, 25)), 2),
        "range": round(float(np.max(arr) - np.min(arr)), 2)
    }


def hypothesis_test(group1, group2, alpha=0.05):
    """
    Prueba t de Student para comparar dos grupos.
    H0: No hay diferencia significativa entre las medias.
    """
    if len(group1) < 2 or len(group2) < 2:
        return {"error": "Se necesitan al menos 2 elementos por grupo."}

    a = np.array(group1, dtype=float)
    b = np.array(group2, dtype=float)

    mean_a, mean_b = np.mean(a), np.mean(b)
    std_a = np.std(a, ddof=1)
    std_b = np.std(b, ddof=1)
    n_a, n_b = len(a), len(b)

    pooled_std = np.sqrt(((n_a - 1) * std_a**2 + (n_b - 1) * std_b**2) / (n_a + n_b - 2))
    if pooled_std == 0:
        return {"error": "Desviación estándar combinada es cero."}

    t_stat = (mean_a - mean_b) / (pooled_std * np.sqrt(1/n_a + 1/n_b))
    df = n_a + n_b - 2

    significant = abs(t_stat) > 2.0  # Aproximación para df > 30

    return {
        "test": "t-test (Student)",
        "group1_mean": round(float(mean_a), 2),
        "group2_mean": round(float(mean_b), 2),
        "t_statistic": round(float(t_stat), 4),
        "degrees_of_freedom": int(df),
        "alpha": alpha,
        "significant_difference": significant,
        "conclusion": "Se rechaza H0: hay diferencia significativa" if significant else "No se rechaza H0: no hay diferencia significativa"
    }


def confidence_interval(data_list, confidence=0.95):
    """
    Intervalo de confianza para la media.
    """
    if not data_list:
        return {"error": "Sin datos."}

    arr = np.array(data_list, dtype=float)
    n = len(arr)
    mean = np.mean(arr)
    std = np.std(arr, ddof=1) if n > 1 else 0

    z_value = 1.96 if confidence == 0.95 else 1.645 if confidence == 0.90 else 2.576
    margin = z_value * (std / np.sqrt(n))

    return {
        "mean": round(float(mean), 2),
        "confidence_level": confidence,
        "lower_bound": round(float(mean - margin), 2),
        "upper_bound": round(float(mean + margin), 2),
        "margin_of_error": round(float(margin), 2),
        "sample_size": n
    }
