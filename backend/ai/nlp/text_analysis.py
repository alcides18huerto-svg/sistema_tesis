import re
from collections import Counter

def extract_keywords(text: str, top_n: int = 10):
    """
    Extrae palabras clave y términos frecuentes mediante tokenización y filtrado de stopwords
    """
    if not text:
        return []

    stopwords = {
        "de", "la", "el", "en", "y", "a", "los", "del", "las", "un", "por", "con", "no", 
        "una", "su", "para", "es", "al", "lo", "como", "mas", "pero", "sus", "le", "ya", 
        "o", "fue", "este", "ha", "si", "sobre", "entre", "cuando", "todo", "esta", "ser",
        "son", "dos", "tambien", "era", "muy", "hasta", "desde", "nos", "durante", "uno"
    }

    words = re.findall(r'\b[a-zA-ZáéíóúÁÉÍÓÚñÑ]{3,}\b', text.lower())
    filtered = [w for w in words if w not in stopwords]
    
    counts = Counter(filtered)
    return [{"word": word, "frequency": count} for word, count in counts.most_common(top_n)]

def compute_similarity(text1: str, text2: str) -> float:
    """Calcula similitud Jaccard simple entre dos textos de tesis"""
    set1 = set(re.findall(r'\b[a-zA-ZáéíóúÁÉÍÓÚñÑ]{3,}\b', text1.lower()))
    set2 = set(re.findall(r'\b[a-zA-ZáéíóúÁÉÍÓÚñÑ]{3,}\b', text2.lower()))
    if not set1 or not set2:
        return 0.0
    return float(len(set1.intersection(set2)) / len(set1.union(set2)))
