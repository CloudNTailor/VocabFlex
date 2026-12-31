/**
 * App start-up as a list of async steps. A new step (say, downloading an online
 * word database) is one more entry, with progress and retry handled here.
 */
export interface LoadStep {
  id: string;
  /** Shown under the progress bar while the step runs. */
  label: string;
  /** Share of the progress bar, relative to the other steps. Defaults to 1. */
  weight?: number;
  /** Rejects to show the error screen; `report` takes 0 to 1 within this step. */
  run: (report: (fraction: number) => void) => Promise<void>;
}

export type LoadState =
  /**
   * `end`: where the bar will be once the current step finishes.
   * `measured`: the current step reports progress, so a percentage means something.
   */
  | { status: 'loading'; progress: number; end: number; label: string; measured: boolean }
  | { status: 'error'; progress: number; label: string; message: string }
  | { status: 'ready'; progress: 1 };

export const INITIAL_LOAD_STATE: LoadState = { status: 'loading', progress: 0, end: 0, label: '', measured: false };

/**
 * Runs the steps in order. After a failure, calling `run` again retries from the
 * failed step; finished steps are not repeated.
 */
export function createLoader(steps: LoadStep[], onChange: (state: LoadState) => void) {
  const weights = steps.map((s) => s.weight ?? 1);
  const total = weights.reduce((sum, w) => sum + w, 0);
  let completed = 0;
  let running = false;

  return {
    async run(): Promise<void> {
      if (running) return;
      running = true;
      while (completed < steps.length) {
        const step = steps[completed];
        const before = weights.slice(0, completed).reduce((sum, w) => sum + w, 0);
        const end = (before + weights[completed]) / total;
        let progress = before / total;
        let settled = false;
        const report = (fraction: number) => {
          // Late reports from a finished step, or going backwards, are ignored.
          const next = (before + Math.max(0, Math.min(1, fraction)) * weights[completed]) / total;
          if (settled || !(next > progress)) return;
          progress = next;
          onChange({ status: 'loading', progress, end, label: step.label, measured: true });
        };
        onChange({ status: 'loading', progress, end, label: step.label, measured: false });
        try {
          await step.run(report);
        } catch (error) {
          settled = true;
          running = false;
          const message = error instanceof Error ? error.message : String(error);
          onChange({ status: 'error', progress, label: step.label, message });
          return;
        }
        settled = true;
        completed++;
      }
      running = false;
      onChange({ status: 'ready', progress: 1 });
    },
  };
}

export interface BarStage {
  to: number;
  duration: number;
}

/**
 * How the bar moves from `from` while a step runs: up to the known progress,
 * then ever more slowly towards the step's end, which it never reaches until the
 * step is done. The bar never goes backwards.
 */
export function barStages(from: number, progress: number, end: number): BarStage[] {
  const floor = Math.max(from, progress);
  const span = Math.max(0, end - floor);
  const stages: BarStage[] = progress > from ? [{ to: progress, duration: 250 }] : [];
  if (span > 0) {
    // Each stage is slower than the one before, with no standstill between them.
    stages.push(
      { to: floor + span * 0.6, duration: 2500 },
      { to: floor + span * 0.8, duration: 6000 },
      { to: floor + span * 0.97, duration: 45000 },
    );
  }
  return stages;
}
