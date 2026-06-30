import MLR from "ml-regression-multivariate-linear";
import { DecisionTreeRegression } from "ml-cart";
import { RandomForestRegression } from "ml-random-forest";

import type { Dataset } from "./air-quality";

export interface TrainedModel {
  name: string;
  predict: (row: number[]) => number;
  /** Per-tree predictions for ensembles (used for confidence estimates). */
  ensemblePredict?: (row: number[]) => number[];
}

export interface ModelResult {
  name: string;
  r2: number;
  mae: number;
  mse: number;
  rmse: number;
}

export interface TrainingData {
  XTrain: number[][];
  yTrain: number[];
  XTest: number[][];
  yTest: number[];
  featureNames: string[];
  targetName: string;
  targetMean: number;
  targetStd: number;
}

export interface TrainingOutput {
  data: TrainingData;
  results: ModelResult[];
  models: Record<string, TrainedModel>;
  bestName: string;
  predictionsByModel: Record<string, number[]>;
  featureImportance: { feature: string; importance: number }[];
}

function r2Score(yTrue: number[], yPred: number[]): number {
  const mean = yTrue.reduce((a, b) => a + b, 0) / yTrue.length;
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < yTrue.length; i++) {
    ssRes += (yTrue[i] - yPred[i]) ** 2;
    ssTot += (yTrue[i] - mean) ** 2;
  }
  return ssTot === 0 ? 0 : 1 - ssRes / ssTot;
}

function mae(yTrue: number[], yPred: number[]): number {
  let s = 0;
  for (let i = 0; i < yTrue.length; i++) s += Math.abs(yTrue[i] - yPred[i]);
  return s / yTrue.length;
}

function mse(yTrue: number[], yPred: number[]): number {
  let s = 0;
  for (let i = 0; i < yTrue.length; i++) s += (yTrue[i] - yPred[i]) ** 2;
  return s / yTrue.length;
}

