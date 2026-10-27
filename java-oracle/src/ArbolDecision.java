package src;

/**
 * Módulo Académico PEA - UNHEVAL
 * Estructura de Árbol de Decisión en Java para Clasificación de Estado de Tesis
 */
public class ArbolDecision {

    static class Nodo {
        String criterio;
        Nodo izquierdo; // Sí
        Nodo derecho;   // No
        String decision; // Si es hoja

        Nodo(String criterio) {
            this.criterio = criterio;
        }

        Nodo(String decision, boolean esHoja) {
            this.decision = decision;
        }
    }

    public static Nodo construirArbol() {
        Nodo raiz = new Nodo("¿Tiene más de 3 observaciones mayores?");
        
        Nodo nodoIzquierdo = new Nodo("¿Superó los 15 días hábiles?");
        nodoIzquierdo.izquierdo = new Nodo("RECHAZADO", true);
        nodoIzquierdo.derecho = new Nodo("OBSERVADO", true);
        
        Nodo nodoDerecho = new Nodo("¿Aprobado por mayoría de jurados (>=2)?");
        nodoDerecho.izquierdo = new Nodo("APROBADO", true);
        nodoDerecho.derecho = new Nodo("EN_REVISION", true);
        
        raiz.izquierdo = nodoIzquierdo;
        raiz.derecho = nodoDerecho;
        return raiz;
    }

    public static String evaluar(Nodo nodo, int observaciones, int dias, int juradosAprobados) {
        if (nodo.decision != null) {
            return nodo.decision;
        }
        if (nodo.criterio.contains("observaciones")) {
            return (observaciones > 3) 
                ? evaluar(nodo.izquierdo, observaciones, dias, juradosAprobados) 
                : evaluar(nodo.derecho, observaciones, dias, juradosAprobados);
        }
        if (nodo.criterio.contains("15 días")) {
            return (dias > 15) 
                ? evaluar(nodo.izquierdo, observaciones, dias, juradosAprobados) 
                : evaluar(nodo.derecho, observaciones, dias, juradosAprobados);
        }
        if (nodo.criterio.contains("mayoría")) {
            return (juradosAprobados >= 2) 
                ? evaluar(nodo.izquierdo, observaciones, dias, juradosAprobados) 
                : evaluar(nodo.derecho, observaciones, dias, juradosAprobados);
        }
        return "DESCONOCIDO";
    }

    public static void main(String[] args) {
        System.out.println("=== Laboratorio PEA UNHEVAL - Árbol de Decisión ===");
        Nodo arbol = construirArbol();
        String res1 = evaluar(arbol, 1, 10, 3);
        System.out.println("Evaluación Tesis 1: " + res1); // APROBADO
        
        String res2 = evaluar(arbol, 4, 16, 0);
        System.out.println("Evaluación Tesis 2: " + res2); // RECHAZADO
    }
}
