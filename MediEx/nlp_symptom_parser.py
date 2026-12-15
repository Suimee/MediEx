"""
nlp_symptom_parser.py
Natural Language Processing (NLP) Symptom Extractor for MediEx.

Maps free-text patient descriptions to structured DDXPlus evidence codes
using TF-IDF vectorization, n-gram tokenization, negation detection, and
cosine similarity against release_evidences.json.
"""

import json
import math
import os
import re
from collections import Counter


class NLPSymptomParser:
    STOPWORDS = {
        "i", "me", "my", "myself", "we", "our", "you", "your", "he", "she",
        "it", "they", "them", "what", "which", "who", "this", "that", "am",
        "is", "are", "was", "were", "be", "been", "being", "have", "has",
        "had", "having", "do", "does", "did", "doing", "a", "an", "the",
        "and", "but", "if", "or", "because", "as", "until", "while", "of",
        "at", "by", "for", "with", "about", "against", "between", "into",
        "through", "during", "before", "after", "to", "from", "in", "out",
        "on", "off", "over", "under", "again", "further", "then", "once",
        "here", "there", "when", "where", "why", "how", "all", "any", "both",
        "each", "few", "more", "most", "other", "some", "such", "only", "own",
        "same", "so", "than", "too", "very", "can", "will", "just", "should",
        "now", "feel", "feeling", "experiencing", "recently", "since", "days"
    }

    NEGATION_WORDS = {"no", "not", "never", "none", "without", "denies", "deny", "don't", "dont"}

    def __init__(self, evidences_path="data/release_evidences.json"):
        base_dir = os.path.dirname(os.path.abspath(__file__))
        full_path = os.path.join(base_dir, evidences_path)
        with open(full_path, "r", encoding="utf-8") as f:
            self.evidences = json.load(f)

        self.documents = {}      # code -> list of tokens (unigrams + bigrams)
        self.metadata = {}       # code -> readable question & type
        self.idf = {}            # term -> inverse document frequency
        self.doc_vectors = {}    # code -> {term: tf-idf weight}
        self._build_index()

    def _tokenize(self, text):
        """Lowercase, clean punctuation, remove stopwords, and generate unigrams + bigrams."""
        text = text.lower()
        words = re.findall(r"[a-z]+", text)
        filtered = [w for w in words if w not in self.STOPWORDS and len(w) > 1]
        bigrams = [f"{filtered[i]}_{filtered[i+1]}" for i in range(len(filtered) - 1)]
        return filtered + bigrams

    def _build_index(self):
        """Construct TF-IDF index across all DDXPlus evidence questions and categorical values."""
        df = Counter()

        for code, info in self.evidences.items():
            question = info.get("question_en", "")
            value_meanings = info.get("value_meaning", {})
            meaning_texts = [
                v.get("en", "") for v in value_meanings.values() if isinstance(v, dict)
            ]
            combined_text = f"{question} {' '.join(meaning_texts)}"
            tokens = self._tokenize(combined_text)

            if not tokens:
                continue

            self.documents[code] = tokens
            self.metadata[code] = {
                "code": code,
                "question_en": question,
                "is_antecedent": info.get("is_antecedent", False),
                "data_type": info.get("data_type", "B"),
            }
            for term in set(tokens):
                df[term] += 1

        total_docs = len(self.documents)
        self.idf = {
            term: math.log((total_docs + 1) / (freq + 1)) + 1.0
            for term, freq in df.items()
        }

        for code, tokens in self.documents.items():
            tf = Counter(tokens)
            doc_len = len(tokens)
            self.doc_vectors[code] = {
                term: (count / doc_len) * self.idf[term]
                for term, count in tf.items()
            }

    def _detect_negated_terms(self, text):
        """Identify words appearing within a 3-token window after a negation cue."""
        words = re.findall(r"[a-z']+", text.lower())
        negated = set()
        for i, word in enumerate(words):
            if word in self.NEGATION_WORDS:
                for window_word in words[i + 1 : i + 4]:
                    if window_word not in self.STOPWORDS:
                        negated.add(window_word)
        return negated

    @staticmethod
    def _cosine_similarity(vec_a, vec_b):
        common_terms = set(vec_a.keys()) & set(vec_b.keys())
        if not common_terms:
            return 0.0
        dot = sum(vec_a[t] * vec_b[t] for t in common_terms)
        norm_a = math.sqrt(sum(v * v for v in vec_a.values()))
        norm_b = math.sqrt(sum(v * v for v in vec_b.values()))
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return dot / (norm_a * norm_b)

    def extract_symptoms(self, user_text, top_k=5, threshold=0.12):
        """
        Parse free-text patient input and return top-k matched DDXPlus evidences.
        Flags whether the symptom appears negated (e.g., 'no fever').
        """
        tokens = self._tokenize(user_text)
        if not tokens:
            return []

        negated_terms = self._detect_negated_terms(user_text)
        tf = Counter(tokens)
        query_vec = {
            term: (count / len(tokens)) * self.idf.get(term, 1.0)
            for term, count in tf.items()
            if term in self.idf
        }

        scored = []
        for code, doc_vec in self.doc_vectors.items():
            score = self._cosine_similarity(query_vec, doc_vec)
            if score >= threshold:
                doc_unigrams = {t for t in self.documents[code] if "_" not in t}
                is_negated = bool(doc_unigrams & negated_terms)
                scored.append({
                    "evidence_code": code,
                    "question_en": self.metadata[code]["question_en"],
                    "is_antecedent": self.metadata[code]["is_antecedent"],
                    "negated": is_negated,
                    "confidence": round(score, 4),
                })

        scored.sort(key=lambda x: x["confidence"], reverse=True)
        return scored[:top_k]


if __name__ == "__main__":
    parser = NLPSymptomParser()
    sample = "I have a severe headache, high fever, and sore throat, but no cough."
    print(f"Input: {sample}\n")
    for match in parser.extract_symptoms(sample):
        status = "ABSENT (Negated)" if match["negated"] else "PRESENT"
        print(f"[{match['evidence_code']}] ({status}, score={match['confidence']}) -> {match['question_en']}")