/** Deterministic shuffle (mulberry32). */
function shuffle<T>(arr: T[], seed = 42): T[] {
  const a = [...arr];
  let t = seed >>> 0;
  const rand = () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const MAX_TRAIN_ROWS = 2500;

/** Build feature/target matrices with row-wise NaN filtering. */
export function buildTrainingData(
  ds: Dataset,
  featureNames: string[],
  targetName: string,
): TrainingData | null {
  const X: number[][] = [];
  const y: number[] = [];
  for (const r of ds.rows) {
    const target = r[targetName];
    if (typeof target !== "number" || !Number.isFinite(target)) continue;
    const row: number[] = [];
    let ok = true;
    for (const f of featureNames) {
      const v = r[f];
      if (typeof v !== "number" || !Number.isFinite(v)) {
        ok = false;
        break;
      }
      row.push(v);
    }
    if (!ok) continue;
    X.push(row);
    y.push(target);
  }

  if (X.length < 10) return null;

  // Shuffle then split 80/20.
  const idx = shuffle([...X.keys()]);
  let order = idx;
  if (order.length > MAX_TRAIN_ROWS) order = order.slice(0, MAX_TRAIN_ROWS);
  const splitAt = Math.floor(order.length * 0.8);
  const trainIdx = order.slice(0, splitAt);
  const testIdx = order.slice(splitAt);

  const XTrain = trainIdx.map((i) => X[i]);
  const yTrain = trainIdx.map((i) => y[i]);
  const XTest = testIdx.map((i) => X[i]);
  const yTest = testIdx.map((i) => y[i]);

  const targetMean = y.reduce((a, b) => a + b, 0) / y.length;
  const targetStd = Math.sqrt(
    y.reduce((a, b) => a + (b - targetMean) ** 2, 0) / Math.max(1, y.length - 1),
  );

  return { XTrain, yTrain, XTest, yTest, featureNames, targetName, targetMean, targetStd };
}

export function trainModels(data: TrainingData): TrainingOutput {
  const { XTrain, yTrain, XTest } = data;
  const models: Record<string, TrainedModel> = {};
  const results: ModelResult[] = [];
  const predictionsByModel: Record<string, number[]> = {};

  // 1. Linear Regression
  try {
    const lr = new MLR(
      XTrain,
      yTrain.map((v) => [v]),
    );
    models["Linear Regression"] = {
      name: "Linear Regression",
      predict: (row) => lr.predict(row)[0],
    };
  } catch (e) {
    // skip
  }

  // 2. Decision Tree
  try {
    const dt = new DecisionTreeRegression({ maxDepth: 12, minNumSamples: 5 });
    dt.train(XTrain, yTrain);
    models["Decision Tree"] = {
      name: "Decision Tree",
      predict: (row) => dt.predict([row])[0],
    };
  } catch (e) {
    // skip
  }

  // 3. Random Forest
  try {
    const rf = new RandomForestRegression({
      nEstimators: 60,
      maxFeatures: 0.8,
      replacement: true,
      seed: 42,
      treeOptions: { maxDepth: 14, minNumSamples: 4 },
    });
    rf.train(XTrain, yTrain);
    models["Random Forest"] = {
      name: "Random Forest",
      predict: (row) => rf.predict([row])[0],
      ensemblePredict: (row) =>
        (rf.estimators ?? []).map((tree: { predict: (x: number[][]) => number[] }) =>
          tree.predict([row])[0],
        ),
    };
  } catch (e) {
    // skip
  }

  // 4. Gradient-boosted style ensemble (larger RF, faithful to original substitution)
  try {
    const gb = new RandomForestRegression({
      nEstimators: 120,
      maxFeatures: 1.0,
      replacement: true,
      seed: 7,
      treeOptions: { maxDepth: 10, minNumSamples: 6 },
    });
    gb.train(XTrain, yTrain);
    models["Gradient Boosting"] = {
      name: "Gradient Boosting",
      predict: (row) => gb.predict([row])[0],
      ensemblePredict: (row) =>
        (gb.estimators ?? []).map((tree: { predict: (x: number[][]) => number[] }) =>
          tree.predict([row])[0],
        ),
    };
  } catch (e) {
    // skip
  }

  for (const name of Object.keys(models)) {
    const m = models[name];
    const preds = XTest.map((row) => m.predict(row));
    predictionsByModel[name] = preds;
    const e = mse(data.yTest, preds);
    results.push({
      name,
      r2: r2Score(data.yTest, preds),
      mae: mae(data.yTest, preds),
      mse: e,
      rmse: Math.sqrt(e),
    });
  }

  results.sort((a, b) => b.r2 - a.r2);
  const bestName = results[0]?.name ?? "";

  const featureImportance = bestName
    ? permutationImportance(models[bestName], data)
    : [];

  return { data, results, models, bestName, predictionsByModel, featureImportance };
}

/** Model-agnostic permutation importance on the test set. */
function permutationImportance(
  model: TrainedModel,
  data: TrainingData,
): { feature: string; importance: number }[] {
  const { XTest, yTest, featureNames } = data;
  const basePred = XTest.map((row) => model.predict(row));
  const baseR2 = r2Score(yTest, basePred);

  const importances = featureNames.map((feature, fi) => {
    const col = XTest.map((row) => row[fi]);
    const shuffled = shuffle(col, 123 + fi);
    const permPred = XTest.map((row, ri) => {
      const r = [...row];
      r[fi] = shuffled[ri];
      return model.predict(r);
    });
    const permR2 = r2Score(yTest, permPred);
    return { feature, importance: Math.max(0, baseR2 - permR2) };
  });

  const total = importances.reduce((a, b) => a + b.importance, 0);
  const normalized = importances.map((d) => ({
    feature: d.feature,
    importance: total > 0 ? d.importance / total : 0,
  }));
  normalized.sort((a, b) => b.importance - a.importance);
  return normalized;
}

export function interpretR2(r2: number): string {
  if (r2 >= 0.9) return "Excellent";
  if (r2 >= 0.8) return "Very Good";
  if (r2 >= 0.7) return "Good";
  if (r2 >= 0.5) return "Fair";
  return "Poor";
}