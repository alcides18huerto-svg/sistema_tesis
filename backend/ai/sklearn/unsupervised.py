import numpy as np
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler


def cluster_theses(features_list):
    """
    Clustering de tesis usando K-Means para identificar patrones similares.
    features_list: lista de diccionarios con num_observaciones, dias_evaluacion, area_id
    """
    if not features_list or len(features_list) < 3:
        return {"error": "Se necesitan al menos 3 registros para clustering."}

    X = np.array([[f['num_observaciones'], f['dias_evaluacion'], f['area_id']] for f in features_list])
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    n_clusters = min(3, len(X_scaled))
    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    labels = kmeans.fit_predict(X_scaled)

    clusters = {}
    for i, label in enumerate(labels):
        label_str = str(label)
        if label_str not in clusters:
            clusters[label_str] = []
        clusters[label_str].append(i)

    return {
        "model": "KMeans (Scikit-learn)",
        "n_clusters": n_clusters,
        "clusters": {k: len(v) for k, v in clusters.items()},
        "labels": labels.tolist(),
        "centers": kmeans.cluster_centers_.tolist()
    }


def detect_anomalies(features_list):
    """
    Detección de anomalías usando desviación estándar en días de evaluación.
    """
    if not features_list:
        return {"error": "Sin datos para analizar."}

    days = [f['dias_evaluacion'] for f in features_list]
    mean = np.mean(days)
    std = np.std(days)
    threshold = 2.0

    anomalies = []
    for i, f in enumerate(features_list):
        z_score = (f['dias_evaluacion'] - mean) / std if std > 0 else 0
        if abs(z_score) > threshold:
            anomalies.append({
                "index": i,
                "dias_evaluacion": f['dias_evaluacion'],
                "z_score": round(float(z_score), 2)
            })

    return {
        "total_records": len(features_list),
        "anomalies_found": len(anomalies),
        "mean_days": round(float(mean), 2),
        "std_days": round(float(std), 2),
        "anomalies": anomalies
    }
