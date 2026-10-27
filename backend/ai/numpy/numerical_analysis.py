import numpy as np


def statistical_analysis(data_list):
    """
    Análisis numérico completo usando NumPy.
    data_list: lista de valores numéricos (días de evaluación, observaciones, etc.)
    """
    if not data_list:
        return {"error": "Sin datos para analizar."}

    arr = np.array(data_list, dtype=float)

    stats = {
        "count": int(len(arr)),
        "mean": round(float(np.mean(arr)), 2),
        "median": round(float(np.median(arr)), 2),
        "std": round(float(np.std(arr)), 2),
        "var": round(float(np.var(arr)), 2),
        "min": round(float(np.min(arr)), 2),
        "max": round(float(np.max(arr)), 2),
        "range": round(float(np.max(arr) - np.min(arr)), 2),
        "percentile_25": round(float(np.percentile(arr, 25)), 2),
        "percentile_75": round(float(np.percentile(arr, 75)), 2),
        "skewness": round(float(_skewness(arr)), 4),
        "kurtosis": round(float(_kurtosis(arr)), 4)
    }
    return stats


def _skewness(arr):
    n = len(arr)
    mean = np.mean(arr)
    std = np.std(arr)
    if std == 0 or n < 3:
        return 0.0
    return (n / ((n - 1) * (n - 2))) * np.sum(((arr - mean) / std) ** 3)


def _kurtosis(arr):
    n = len(arr)
    mean = np.mean(arr)
    std = np.std(arr)
    if std == 0 or n < 4:
        return 0.0
    k = (n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3)) * np.sum(((arr - mean) / std) ** 4)
    return k - (3 * (n - 1) ** 2) / ((n - 2) * (n - 3))


def compute_correlation(x_list, y_list):
    """
    Calcula correlación de Pearson entre dos vectores.
    """
    if len(x_list) != len(y_list) or len(x_list) < 2:
        return {"error": "Los vectores deben tener la misma longitud (min 2)."}

    x = np.array(x_list, dtype=float)
    y = np.array(y_list, dtype=float)

    correlation = np.corrcoef(x, y)[0, 1]
    return {
        "pearson_correlation": round(float(correlation), 4),
        "interpretation": _interpret_correlation(correlation)
    }


def _interpret_correlation(r):
    abs_r = abs(r)
    if abs_r >= 0.8:
        return "Correlación muy fuerte"
    elif abs_r >= 0.6:
        return "Correlación fuerte"
    elif abs_r >= 0.4:
        return "Correlación moderada"
    elif abs_r >= 0.2:
        return "Correlación débil"
    return "Sin correlación"


def linear_regression(x_list, y_list):
    """
    Regresión lineal simple con NumPy.
    """
    if len(x_list) != len(y_list) or len(x_list) < 2:
        return {"error": "Se necesitan al menos 2 puntos."}

    x = np.array(x_list, dtype=float)
    y = np.array(y_list, dtype=float)

    A = np.vstack([x, np.ones(len(x))]).T
    slope, intercept = np.linalg.lstsq(A, y, rcond=None)[0]

    y_pred = slope * x + intercept
    ss_res = np.sum((y - y_pred) ** 2)
    ss_tot = np.sum((y - np.mean(y)) ** 2)
    r_squared = 1 - (ss_res / ss_tot) if ss_tot != 0 else 0

    return {
        "slope": round(float(slope), 4),
        "intercept": round(float(intercept), 4),
        "r_squared": round(float(r_squared), 4),
        "equation": f"y = {round(float(slope), 4)}x + {round(float(intercept), 4)}"
    }
