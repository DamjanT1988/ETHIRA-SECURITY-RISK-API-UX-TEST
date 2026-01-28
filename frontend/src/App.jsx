import { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

const emptyResult = {
  projectName: "",
  totalScore: 0,
  factors: [],
  totalRaw: 0,
  maxRaw: 0,
  normalization: null
};

export default function App() {
  const [factors, setFactors] = useState([]);
  const [meta, setMeta] = useState({
    weightScale: { min: 1, max: 5 },
    valueScale: { min: 0, max: 10 },
    normalization: "weights_normalized"
  });
  const [factorName, setFactorName] = useState("");
  const [factorWeight, setFactorWeight] = useState("3");
  const [projectName, setProjectName] = useState("");
  const [factorValues, setFactorValues] = useState({});
  const [result, setResult] = useState(null);
  const [errorSummary, setErrorSummary] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const totalWeight = useMemo(
    () => factors.reduce((sum, factor) => sum + factor.weight, 0),
    [factors]
  );

  const fetchFactors = async () => {
    const response = await fetch(`${API_URL}/api/risk-factors`);
    const payload = await response.json();
    setFactors(payload.data || []);
    if (payload.meta) {
      setMeta(payload.meta);
    }
  };

  useEffect(() => {
    fetchFactors().catch(() => {
      setErrorSummary("Unable to load risk factors. Is the backend running?");
    });
  }, []);

  useEffect(() => {
    const values = {};
    factors.forEach((factor) => {
      values[factor.id] = factorValues[factor.id] ?? "";
    });
    setFactorValues(values);
  }, [factors]);

  const handleAddFactor = async (event) => {
    event.preventDefault();
    setErrorSummary("");
    setFieldErrors({});

    const weightNumber = Number(factorWeight);

    try {
      const response = await fetch(`${API_URL}/api/risk-factors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: factorName.trim(),
          weight: weightNumber
        })
      });

      const payload = await response.json();
      if (!response.ok) {
        handleErrorResponse(payload);
        return;
      }

      setFactorName("");
      setFactorWeight("3");
      await fetchFactors();
    } catch (error) {
      setErrorSummary("Unable to add factor. Please try again.");
    }
  };

  const handleEvaluate = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErrorSummary("");
    setFieldErrors({});

    try {
      const values = Object.entries(factorValues).map(([factorId, value]) => ({
        factorId,
        value: value === "" ? "" : Number(value)
      }));

      const response = await fetch(`${API_URL}/api/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: projectName.trim(),
          factorValues: values
        })
      });

      const payload = await response.json();
      if (!response.ok) {
        handleErrorResponse(payload);
        return;
      }

      setResult(payload.data || emptyResult);
    } catch (error) {
      setErrorSummary("Unable to evaluate project. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleErrorResponse = (payload) => {
    if (payload?.error?.message) {
      setErrorSummary(payload.error.message);
    } else {
      setErrorSummary("Something went wrong. Please check your inputs.");
    }

    if (payload?.error?.details) {
      const nextErrors = {};
      payload.error.details.forEach((detail) => {
        if (detail?.path) {
          nextErrors[detail.path] = detail.message;
        }
      });
      setFieldErrors(nextErrors);
    }
  };

  const handleResetEvaluation = () => {
    setProjectName("");
    setResult(null);
    setErrorSummary("");
    setFieldErrors({});
    const resetValues = {};
    factors.forEach((factor) => {
      resetValues[factor.id] = "";
    });
    setFactorValues(resetValues);
  };

  const handleClearFactors = async () => {
    setErrorSummary("");
    setFieldErrors({});
    try {
      const response = await fetch(`${API_URL}/api/risk-factors`, {
        method: "DELETE"
      });
      if (!response.ok) {
        setErrorSummary("Unable to clear factors. Please try again.");
        return;
      }
      setResult(null);
      await fetchFactors();
    } catch (error) {
      setErrorSummary("Unable to clear factors. Please try again.");
    }
  };

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="eyebrow">OSS risk scoring</p>
          <h1>Open-source project risk score</h1>
          <p className="subtitle">
            Define the factors, weight them, score a project, and see the exact
            math behind the result.
          </p>
        </div>
      </header>

      {errorSummary ? (
        <div className="alert" role="alert">
          {errorSummary}
        </div>
      ) : null}

      <main className="layout">
        <section className="card" aria-labelledby="risk-factors-title">
          <div className="card-header">
            <h2 id="risk-factors-title">A) Risk factors</h2>
            <p className="muted">
              Weights use a {meta.weightScale.min}–{meta.weightScale.max} scale
              and are normalized to sum to 1.0 for scoring.
            </p>
          </div>

          <div className="list">
            {factors.length === 0 ? (
              <p className="muted">No factors yet. Add your first factor.</p>
            ) : (
              <ul>
                {factors.map((factor) => (
                  <li key={factor.id}>
                    <span>{factor.name}</span>
                    <span className="badge">Weight {factor.weight}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="summary-row">
            <span>Total weight</span>
            <strong>{totalWeight}</strong>
          </div>

          <form className="form" onSubmit={handleAddFactor}>
            <div className="field">
              <label htmlFor="factor-name">Factor name</label>
              <input
                id="factor-name"
                value={factorName}
                onChange={(event) => setFactorName(event.target.value)}
                placeholder="e.g., Maintainer activity"
                required
              />
              {fieldErrors.name ? (
                <span className="field-error">{fieldErrors.name}</span>
              ) : null}
            </div>
            <div className="field">
              <label htmlFor="factor-weight">
                Weight ({meta.weightScale.min}–{meta.weightScale.max})
              </label>
              <input
                id="factor-weight"
                type="number"
                min={meta.weightScale.min}
                max={meta.weightScale.max}
                step="1"
                value={factorWeight}
                onChange={(event) => setFactorWeight(event.target.value)}
                required
              />
              {fieldErrors.weight ? (
                <span className="field-error">{fieldErrors.weight}</span>
              ) : null}
            </div>
            <button type="submit" className="button">
              Add factor
            </button>
          </form>

          <button
            type="button"
            className="button ghost"
            onClick={handleClearFactors}
            disabled={factors.length === 0}
          >
            Clear all factors
          </button>
        </section>

        <section className="card" aria-labelledby="evaluate-title">
          <div className="card-header">
            <h2 id="evaluate-title">B) Evaluate project</h2>
            <p className="muted">
              Score each factor on a {meta.valueScale.min}–{meta.valueScale.max}
              scale. Higher = higher risk.
            </p>
          </div>

          <form className="form" onSubmit={handleEvaluate}>
            <div className="field">
              <label htmlFor="project-name">Project name</label>
              <input
                id="project-name"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="e.g., Example OSS project"
                required
              />
              {fieldErrors.projectName ? (
                <span className="field-error">{fieldErrors.projectName}</span>
              ) : null}
            </div>

            {factors.length === 0 ? (
              <p className="muted">Add factors to evaluate a project.</p>
            ) : (
              <div className="factor-grid">
                {factors.map((factor) => (
                  <div className="field" key={factor.id}>
                    <label htmlFor={`value-${factor.id}`}>
                      {factor.name} value
                    </label>
                    <input
                      id={`value-${factor.id}`}
                      type="number"
                      min={meta.valueScale.min}
                      max={meta.valueScale.max}
                      step="1"
                      value={factorValues[factor.id] ?? ""}
                      onChange={(event) =>
                        setFactorValues((prev) => ({
                          ...prev,
                          [factor.id]: event.target.value
                        }))
                      }
                      required
                    />
                    <span className="helper">
                      {meta.valueScale.min} = low risk,{" "}
                      {meta.valueScale.max} = high risk
                    </span>
                    {fieldErrors[`factorValues.${factor.id}`] ? (
                      <span className="field-error">
                        {fieldErrors[`factorValues.${factor.id}`]}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              className="button"
              disabled={factors.length === 0 || loading}
            >
              {loading ? "Calculating..." : "Calculate score"}
            </button>
            <button
              type="button"
              className="button ghost"
              onClick={handleResetEvaluation}
            >
              Reset evaluation
            </button>
          </form>
        </section>

        <section className="card" aria-labelledby="results-title">
          <div className="card-header">
            <h2 id="results-title">C) Results</h2>
            <p className="muted">
              Total risk score is normalized to a 0–100 scale for clarity.
            </p>
          </div>

          {!result ? (
            <p className="muted">Run an evaluation to see results.</p>
          ) : (
            <div className="results">
              <div className="score-card">
                <span>Total risk score</span>
                <strong>{result.totalScore}</strong>
              </div>

              <p className="formula">
                Formula: totalScore = (sum(value × weight) / (valueMax ×
                sumWeights)) × 100
              </p>

              <table>
                <thead>
                  <tr>
                    <th>Factor</th>
                    <th>Weight</th>
                    <th>Value</th>
                    <th>Contribution</th>
                    <th>% of total</th>
                  </tr>
                </thead>
                <tbody>
                  {result.factors.map((factor) => (
                    <tr key={factor.factorId}>
                      <td>{factor.factorName}</td>
                      <td>{factor.weight}</td>
                      <td>{factor.value}</td>
                      <td>{factor.normalizedContribution}</td>
                      <td>{factor.percentOfTotal}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <details>
                <summary>Calculation details</summary>
                <div className="details-grid">
                  {result.factors.map((factor) => (
                    <div key={factor.factorId} className="details-row">
                      <div>
                        <strong>{factor.factorName}</strong>
                        <p className="muted">
                          normalized weight = {factor.normalizedWeight}
                        </p>
                      </div>
                      <div>
                        ({factor.value} × {factor.normalizedWeight}) × 100 ={" "}
                        {factor.normalizedContribution}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
