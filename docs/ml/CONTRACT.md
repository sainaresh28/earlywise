# EARLYWISE ML Service: API Contract v1

Status: **proposed, to be frozen by both of you before building.** After freezing, any change is a new version (`/v2/...`), never a silent edit.
Source of truth for shapes: `schemas/pydantic_schemas.py` (service) and `schemas/zod_schemas.ts` (Express). Example payloads: `schemas/examples/`.

## 1. Ground rules

| Rule | Detail |
|---|---|
| Caller | Only the Express backend calls this service. The browser never does. |
| Auth | `Authorization: Bearer <ML_SERVICE_TOKEN>` on every call except `GET /health`. Each of you generates a local token with `openssl rand -hex 32`. Never commit it. |
| Transport | JSON over HTTP, UTF-8. Service listens on port `8000` (in Docker: `http://ml-service:8000`). |
| Timeout | Express gives up after **2 s** and falls back to current behaviour. Target p95 latency: classify < 500 ms (text), forecast < 300 ms for 200 cases. Audio may take longer and is called asynchronously (see 3.1). |
| Privacy | No names, emails, phone numbers or Telegram ids are ever sent. `caseId` is opaque (`EW-0007`). Do not log request text or audio. Log only `requestId`, latency, model version and category. |
| Safety | The service only **suggests**. It never changes a case, never closes a case, never gives clinical advice. Express and a human decide. |
| Fallback | If any call fails, times out, or returns an invalid shape, Express silently uses the existing rule-based behaviour. The product must work with the service switched off (`ML_ENABLED=false`). |
| Versioning | Every response carries `modelVersion`. Paths are prefixed `/v1`. |
| Errors | `{ "error": { "code": "...", "message": "..." }, "requestId": "..." }` with HTTP 400 / 401 / 503 / 504 / 500. |

## 2. Endpoints

| Method and path | Feature | Purpose |
|---|---|---|
| `GET /health` | all | Liveness plus loaded model versions. No auth. |
| `POST /v1/classify-stall` | A | Suggest a stall-reason category from free text or a voice note. |
| `POST /v1/forecast-breach` | B | Probability that each open case breaches its SLA clock within a horizon. |
| (offline job) `training/simcal/calibrate.py` | C | Produces `sim-defaults-calibrated.json`. Not an HTTP endpoint. |

## 3. Feature A: `POST /v1/classify-stall`

### 3.1 When Express calls it
After a patient submits a stall reason **with free text or audio**. The patient's tapped reason is saved first and always wins. The model's output is a *suggestion* for staff and is stored separately; it never replaces the patient's choice. Voice notes are processed asynchronously: Express saves the case reason immediately and attaches the suggestion when it arrives.

### 3.2 Request
```json
{ "text": "I can't pay for another test and I'm not sure my insurance covers it",
  "language": "English",
  "requestId": "req-000001" }
```
Send `text` or (`audioBase64` + `audioMimeType`), at least one. `text` max 500 characters. Audio max about 30 s, 1.5 MB base64.

### 3.3 Response
```json
{ "category": "COST_INSURANCE", "confidence": 0.82,
  "topK": [{"category":"COST_INSURANCE","p":0.82},{"category":"TIME_WORK","p":0.09},{"category":"OTHER","p":0.04}],
  "abstain": false, "detectedLanguage": "en", "transcript": null,
  "modelVersion": "stall-clf-0.1.0", "latencyMs": 41, "requestId": "req-000001" }
```

### 3.4 Behaviour requirements
1. `category` is one of the 9 `StallReason` values in `reference/enums.json`.
2. `confidence` is **calibrated** (for example temperature scaling), not a raw softmax.
3. If `confidence` is below the abstention threshold, return `abstain: true` and `category: "OTHER"`. Express routes abstentions to a human, as `OTHER` does today.
4. `topK` is sorted descending and sums to at most 1.
5. Handle all 5 languages (English, Arabic, Spanish, Mandarin, French) including right-to-left text. `language` is a hint; return the language you actually detected.
6. Code-mixed or very short input ("no money") must not crash. Return a low-confidence result or abstain.
7. Return `transcript` only when audio was sent.

## 4. Feature B: `POST /v1/forecast-breach`

### 4.1 When Express calls it
Inside the 60-second scheduler tick, after the SLA state is computed, for open cases that are not already breached. Cases are batched (up to 200 per call). Results are stored in `ml_predictions`, **not** on the case document and **not** in the audit chain.

### 4.2 Request
See `schemas/examples/forecast-breach.request.json`. Features are operational only: urgency, stage and target stage, elapsed and limit hours, owner present, stall attempts, preferred channel, language, literacy band, result type, and durations of already-completed segments.

### 4.3 Response
See `schemas/examples/forecast-breach.response.json`. `breachProbability` is the calibrated probability that the case's current clock will be breached within `horizonHours`. `attentionRank` orders cases within the request (1 = most attention). `drivers` is up to 5 signed contributions (for example SHAP values).

### 4.4 Behaviour requirements
1. Probabilities must be calibrated. Report a reliability curve and Brier score.
2. Never use patient names, contact details or any clinical result content. The feature list in the schema is the whole input.
3. This is a **case attention score for ordering follow-up**. It is not a clinical risk score and must not be described as one.
4. Report performance and calibration **by language group and literacy band** (equity audit). Flag any group where error is materially worse.
5. No endpoint, field or report may rank individual clinicians.

## 5. Feature C: calibrated simulation parameters

Offline job output: `sim-defaults-calibrated.json`, an array of `CalibratedParam`. It is a **superset** of `reference/sim-defaults.json`: same `param_key`, `value`, `unit`, `source_id`, `confidence`, `notes`, plus `ci_low`, `ci_high`, `citation`.

Rules:
1. `value` is the posterior mean (or MLE) and the interval is a 95% credible interval.
2. `citation` must be a **real, checkable source**. If you have none, leave it `null` and keep `confidence: "placeholder"`. Never invent a source.
3. Use `confidence: "literature-calibrated"` only when a literature-based prior was fitted. Use `"pilot-calibrated"` only when real pilot data was used.
4. Keep all 20 `param_key`s. Sai drops the file in place of `frontend/src/config/sim-defaults.json`.
5. Fill `data/calibration_targets_template.csv` with ranges and sources first. The calibration script reads it.

## 6. Environment variables (service)

| Variable | Example | Meaning |
|---|---|---|
| `ML_SERVICE_TOKEN` | (random 64 hex) | Shared secret for bearer auth |
| `STALL_ABSTAIN_THRESHOLD` | `0.55` | Below this the classifier abstains |
| `STALL_MODEL_DIR` | `/models/stall-clf-0.1.0` | Where the artifacts live |
| `ASR_MODEL` | `small` | Whisper size, if audio is enabled |
| `BREACH_MODEL_DIR` | `/models/breach-0.1.0` | Where the forecaster lives |
| `LOG_LEVEL` | `info` | Never log patient text |

## 7. Definition of done for the integration

- [ ] Every example in `schemas/examples/` round-trips through both the Pydantic and Zod schemas
- [ ] Contract tests in `ml-service/tests/test_contracts.py` pass in CI and in Docker
- [ ] `GET /health` lists every loaded model and its version
- [ ] With the service stopped, the Express app behaves exactly as today
- [ ] With the service running, a cost-related message produces a `COST_INSURANCE` suggestion that staff can confirm, and the confirmation is audited
