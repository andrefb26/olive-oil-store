import { harvestStep } from "./harvest";
import { receptionStep } from "./reception";
import { extractionStep } from "./extraction";
import { bottlingStep } from "./bottling";

export { StepCopy } from "./step-shell";
export type { ProcessStep } from "./step-shell";

/** Production steps in order. Each step lives in its own file in this folder. */
export const processSteps = [
  harvestStep,
  receptionStep,
  extractionStep,
  bottlingStep,
];
