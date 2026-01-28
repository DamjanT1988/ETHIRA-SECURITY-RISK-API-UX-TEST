import express from "express";
import cors from "cors";
import { z } from "zod";

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;

app.use(cors());
app.use(express.json());

type RiskFactor = {
  id: string;
  name: string;
  weight: number;
};

type FactorValue = {
  factorId: string;
  value: number;
};

const riskFactors: RiskFactor[] = [];

const weightScale = { min: 1, max: 5 };
const valueScale = { min: 0, max: 10 };

const createRiskFactorSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  weight: z
    .number({ invalid_type_error: "Weight must be a number" })
    .min(weightScale.min, `Weight must be >= ${weightScale.min}`)
    .max(weightScale.max, `Weight must be <= ${weightScale.max}`)
});

const evaluateSchema = z.object({
  projectName: z.string().min(2, "Project name must be at least 2 characters"),
  factorValues: z
    .array(
      z.object({
        factorId: z.string().min(1, "factorId is required"),
        value: z
          .number({ invalid_type_error: "Value must be a number" })
          .min(valueScale.min, `Value must be >= ${valueScale.min}`)
          .max(valueScale.max, `Value must be <= ${valueScale.max}`)
      })
    )
    .min(1, "At least one factor value is required")
});

const sendValidationError = (res: express.Response, error: z.ZodError) => {
  const details = error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message
  }));
  return res.status(400).json({
    error: {
      message: "Validation failed",
      details
    }
  });
};

const generateId = () =>
  `rf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

app.get("/api/risk-factors", (_req, res) => {
  res.json({
    data: riskFactors,
    meta: {
      weightScale,
      valueScale,
      normalization: "weights_normalized"
    }
  });
});

app.post("/api/risk-factors", (req, res) => {
  const parsed = createRiskFactorSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendValidationError(res, parsed.error);
  }

  const { name, weight } = parsed.data;
  const duplicate = riskFactors.find(
    (factor) => factor.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    return res.status(400).json({
      error: {
        message: "Validation failed",
        details: [{ path: "name", message: "Name must be unique" }]
      }
    });
  }

  const newFactor = { id: generateId(), name, weight };
  riskFactors.push(newFactor);

  res.status(201).json({ data: newFactor });
});

app.post("/api/evaluate", (req, res) => {
  const parsed = evaluateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendValidationError(res, parsed.error);
  }

  if (riskFactors.length === 0) {
    return res.status(400).json({
      error: {
        message: "No risk factors defined",
        details: []
      }
    });
  }

  const { projectName, factorValues } = parsed.data;
  const factorValueMap = new Map(
    factorValues.map((item) => [item.factorId, item.value])
  );

  const missingFactors = riskFactors.filter(
    (factor) => !factorValueMap.has(factor.id)
  );
  if (missingFactors.length > 0) {
    return res.status(400).json({
      error: {
        message: "Missing values for some factors",
        details: missingFactors.map((factor) => ({
          path: `factorValues.${factor.id}`,
          message: `Missing value for ${factor.name}`
        }))
      }
    });
  }

  const sumWeights = riskFactors.reduce((sum, factor) => sum + factor.weight, 0);
  const maxRaw = valueScale.max * sumWeights;

  const totalRaw = riskFactors.reduce((sum, factor) => {
    const value = factorValueMap.get(factor.id) ?? 0;
    return sum + value * factor.weight;
  }, 0);

  const totalScore =
    maxRaw === 0 ? 0 : Number(((totalRaw / maxRaw) * 100).toFixed(2));

  const factors = riskFactors.map((factor) => {
    const value = factorValueMap.get(factor.id) ?? 0;
    const normalizedWeight = sumWeights === 0 ? 0 : factor.weight / sumWeights;
    const rawContribution = value * factor.weight;
    const normalizedContribution =
      maxRaw === 0 ? 0 : (rawContribution / maxRaw) * 100;
    const percentOfTotal =
      totalRaw === 0 ? 0 : (rawContribution / totalRaw) * 100;

    return {
      factorId: factor.id,
      factorName: factor.name,
      weight: factor.weight,
      normalizedWeight: Number(normalizedWeight.toFixed(4)),
      value,
      rawContribution: Number(rawContribution.toFixed(2)),
      normalizedContribution: Number(normalizedContribution.toFixed(2)),
      percentOfTotal: Number(percentOfTotal.toFixed(2))
    };
  });

  res.json({
    data: {
      projectName,
      totalScore,
      totalRaw: Number(totalRaw.toFixed(2)),
      maxRaw,
      normalization: {
        weightScale,
        valueScale,
        formula:
          "totalScore = (sum(value * weight) / (valueMax * sumWeights)) * 100"
      },
      factors
    }
  });
});

app.delete("/api/risk-factors", (_req, res) => {
  riskFactors.splice(0, riskFactors.length);
  res.json({ data: { cleared: true } });
});

app.use((_req, res) => {
  res.status(404).json({
    error: {
      message: "Not found",
      details: []
    }
  });
});

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
