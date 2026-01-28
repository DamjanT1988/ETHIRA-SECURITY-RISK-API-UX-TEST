# OSS Risk Scoring (Minimal Full-Stack)

## Overview
This is a small full-stack app that lets you define risk factors for an open-source project, assign weights, enter factor values for a specific project, and see a transparent weighted risk score with a breakdown of every contribution.

## Attribution
This project was created by Damjan with AI assistance as part of an Ethira coding test.

## Assumptions
- **Weight scale:** 1–5 (relative importance)
- **Value scale:** 0–10 (risk level per factor)
- **Normalization:** weights are normalized internally (sum to 1.0)
- **Total score:** normalized to a **0–100** scale for readability

## How scoring works
Weighted sum normalized to 0–100:

```
totalScore = (sum(value * weight) / (valueMax * sumWeights)) * 100
```

- `valueMax = 10`
- `sumWeights = sum of all factor weights`

Each factor also returns:
- `rawContribution = value * weight`
- `normalizedContribution = (rawContribution / (valueMax * sumWeights)) * 100`
- `% of total = rawContribution / sum(value * weight)`

## Run locally with Docker
From the repo root:

```
docker compose up --build
```

Then open:
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8080`

### Troubleshooting
- If the UI cannot reach the API, ensure both containers are running.
- The frontend uses `VITE_API_URL=http://backend:8080` inside Docker.

## How to use the UI
1. **Risk factors:** Add factor name + weight (1–5). The list updates immediately.
2. **Evaluate project:** Enter a project name and a 0–10 value for each factor.
3. **Results:** See the total score, per-factor contributions, and calculation details.
4. Optional: use **Reset evaluation** to clear form inputs or **Clear all factors** to start over.

## API endpoints
- `GET /api/risk-factors`
- `POST /api/risk-factors`
- `POST /api/evaluate`
- `DELETE /api/risk-factors` (optional helper to clear all factors)

Validation errors return:
```
{ "error": { "message": "...", "details": [{ "path": "...", "message": "..." }] } }
```

## Trade-offs
- No database to keep the scope minimal; data resets on restart.
- Minimal REST API and in-memory store for clarity and speed of setup.

## How to extend
- Add a database for persistence.
- Add authentication + shared factor templates.
- Add saved project evaluations and history.
