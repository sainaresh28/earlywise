# Feature A report: stall-reason classification (stall-clf-0.1.0)

**All figures below are SIMULATED.** Data is synthetic or AI-authored; nothing here is real-world accuracy.

## What was built
Char (1-4) + word (1-2) TF-IDF -> multinomial logistic regression, temperature-scaled, with an abstention threshold. It returns a *suggestion*; staff confirm or ignore. Language is detected from script (Arabic, CJK) and `langdetect` (Latin), falling back to the language on record for very short text.

## Data (read this first)
* Train pool: 63 handoff seed phrases + 414 phrases authored by an AI assistant (English 14/class; Arabic, Spanish, Mandarin, French 8/class), then 4 deterministic augmentations each (typos, truncation, casing, filler). 2385 rows.
* Held-out test: 153 separately authored phrases (English 5/class; others 3/class), exact duplicates of training removed, **never used for training, tuning or threshold choice**.
* **No phrase was written by a patient or reviewed by a native speaker.** Non-English text needs native review before any patient-facing use.

## Headline (held-out test, n=153)
| Measure | Value |
|---|---|
| Macro-F1, no abstention | 0.900 |
| Accuracy, no abstention | 90.2% |
| Keyword-lexicon baseline (the floor) macro-F1 / accuracy | 0.719 / 68.6% |
| Abstention threshold (chosen from out-of-fold data, not test) | 0.8 |
| Coverage at that threshold | 54.9% |
| Accuracy on answered items | 100.0% |
| ECE (top-1, 10 bins) | 0.144 |
| Latency p50 / p95 (model only) | 0.9 / 1.0 ms |

### Read the headline with these caveats
1. **The test set is easy.** It was written by the same author as the training pool, so it shares vocabulary and phrasing. The out-of-fold estimate, which holds out whole *phrases* and is the more conservative number, is **macro-F1 0.631**. Expect real patient text to be nearer the harder figure or worse.
2. **Calibration did not transfer cleanly.** Temperature was fitted on the harder out-of-fold data (T=0.62); on the easier test set the model is *under*-confident (ECE 0.144). The abstention threshold is therefore conservative: it sends more to humans, which is the safe direction.
3. A learned encoder (XLM-R, MuRIL, AraBERT) was **not trained**: no GPU and no model-weight downloads were available. The zero-shot NLI / LLM baseline was replaced by a transparent multilingual keyword baseline.

## Per language (equity)
| Language | n | macro-F1 | accuracy | coverage at threshold | keyword-baseline accuracy |
|---|---|---|---|---|---|
| ar | 27 | 0.913 | 92.6% | 66.7% | 74.1% |
| en | 45 | 0.840 | 84.4% | 62.2% | 68.9% |
| es | 27 | 0.924 | 92.6% | 70.4% | 70.4% |
| fr | 27 | 0.924 | 92.6% | 59.3% | 63.0% |
| zh | 27 | 0.928 | 92.6% | 11.1% | 66.7% |

**Equity flag:** Mandarin accuracy is similar to the other languages but its **coverage at the threshold is only 11.1%**, so most Mandarin messages go to a human. Character n-gram probabilities for unsegmented Chinese are more diffuse. Mandarin speakers therefore get fewer automatic suggestions. This is a safe failure (human review) but an unequal one; a multilingual encoder is the intended fix. English has the lowest accuracy (84.4%) because its test items were deliberately noisier.

## Per-class recall
| Class | Recall |
|---|---|
| FEAR_ANXIETY | 82.4% |
| COST_INSURANCE | 70.6% |
| TIME_WORK | 82.4% |
| DIDNT_UNDERSTAND | 100.0% |
| THOUGHT_NOT_SERIOUS | 88.2% |
| ACCESS_TRANSPORT | 100.0% |
| FAMILY_CULTURAL | 100.0% |
| ALREADY_SEEING_OTHER | 100.0% |
| OTHER | 88.2% |

## Confusion matrix (counts, simulated)
| true \ pred | FEAR_ANX | COST_INS | TIME_WOR | DIDNT_UN | THOUGHT_ | ACCESS_T | FAMILY_C | ALREADY_ | OTHER |
|---|---|---|---|---|---|---|---|---|---|
| FEAR_ANXIETY | 14 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 2 |
| COST_INSURAN | 0 | 12 | 2 | 0 | 0 | 0 | 2 | 1 | 0 |
| TIME_WORK | 0 | 0 | 14 | 0 | 0 | 2 | 0 | 0 | 1 |
| DIDNT_UNDERS | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 | 0 |
| THOUGHT_NOT_ | 0 | 0 | 1 | 0 | 15 | 0 | 1 | 0 | 0 |
| ACCESS_TRANS | 0 | 0 | 0 | 0 | 0 | 17 | 0 | 0 | 0 |
| FAMILY_CULTU | 0 | 0 | 0 | 0 | 0 | 0 | 17 | 0 | 0 |
| ALREADY_SEEI | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 17 | 0 |
| OTHER | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 15 |

## Abstention curve (held-out; reporting only, threshold was not chosen from it)
| Threshold | Coverage | Accuracy on answered |
|---|---|---|
| 0.20 | 100.0% | 90.2% |
| 0.30 | 95.4% | 91.8% |
| 0.40 | 90.2% | 93.5% |
| 0.50 | 82.4% | 95.2% |
| 0.60 | 69.9% | 98.1% |
| 0.70 | 61.4% | 98.9% |
| 0.80 | 54.9% | 100.0% |
| 0.90 | 44.4% | 100.0% |

![curves](feature_a_curves.png)

## Robustness (short, noisy, code-mixed, symbols)
All items return without error. 45.5% abstain. Two items are genuinely ambiguous and the "expected" label is a judgement call.

| Input | Expected | Got | Confidence | Abstained |
|---|---|---|---|---|
| 8 chars | COST_INSURANCE | COST_INSURANCE | 0.96 | no |
| 6 chars | FEAR_ANXIETY | FEAR_ANXIETY | 0.99 | no |
| 3 chars | OTHER | OTHER | 0.31 | yes |
| 28 chars | TIME_WORK | TIME_WORK | 0.96 | no |
| 33 chars | COST_INSURANCE | OTHER | 0.59 | yes |
| 52 chars | FEAR_ANXIETY | FAMILY_CULTURAL | 0.98 | no |
| 23 chars | ACCESS_TRANSPORT | ACCESS_TRANSPORT | 0.99 | no |
| 13 chars | TIME_WORK | TIME_WORK | 0.99 | no |
| 2 chars | OTHER | OTHER | 0.29 | yes |
| 1 chars | OTHER | OTHER | 0.42 | yes |
| 3 chars | OTHER | OTHER | 0.17 | yes |

Hostile inputs (control characters, bidi overrides, mixed scripts, 500 characters, HTML, empty/whitespace) are covered by `tests/test_stall.py`.

## Not done / next steps
Native-speaker review and a real labelled sample; XLM-R / MuRIL / AraBERT fine-tune and calibration; zero-shot NLI or LLM baseline; Whisper audio (code path exists, off by default, untested without weights); Urdu, Hindi, Malayalam and Tagalog (named in the product docs, absent from the 5-language contract).
