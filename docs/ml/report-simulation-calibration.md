# Feature C report: simulation parameter calibration

**All figures below are SIMULATED.** Data is synthetic or AI-authored; nothing here is real-world accuracy.

## Outcome in one paragraph
**One of 20 parameters is literature-calibrated; the other 19 remain placeholders.** Only one source could be verified end to end, so only `leak_referral` was fitted. Calibrating more requires real sources added to `data/calibration_targets.csv`; `python -m training.simcal.calibrate` then does the rest. No citation was invented.

## The one fitted parameter
`leak_referral`: Beta(5.94, 26.59), mean **0.183** (95% interval 0.072 to 0.330), placeholder was 0.15.
Source (opened and checked): Reece JC, Neal EFG, Nguyen P, McIntosh JG, Emery JD. *Delayed or failure to follow-up abnormal breast cancer screening mammograms in primary care: a systematic review.* BMC Cancer 2021;21:373. https://doi.org/10.1186/s12885-021-08100-3. It reports 7.2% to 33% with delayed or failed follow-up at 3 months (27.3% to 71.6% at 6 months) across 17 studies.
**Caveats:** it measures delayed-*or*-failed follow-up (an over-estimate of permanent loss), for breast screening only, in primary care. The range was used as a loose bracket for a 95% interval, not a point estimate. No real observations exist to update it, so posterior = prior. Synthetic data was never used as evidence.

## All 20 parameters
| param_key | value | ci_low | ci_high | confidence | citation |
|---|---|---|---|---|---|
| cohort_size | 3000 | - | - | placeholder | no |
| urgent_mix | 0.1 | - | - | placeholder | no |
| priority_mix | 0.3 | - | - | placeholder | no |
| routine_mix | 0.6 | - | - | placeholder | no |
| leak_notify | 0.05 | - | - | placeholder | no |
| leak_review | 0.07 | - | - | placeholder | no |
| leak_referral | 0.1826 | 0.072 | 0.33 | literature-calibrated | yes |
| leak_care | 0.04 | - | - | placeholder | no |
| literacy_adjust | 0.04 | - | - | placeholder | no |
| language_adjust | 0.03 | - | - | placeholder | no |
| recovery_ownership | 0.35 | - | - | placeholder | no |
| recovery_reason_response | 0.25 | - | - | placeholder | no |
| recovery_teach_back | 0.15 | - | - | placeholder | no |
| recovery_human_escalation | 0.2 | - | - | placeholder | no |
| duration_notify | 24 | - | - | placeholder | no |
| duration_review | 72 | - | - | placeholder | no |
| duration_referral | 120 | - | - | placeholder | no |
| duration_appointment | 336 | - | - | placeholder | no |
| duration_closure | 720 | - | - | placeholder | no |
| duration_reduction_clock | 0.3 | - | - | placeholder | no |

## Flag: the recovery formula is an assumption, and it is the whole result
The engine reports system loop closure of about 98.5% against about 62% baseline. That comes from `engine.ts`: a case leaks in the system arm only if it leaked at baseline **and** a second draw with probability `p_h x prod(1 - r_i)` fires. Because the second draw is conditioned on the baseline leak *and* uses the unadjusted `p_h`, the baseline leak probability is effectively **counted twice**, and the four recovery fractions are assumed independent and multiplicative (product = 0.332). Nothing in the literature checked here supports either choice.

Closure at the *calibrated* parameters under four formulations (closed-form expectation, validated against a faithful Python port that reproduces the reference engine run exactly):
| Formulation | Baseline closure | System closure | System closure, 95% stress range |
|---|---|---|---|
| Engine as built (`p_h x prod(1-r)`, applied to a leak that already needed `p_h`) | 60.3% | 98.2% | 95.3% - 99.4% |
| Recoveries applied once: `q_h x prod(1-r)` | 60.3% | 85.2% | 77.2% - 91.4% |
| Mechanisms fully overlap: `q_h x (1 - max r)` | 60.3% | 72.6% | 62.2% - 82.4% |
| Applied once, every effect halved | 60.3% | 74.4% | 65.1% - 82.2% |

Reading it: the same parameters give system closure anywhere from about 72.6% to 98.2% depending only on how recovery is modelled. **Do not quote the 98.5% as a finding.** If a figure is shown to judges, show the range and say the formula is an assumption to be replaced by pilot data.

## Sensitivity of system closure (engine formula)
| Parameter | Range used | Kind of range | System closure across range |
|---|---|---|---|
| leak_referral | 0.072 - 0.330 | literature 95% credible interval | 99.3% - 95.6% |
| recovery_ownership | 0.175 - 0.525 | ASSUMED +/-50% (not a credible interval) | 97.8% - 98.7% |
| recovery_reason_response | 0.125 - 0.375 | ASSUMED +/-50% (not a credible interval) | 97.9% - 98.5% |
| recovery_human_escalation | 0.100 - 0.300 | ASSUMED +/-50% (not a credible interval) | 98.0% - 98.5% |
| leak_review | 0.035 - 0.105 | ASSUMED +/-50% (not a credible interval) | 98.4% - 98.0% |
| recovery_teach_back | 0.075 - 0.225 | ASSUMED +/-50% (not a credible interval) | 98.1% - 98.4% |
| language_adjust | 0.015 - 0.045 | ASSUMED +/-50% (not a credible interval) | 98.4% - 98.1% |
| leak_notify | 0.025 - 0.075 | ASSUMED +/-50% (not a credible interval) | 98.3% - 98.1% |
| leak_care | 0.020 - 0.060 | ASSUMED +/-50% (not a credible interval) | 98.3% - 98.2% |
| literacy_adjust | 0.020 - 0.060 | ASSUMED +/-50% (not a credible interval) | 98.3% - 98.2% |

Grey bars in the figure are **assumed +/-50% ranges, not credible intervals**. The Monte Carlo band above mixes the one fitted Beta with those assumed ranges (20,000 draws); it is a stress test, not a posterior.

![sensitivity](feature_c_sensitivity.png)

## Method note
Priors per parameter are in `training/simcal/priors.yaml`. A literature [low, high] is treated as an approximate 95% interval and a Beta is fitted by least squares on the 2.5% and 97.5% quantiles. Durations (LogNormal) and equity adjustments had no source. `training/simcal/engine.py` ports the engine (RNG stream and draw order included) and `tests/test_simcal.py` checks it against `sim_reference_run.json`.

**Lead not used:** a secondary news summary describes a 2026 JAMA Internal Medicine meta-analysis of follow-up colonoscopy interventions (control completion about 48%, navigation RR about 1.24). The primary paper could not be opened and its DOI could not be verified, so it is **not cited**. If verified, it could inform `leak_referral` for colorectal and the intervention effects.

## Not done
Cohort generator (copula/CTGAN, optional in the brief); calibration of durations, equity adjustments and recovery effects; any pilot-calibrated value.
