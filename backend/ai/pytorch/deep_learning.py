import numpy as np

try:
    import torch
    import torch.nn as nn
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False


if TORCH_AVAILABLE:
    class DeepThesisNet(nn.Module):
        def __init__(self, input_size=4, hidden1=32, hidden2=16, output_size=1):
            super(DeepThesisNet, self).__init__()
            self.network = nn.Sequential(
                nn.Linear(input_size, hidden1),
                nn.ReLU(),
                nn.Dropout(0.2),
                nn.Linear(hidden1, hidden2),
                nn.ReLU(),
                nn.Dropout(0.2),
                nn.Linear(hidden2, 8),
                nn.ReLU(),
                nn.Linear(8, output_size),
                nn.Sigmoid()
            )

        def forward(self, x):
            return self.network(x)


def train_deep_model():
    """
    Modelo profundo de aprendizaje para predicción de tesis.
    Incluye Dropout para regularización.
    """
    if not TORCH_AVAILABLE:
        return {"error": "PyTorch no está instalado.", "status": "unavailable"}

    X_train = torch.tensor([
        [0, 5, 1, 2020], [1, 7, 1, 2021], [0, 6, 2, 2020], [2, 10, 2, 2022],
        [4, 14, 1, 2021], [5, 15, 3, 2023], [1, 8, 3, 2022], [0, 4, 4, 2020],
        [3, 12, 4, 2023], [6, 15, 2, 2021], [2, 9, 1, 2022], [0, 3, 3, 2023]
    ], dtype=torch.float32)

    y_train = torch.tensor([
        [1], [1], [1], [1], [0], [0], [1], [1], [0], [0], [1], [1]
    ], dtype=torch.float32)

    model = DeepThesisNet(input_size=4, hidden1=32, hidden2=16, output_size=1)
    criterion = nn.BCELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=0.005)

    for epoch in range(150):
        optimizer.zero_grad()
        outputs = model(X_train)
        loss = criterion(outputs, y_train)
        loss.backward()
        optimizer.step()

    return {
        "model": "DeepThesisNet (PyTorch)",
        "architecture": "4 -> 32 -> 16 -> 8 -> 1 (ReLU + Dropout)",
        "final_loss": round(float(loss.item()), 4),
        "epochs": 150,
        "status": "trained"
    }


def predict_deep(num_observations, days_elapsed, area_id, year=2024):
    """
    Predicción con modelo profundo incluyendo año de ingreso.
    """
    if not TORCH_AVAILABLE:
        return {"error": "PyTorch no está instalado."}

    model = DeepThesisNet(input_size=4, hidden1=32, hidden2=16, output_size=1)
    features = torch.tensor([[num_observations, days_elapsed, area_id, year]], dtype=torch.float32)

    with torch.no_grad():
        prob = model(features).item()

    return {
        "model": "DeepThesisNet (PyTorch)",
        "probability_approval": round(prob * 100, 2),
        "prediction": "PROBABLE_APROBACION" if prob >= 0.60 else "RIESGO_OBSERVACION",
        "features_used": {
            "num_observations": num_observations,
            "days_elapsed": days_elapsed,
            "area_id": area_id,
            "year": year
        }
    }
