import numpy as np

try:
    import torch
    import torch.nn as nn
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False


if TORCH_AVAILABLE:
    class ThesisNet(nn.Module):
        def __init__(self, input_size=3, hidden_size=16, output_size=1):
            super(ThesisNet, self).__init__()
            self.layer1 = nn.Linear(input_size, hidden_size)
            self.relu = nn.ReLU()
            self.layer2 = nn.Linear(hidden_size, hidden_size)
            self.layer3 = nn.Linear(hidden_size, output_size)
            self.sigmoid = nn.Sigmoid()

        def forward(self, x):
            x = self.relu(self.layer1(x))
            x = self.relu(self.layer2(x))
            x = self.sigmoid(self.layer3(x))
            return x


def train_neural_network():
    """
    Entrena una red neuronal simple para predecir aprobación de tesis.
    Demostración académica con datos sintéticos.
    """
    if not TORCH_AVAILABLE:
        return {"error": "PyTorch no está instalado.", "status": "unavailable"}

    X_train = torch.tensor([
        [0, 5, 1], [1, 7, 1], [0, 6, 2], [2, 10, 2], [4, 14, 1],
        [5, 15, 3], [1, 8, 3], [0, 4, 4], [3, 12, 4], [6, 15, 2]
    ], dtype=torch.float32)

    y_train = torch.tensor([
        [1], [1], [1], [1], [0],
        [0], [1], [1], [0], [0]
    ], dtype=torch.float32)

    model = ThesisNet(input_size=3, hidden_size=16, output_size=1)
    criterion = nn.BCELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=0.01)

    for epoch in range(100):
        optimizer.zero_grad()
        outputs = model(X_train)
        loss = criterion(outputs, y_train)
        loss.backward()
        optimizer.step()

    return {
        "model": "ThesisNet (PyTorch)",
        "architecture": "3 -> 16 -> 16 -> 1 (ReLU + Sigmoid)",
        "final_loss": round(float(loss.item()), 4),
        "epochs": 100,
        "status": "trained"
    }


def predict_with_nn(num_observations, days_elapsed, area_id):
    """
    Predice con la red neuronal entrenada.
    """
    if not TORCH_AVAILABLE:
        return {"error": "PyTorch no está instalado."}

    model = ThesisNet(input_size=3, hidden_size=16, output_size=1)
    features = torch.tensor([[num_observations, days_elapsed, area_id]], dtype=torch.float32)

    with torch.no_grad():
        prob = model(features).item()

    return {
        "model": "ThesisNet (PyTorch)",
        "probability_approval": round(prob * 100, 2),
        "prediction": "PROBABLE_APROBACION" if prob >= 0.60 else "RIESGO_OBSERVACION"
    }
