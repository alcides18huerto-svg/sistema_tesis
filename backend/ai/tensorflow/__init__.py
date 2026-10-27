"""
Redes neuronales con TensorFlow/Keras.
Proporciona carga segura de modelos y predicción con tolerancia a entornos sin la librería.
"""

from backend.ai.tensorflow.neural_network import train_neural_network, predict_with_nn  # noqa: F401

__all__ = ["train_neural_network", "predict_with_nn"]
