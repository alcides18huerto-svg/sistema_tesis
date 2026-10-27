package src;

/**
 * Módulo Académico PEA - UNHEVAL
 * Implementación de Algoritmos Recursivos para Evaluación y Control de Plazos
 */
public class Recursividad {

    /**
     * Cálculo recursivo de días hábiles restantes
     */
    public static int calcularDiasHabilesRecursivo(int diaActual, int diaFin, int[] feriados) {
        if (diaActual > diaFin) {
            return 0;
        }
        
        boolean esFeriado = false;
        for (int f : feriados) {
            if (f == diaActual) {
                esFeriado = true;
                break;
            }
        }
        
        // 6 = Sábado, 7 = Domingo (en escala modular de 7)
        int diaSemana = (diaActual % 7);
        boolean esFinDeSemana = (diaSemana == 6 || diaSemana == 0);
        
        int suma = (!esFeriado && !esFinDeSemana) ? 1 : 0;
        return suma + calcularDiasHabilesRecursivo(diaActual + 1, diaFin, feriados);
    }

    /**
     * Búsqueda binaria recursiva de expedientes por ID
     */
    public static int busquedaBinariaExpediente(int[] expedientes, int inicio, int fin, int idBuscado) {
        if (inicio > fin) {
            return -1; // No encontrado
        }
        int medio = inicio + (fin - inicio) / 2;
        if (expedientes[medio] == idBuscado) {
            return medio;
        }
        if (expedientes[medio] > idBuscado) {
            return busquedaBinariaExpediente(expedientes, inicio, medio - 1, idBuscado);
        }
        return busquedaBinariaExpediente(expedientes, medio + 1, fin, idBuscado);
    }

    public static void main(String[] args) {
        System.out.println("=== Laboratorio PEA UNHEVAL - Recursividad ===");
        int[] feriados = {5, 12};
        int dias = calcularDiasHabilesRecursivo(1, 20, feriados);
        System.out.println("Días hábiles calculados recursivamente: " + dias);
        
        int[] exps = {101, 105, 110, 115, 120, 130};
        int pos = busquedaBinariaExpediente(exps, 0, exps.length - 1, 115);
        System.out.println("Expediente 115 encontrado en posición: " + pos);
    }
}
