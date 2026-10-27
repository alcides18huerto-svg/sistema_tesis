"""
Aprendizaje profundo con PyTorch.
Proporciona entrenamiento y predicción de modelos profundos con tolerancia a entornos sin la librería.
"""

from backend.ai.pytorch.deep_learning import train_deep_model, predict_deep  # noqa: F401

__all__ = ["train_deep_model", "predict_deep"]
