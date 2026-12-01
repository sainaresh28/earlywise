# Model card: breach-0.1.0 (case attention score)

Prototype on synthetic data. **Not a medical device. Not a clinical tool.** Suggestions only: a person confirms, edits or overrides, and that decision is what gets audited.

* **Intended use:** order open cases for follow-up by the estimated chance that the current SLA clock ends in breach. It is a **case attention score**, never a clinical risk score. Output is stored apart from the case and the audit chain.
* **Inputs:** operational features only (urgency, clock segment, elapsed/limit hours and ratio, owner present, stall attempts, channel, language, literacy band, result type, earlier segment durations). No names, contact details or clinical content.
* **Not for:** diagnosis, prognosis, ranking or evaluating clinicians or teams, automatic reassignment or closure.
* **Model:** LightGBM + isotonic calibration; drivers via TreeSHAP (log-odds).
* **Data:** 3,000 synthetic cases x 2 scenarios from the handoff generator. It learns the generator's assumptions (for example unowned cases are slower by construction).
* **Results (simulated, held-out by case):** AUROC 0.793, PR-AUC 0.724, Brier 0.177, ECE 0.011; elapsed-ratio alone gives AUROC 0.731. See `reports/feature_b_report.md`.
* **Equity:** no language or literacy group flagged; scenario mis-calibration flagged (the model cannot see the scenario). Recalibrate on deployment data.
* **Known limits:** `horizonHours` echoed, not modelled; training clocks start at segment start, live clocks at stage entry; `stallAttempts` 0/1 in training vs 0-3 in the contract; synthetic-only.
