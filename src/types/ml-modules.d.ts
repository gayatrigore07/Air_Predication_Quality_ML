declare module "ml-cart" {
  export interface DecisionTreeOptions {
    maxDepth?: number;
    minNumSamples?: number;
    gainFunction?: string;
    [key: string]: unknown;
  }
  export class DecisionTreeRegression {
    constructor(options?: DecisionTreeOptions);
    train(X: number[][], y: number[]): void;
    predict(X: number[][]): number[];
  }
  export class DecisionTreeClassifier {
    constructor(options?: DecisionTreeOptions);
    train(X: number[][], y: number[]): void;
    predict(X: number[][]): number[];
  }
}

declare module "ml-random-forest" {
  export interface RandomForestOptions {
    nEstimators?: number;
    maxFeatures?: number;
    replacement?: boolean;
    seed?: number;
    treeOptions?: { maxDepth?: number; minNumSamples?: number; [key: string]: unknown };
    [key: string]: unknown;
  }
  export class RandomForestRegression {
    constructor(options?: RandomForestOptions);
    train(X: number[][], y: number[]): void;
    predict(X: number[][]): number[];
    estimators?: { predict: (x: number[][]) => number[] }[];
  }
  export class RandomForestClassifier {
    constructor(options?: RandomForestOptions);
    train(X: number[][], y: number[]): void;
    predict(X: number[][]): number[];
  }
}

declare module "ml-regression-multivariate-linear" {
  export default class MultivariateLinearRegression {
    constructor(X: number[][], y: number[][], options?: { intercept?: boolean });
    predict(x: number[]): number[];
    predict(x: number[][]): number[][];
    weights: number[][];
  }
}