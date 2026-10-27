import os

try:
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    MATPLOTLIB_AVAILABLE = True
except ImportError:
    MATPLOTLIB_AVAILABLE = False

import json


def generate_status_chart(status_dict):
    """
    Genera gráfico de barras de distribución de estados de tesis.
    status_dict: {"REGISTRADO": 5, "EN_REVISION": 3, "APROBADO": 10, ...}
    Retorna los datos en formato JSON para el frontend.
    """
    labels = list(status_dict.keys())
    values = list(status_dict.values())
    colors = ['#3b82f6', '#f59e0b', '#22c55e', '#ef4444', '#8b5cf6', '#06b6d4']

    chart_data = {
        "type": "bar",
        "title": "Distribución de Estados de Tesis",
        "labels": labels,
        "values": values,
        "colors": colors[:len(labels)]
    }

    if MATPLOTLIB_AVAILABLE:
        fig, ax = plt.subplots(figsize=(8, 5))
        bars = ax.bar(labels, values, color=colors[:len(labels)])
        ax.set_title("Distribución de Estados de Tesis - UNHEVAL")
        ax.set_ylabel("Cantidad")
        ax.set_xlabel("Estado")
        plt.xticks(rotation=45, ha='right')
        plt.tight_layout()

        output_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'uploads')
        os.makedirs(output_dir, exist_ok=True)
        output_path = os.path.join(output_dir, 'status_chart.png')
        fig.savefig(output_path, dpi=100)
        plt.close(fig)
        chart_data["image_path"] = output_path

    return chart_data


def generate_traffic_light_pie(traffic_data):
    """
    Genera gráfico de pie del semáforo normativo.
    traffic_data: {"VERDE": 8, "AMARILLO": 3, "ROJO": 1, "VENCIDO": 0}
    """
    labels = list(traffic_data.keys())
    values = list(traffic_data.values())
    color_map = {"VERDE": "#22c55e", "AMARILLO": "#f59e0b", "ROJO": "#ef4444", "VENCIDO": "#6b7280"}
    colors = [color_map.get(l, '#3b82f6') for l in labels]

    chart_data = {
        "type": "pie",
        "title": "Estado del Semáforo Normativo",
        "labels": labels,
        "values": values,
        "colors": colors
    }

    if MATPLOTLIB_AVAILABLE and any(v > 0 for v in values):
        fig, ax = plt.subplots(figsize=(6, 6))
        ax.pie(values, labels=labels, colors=colors, autopct='%1.1f%%', startangle=90)
        ax.set_title("Semaforo Normativo - 15 Dias Habiles")
        plt.tight_layout()

        output_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'uploads')
        os.makedirs(output_dir, exist_ok=True)
        output_path = os.path.join(output_dir, 'traffic_light_chart.png')
        fig.savefig(output_path, dpi=100)
        plt.close(fig)
        chart_data["image_path"] = output_path

    return chart_data


def generate_evaluation_timeline(evaluations_data):
    """
    Genera datos para gráfico de línea temporal de evaluaciones.
    evaluations_data: lista de {"month": "2024-01", "aprobados": 5, "observados": 2, "rechazados": 1}
    """
    months = [e['month'] for e in evaluations_data]
    aprobados = [e.get('aprobados', 0) for e in evaluations_data]
    observados = [e.get('observados', 0) for e in evaluations_data]
    rechazados = [e.get('rechazados', 0) for e in evaluations_data]

    chart_data = {
        "type": "line",
        "title": "Timeline de Evaluaciones por Mes",
        "labels": months,
        "series": {
            "Aprobados": aprobados,
            "Observados": observados,
            "Rechazados": rechazados
        }
    }

    if MATPLOTLIB_AVAILABLE and months:
        fig, ax = plt.subplots(figsize=(10, 5))
        x = range(len(months))
        ax.plot(x, aprobados, 'g-o', label='Aprobados')
        ax.plot(x, observados, 'y-o', label='Observados')
        ax.plot(x, rechazados, 'r-o', label='Rechazados')
        ax.set_xticks(x)
        ax.set_xticklabels(months, rotation=45)
        ax.set_title("Evaluaciones por Mes - UNHEVAL")
        ax.legend()
        plt.tight_layout()

        output_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'uploads')
        os.makedirs(output_dir, exist_ok=True)
        output_path = os.path.join(output_dir, 'timeline_chart.png')
        fig.savefig(output_path, dpi=100)
        plt.close(fig)
        chart_data["image_path"] = output_path

    return chart_data
