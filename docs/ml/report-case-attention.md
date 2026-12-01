# Feature B report: case attention score (breach-0.1.0)

**All figures below are SIMULATED.** Data is synthetic or AI-authored; nothing here is real-world accuracy.

This is a **case attention score for ordering follow-up**. It uses operational features only and never sees result content or clinical data. It is not a risk score and ranks cases, never people.

## Method
* Snapshot rows from `case_stages.csv`: for each segment and each snapshot ratio r in [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 0.95], keep segments still open at r, set `elapsedRatio=r`, label = segment breached. (A superset of the handoff's {0.25, 0.5, 0.75}, so the model interpolates better at live ratios.)
* **No leakage:** `duration_h`, `completed`, `elapsed_ratio` are not features. Features: urgency, segment, elapsedRatio, elapsedHours, limitHours, hasOwner, stallAttempts, preferredChannel, language, literacy, resultType, prevLastDurationH, prevSumDurationH, nPrevSegments.
* **Split by `case_id`** (both scenarios of a case on the same side): train 1800 cases / valid 450 / test 750 (71,679 / 18,007 / 29,281 snapshot rows).
* LightGBM (early stopping on valid, 114 trees) -> isotonic calibration fitted on valid -> reported on test. Drivers are LightGBM TreeSHAP values in log-odds. A survival model was not built (the snapshot formulation matches the contract; survival is future work).

## Headline (held-out test)
| Model | AUROC | PR-AUC | Brier | ECE |
|---|---|---|---|---|
| **LightGBM + isotonic (served)** | 0.793 | 0.724 | 0.177 | 0.011 |
| LightGBM raw | 0.793 | 0.733 | 0.177 | 0.018 |
| Logistic regression baseline | 0.765 | 0.698 | 0.188 | 0.020 |
| Elapsed ratio alone (what the system sees today) | 0.731 | | | |
| Prevalence only | | | 0.240 | |

Base rate 39.8%. Model-only latency for 200 cases: p50 15 ms (endpoint measured in `tests/test_breach.py`, budget 300 ms).

**Queue usefulness (simulated):**
| Slice | Share that truly breach | Overall base rate |
|---|---|---|
| top 10% by score | 86.7% | 39.8% |
| top 20% by score | 79.3% | 39.8% |
| top 30% by score | 72.9% | 39.8% |

## Reliability curve (10 equal-count bins)
| Mean predicted | Observed breach rate | n |
|---|---|---|
| 0.084 | 0.084 | 4053 |
| 0.171 | 0.186 | 2554 |
| 0.225 | 0.219 | 3362 |
| 0.264 | 0.252 | 2143 |
| 0.279 | 0.293 | 2587 |
| 0.364 | 0.362 | 2977 |
| 0.466 | 0.462 | 2866 |
| 0.643 | 0.601 | 3435 |
| 0.755 | 0.743 | 2724 |
| 0.917 | 0.893 | 2580 |

![curves](feature_b_curves.png)

## Equity and scenario audit
Flag rules: Brier >1.25x overall; |mean predicted - observed| >0.05; AUROC >0.05 below overall.

| Group type | Group | n | Observed | Mean predicted | AUROC | Brier | Flags |
|---|---|---|---|---|---|---|---|
| language | Arabic | 5042 | 40.3% | 41.1% | 0.785 | 0.183 | none |
| language | English | 5739 | 38.3% | 38.5% | 0.806 | 0.170 | none |
| language | French | 5964 | 40.1% | 41.1% | 0.804 | 0.173 | none |
| language | Mandarin | 6383 | 40.2% | 41.2% | 0.782 | 0.182 | none |
| language | Spanish | 6153 | 39.8% | 40.9% | 0.786 | 0.180 | none |
| literacy | needs_support | 5541 | 40.7% | 41.2% | 0.782 | 0.184 | none |
| literacy | standard | 23740 | 39.5% | 40.4% | 0.795 | 0.176 | none |
| urgency | routine | 16858 | 38.3% | 38.1% | 0.783 | 0.178 | none |
| urgency | priority | 9171 | 37.6% | 39.7% | 0.794 | 0.173 | none |
| urgency | urgent | 3252 | 53.2% | 55.5% | 0.794 | 0.185 | none |
| scenario(arm) | baseline | 16351 | 51.8% | 47.0% | 0.764 | 0.201 | none |
| scenario(arm) | system | 12930 | 24.5% | 32.4% | 0.791 | 0.147 | calibration-in-the-large off by >0.05 |

**Findings.** No language or literacy group trips a flag: AUROC and Brier are within a few hundredths of overall. The one flag is the **scenario split**: the model cannot see which scenario a case came from, and `hasOwner` is only a partial proxy, so it under-predicts breaches in the baseline scenario and over-predicts in the system scenario. In production the analogue is that a model trained on a mix of owned and unowned workflows will be mis-calibrated for either extreme; recalibrate on the deployment's own data.

## Limits
Synthetic data follows the generator's assumptions (for example unowned cases are slower **by construction**, and `hasOwner` is therefore a strong driver). Strong scores show the pipeline works, not that it works on real patients.
`horizonHours` is echoed in the response but **not modelled**: the probability is "this clock ends in breach, given it is open now". See `CONTRACT_CHANGES.md`.
Training elapsed time is measured from segment start; the live contract measures from entering the current stage, which can be earlier than the segment start for intermediate stages (e.g. REFERRAL_MADE).
`stallAttempts` is 0/1 in training data but 0-3 in the contract; values above 1 are extrapolation.
