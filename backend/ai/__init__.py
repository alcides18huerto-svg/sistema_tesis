"""
Paquete de Inteligencia Artificial y Machine Learning del sistema de tesis UNHEVAL.

Submódulos disponibles:
- pandas/       : Analítica descriptiva y estadística (Pandas, NumPy)
- nlp/          : Procesamiento de lenguaje natural (keywords, similitud)
- sklearn/      : Aprendizaje supervisado (RandomForest) y no supervisado (KMeans)
- tensorflow/   : Redes neuronales (Keras/TensorFlow)
- pytorch/      : Aprendizaje profundo (PyTorch)
- numpy/        : Análisis numérico y regresión lineal
- statistics/   : Estadística descriptiva, pruebas de hipótesis
- computer_vision/ : Análisis de documentos e integridad
- visualization/: Generación de gráficos y reportes visuales
"""

from backend.ai.pandas.data_analysis import analyze_thesis_dataset  # noqa: F401
from backend.ai.nlp.text_analysis import extract_keywords, compute_similarity  # noqa: F401
from backend.ai.sklearn.supervised import predict_approval_probability  # noqa: F401

__version__ = "1.0.0"

__all__ = [
    "analyze_thesis_dataset",
    "extract_keywords",
    "compute_similarity",
    "predict_approval_probability",
]
