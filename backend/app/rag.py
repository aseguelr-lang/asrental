"""Recuperación híbrida: BM25 + embeddings, combinados con Reciprocal Rank Fusion."""

import hashlib
import json
import logging
import math
import re
from collections import Counter
from dataclasses import dataclass

from . import config
from .almacen import Almacen
from .negocio import normalizar

log = logging.getLogger("asrental")
VACIAS = set(
    "a al algo ante aqui como con cual cuales cuando cuanto cuanta de del desde donde el ella en entre es esa ese "
    "eso esta este esto fue ha hay la las le les lo los mas me mi muy no o para pero por porque que quien se ser si "
    "sin sobre son su sus tan te tiene tienen un una uno y ya".split()
)


@dataclass(frozen=True)
class Fragmento:
    id: str
    documento: str
    titulo: str
    seccion: str
    texto: str

    @property
    def completo(self) -> str:
        return f"{self.titulo}. {self.seccion}. {self.texto}"

    def publico(self) -> dict:
        return {"id": self.id, "titulo": self.titulo, "seccion": self.seccion, "texto": self.texto}


def terminos(texto: str) -> list[str]:
    """Palabras sin tildes ni vacías, recortadas a 6 letras para unir plurales y conjugaciones."""
    return [t[:6] for t in re.findall(r"[a-z0-9]+", normalizar(texto)) if t not in VACIAS]


def cargar_fragmentos() -> list[Fragmento]:
    salida = []
    for ruta in sorted((config.RAIZ / "rag/documentos").glob("*.md")):
        cabecera, *secciones = re.split(r"^## ", ruta.read_text(encoding="utf-8"), flags=re.M)
        titulo = cabecera.strip().removeprefix("# ").strip()
        for n, bloque in enumerate(secciones, 1):
            seccion, _, texto = bloque.partition("\n")
            salida.append(Fragmento(f"{ruta.stem}#{n}", ruta.stem, titulo, seccion.strip(), texto.strip()))
    return salida


class Buscador:
    def __init__(self, almacen: Almacen, llm=None):
        self.almacen = almacen
        self.llm = llm
        self.fragmentos = cargar_fragmentos()
        self.por_id = {f.id: f for f in self.fragmentos}
        self._tf = [Counter(terminos(f.completo)) for f in self.fragmentos]
        self._largo = [sum(tf.values()) for tf in self._tf]
        self._medio = sum(self._largo) / len(self._largo)
        self._df = Counter(t for tf in self._tf for t in tf)
        self._vectores: list[list[float]] | None = None

    def _lexica(self, consulta: str) -> list[int]:
        puntos = [0.0] * len(self.fragmentos)
        for t in set(terminos(consulta)):
            if not self._df[t]:
                continue
            idf = math.log(1 + (len(self.fragmentos) - self._df[t] + 0.5) / (self._df[t] + 0.5))
            for i, tf in enumerate(self._tf):
                if tf[t]:
                    puntos[i] += idf * tf[t] * 2.5 / (tf[t] + 1.5 * (0.25 + 0.75 * self._largo[i] / self._medio))
        return [i for i in sorted(range(len(puntos)), key=lambda i: -puntos[i]) if puntos[i] > 0]

    def _cargar_vectores(self) -> list[list[float]]:
        if self._vectores is None:
            contenido = config.MODELO_EMBEDDINGS + "".join(f.id + f.completo for f in self.fragmentos)
            clave = "indice:" + hashlib.sha256(contenido.encode()).hexdigest()[:20]
            guardado = self.almacen.leer(clave)
            if guardado:
                self._vectores = json.loads(guardado)
            else:
                textos = [f"title: {f.titulo} | text: {f.seccion}. {f.texto}" for f in self.fragmentos]
                self._vectores = self.llm.embeddings(textos)
                self.almacen.escribir(clave, json.dumps(self._vectores))
        return self._vectores

    def _semantica(self, consulta: str) -> list[int]:
        if self.llm is None:
            return []
        try:
            vectores = self._cargar_vectores()
            q = self.llm.embeddings([f"task: question answering | query: {consulta}"])[0]
        except Exception:
            log.exception("Embeddings no disponibles; se usa solo la búsqueda léxica")
            return []
        parecido = [sum(a * b for a, b in zip(q, v, strict=True)) for v in vectores]
        return sorted(range(len(parecido)), key=lambda i: -parecido[i])[:20]

    def buscar(self, consulta: str, k: int = 5) -> list[Fragmento]:
        puntos: Counter[int] = Counter()
        for orden in (self._lexica(consulta)[:20], self._semantica(consulta)):
            for puesto, i in enumerate(orden):
                puntos[i] += 1 / (60 + puesto)
        return [self.fragmentos[i] for i, _ in puntos.most_common(k)]
