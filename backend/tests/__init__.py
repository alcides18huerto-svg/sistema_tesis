"""
Paquete de pruebas unitarias del backend del sistema de tesis UNHEVAL.
"""

import os
import sys

# Asegura que el directorio raíz del proyecto esté en el path para imports absolutos.
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
