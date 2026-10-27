package src;

/**
 * Módulo Académico PEA - UNHEVAL
 * Integración de Conceptos de IA y Heurísticas en Java
 */
public class InteligenciaArtificial {

    /**
     * Función Heurística para estimar riesgo de vencimiento normativo
     */
    public static double calcularIndiceRiesgo(int diasTranscurridos, int observaciones, int juradosPendientes) {
        double pesoTiempo = 0.5 * (diasTranscurridos / 15.0);
        double pesoObs = 0.3 * (observaciones / 10.0);
        double pesoJurados = 0.2 * (juradosPendientes / 3.0);
        
        double riesgo = (pesoTiempo + pesoObs + pesoJurados) * 100.0;
        return Math.min(100.0, Math.max(0.0, riesgo));
    }

    public static void main(String[] args) {
        System.out.println("=== Laboratorio PEA UNHEVAL - Inteligencia Artificial ===");
        double riesgo = calcularIndiceRiesgo(12, 4, 2);
        System.out.printf("Índice de riesgo calculado: %.2f%%\n", riesgo);
    }
}
