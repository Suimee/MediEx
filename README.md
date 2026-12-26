# MediEx: Medical Diagnosis Expert System

MediEx is a web-based expert system that ranks possible diseases from a user's symptoms and explains why each one was suggested. It uses rule-based forward chaining with certainty scores.

> **Educational use only.** MediEx is not a medical device and does not give medical advice. In an emergency, contact your local emergency services.

## Features

- **Symptom input:** search box, quick-pick buttons, body map and voice input (Chrome or Edge, needs internet)
- **Free-text detection:** describe symptoms in your own words; denied symptoms such as "no fever" are ignored
- **Ranked diagnosis:** up to five diseases with certainty scores
- **Explanations:** the rule that fired, matched and unreported symptoms, and history adjustments
- **Follow-up questions:** suggested symptoms to refine the result
- **Disease knowledge search:** look up a disease to see its symptoms
- **Extras:** urgent-care warnings, copy/download/print summaries, recent checks, light and dark themes

## How it works

1. One IF–THEN rule is built for each of 49 diseases from patient records, covering 495 symptom and history features.
2. A rule fires when at least one of its features is reported.
3. The certainty score averages **coverage** (how much of the rule was observed) and **relevance** (how much of the input the rule explains). Rarer features weigh more.
4. Age and history rules add small boosts.

The certainty score is a heuristic, not a probability.

## Getting started

You need Python 3.9 or newer.

```bash
git clone https://github.com/Suimee/MediEx.git
cd MediEx/MediEx
```

**Windows:** double-click `START.bat`.

**macOS / Linux:**

```bash
bash START.sh
```

The script creates a virtual environment, installs the requirements and starts the app at http://127.0.0.1:5000.

**Manual setup:**

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python run.py
```

Use `run.py` to get the full interface. `app.py` alone does not load the extra theme, body map or other add-ons.

## Command line

Run these from the `MediEx/MediEx` folder:

```bash
python expert_system.py --data-dir data                     # interactive consultation
python expert_system.py --data-dir data --eval              # accuracy evaluation
python expert_system.py --data-dir data --export-rules rules.txt
```

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/symptoms` | Known symptoms |
| `GET /api/history` | History and risk factor options |
| `POST /api/diagnose` | Ranked diseases and follow-up questions |
| `POST /api/parse-symptoms` | Symptoms detected in free text |
| `GET /api/knowledge/search?q=` | Symptoms of a disease |
| `GET /api/metrics` | Hold-out accuracy |

Example request body for `/api/diagnose` (symptom IDs come from `/api/symptoms`):

```json
{"symptoms": ["do_you_have_a_cough?"], "age": 30, "history": ["smoker"]}
```

## Project structure

```
MediEx/
├── app.py                  Flask server and API
├── run.py                  Launcher with the full interface
├── expert_system.py        Rules, inference, explanations, evaluation
├── nlp_symptom_parser.py   Free-text symptom detection (TF-IDF)
├── data/                   DDXPlus files
├── templates/              Web page
└── static/                 Scripts and styles
```

## Dataset

MediEx uses [DDXPlus](https://arxiv.org/abs/2206.08151), a dataset of synthetic patients (Fansi Tchango et al., NeurIPS 2022). The rules are built from the first 50,000 rows of the validation file, and the test file is used for evaluation. Check the dataset's licence terms before reusing it.

## Results

| Evaluation (3,000 cases each) | Top-1 | Top-3 |
|---|---|---|
| 20% hold-out | 98.0% | 100% |
| Separate test file | 98.7% | 100% |

These are synthetic cases with complete symptom lists. The figures do not show real clinical performance.

## Known limitations

- Most history rules and both age rules do not yet match any disease name in the data.
- A single symptom can give a misleadingly high score.
- Denied symptoms do not count against a disease.
- Some derived rules include features that look clinically odd, and no clinician has reviewed them.
- Free-text detection cannot add multi-choice answers such as pain location.

## Team

CSE440 Artificial Intelligence, North South University

| Name | ID |
|---|---|
| Sumaya Suimee | 2211218042 |
| Subrata Adhikary | 1330863642 |
| Saadia Alam | 1912552042 |
