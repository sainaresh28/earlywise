# Model card: stall-clf-0.1.0

Prototype on synthetic data. **Not a medical device. Not a clinical tool.** Suggestions only: a person confirms, edits or overrides, and that decision is what gets audited.

* **Intended use:** suggest which of 9 stall reasons a patient's free text or transcribed voice note describes, so staff can confirm quickly. The patient's own tapped reason always wins and is stored separately.
* **Not for:** diagnosis, risk scoring, ranking people, any automatic action, or any decision about a patient without a human.
* **Model:** TF-IDF (char 1-4, word 1-2) + logistic regression, temperature scaling (T=0.62), abstain below a threshold (default 0.8, overridable by `STALL_ABSTAIN_THRESHOLD`). Abstain returns `OTHER` and `abstain: true`.
* **Data:** 63 handoff seeds + AI-authored phrases in 5 languages. No patient data. **Non-English phrases are not native-reviewed.**
* **Results (simulated, held-out, n=153):** macro-F1 0.900 (keyword baseline 0.719); more conservative out-of-fold estimate 0.631. See `reports/feature_a_report.md`.
* **Known limits:** same-author test set is optimistic; under-confident on it; Mandarin coverage at the threshold is 11.1% (more human review for Mandarin speakers); code-mixed or very short text mostly abstains or can be confidently wrong (one code-mixed stress item was); only the 5 contract languages.
* **Equity:** reported per language in the report; a group doing worse is called out there.
* **Privacy:** request text, transcripts and audio are never logged (tested). **No external LLM API is used by this model.** If one is added later for paraphrase or zero-shot use, patient text must not leave without consent.
* **Audio:** optional Whisper path (`ASR_MODEL`, needs `faster-whisper` and weights); off by default and untested here.
