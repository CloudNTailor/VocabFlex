import { describe, expect, it, vi } from 'vitest';
import { barStages, createLoader, LoadState, LoadStep } from './loadSteps';

const step = (id: string, run: LoadStep['run'] = async () => {}, weight?: number): LoadStep => ({ id, label: id, weight, run });
const collect = () => {
  const states: LoadState[] = [];
  return { states, onChange: (s: LoadState) => void states.push(s) };
};

describe('createLoader', () => {
  it('runs steps one at a time, in order, and ends ready', async () => {
    const log: string[] = [];
    const slow = async (id: string) => {
      log.push(`start ${id}`);
      await new Promise((resolve) => setTimeout(resolve, 1));
      log.push(`end ${id}`);
    };
    const { states, onChange } = collect();
    await createLoader([step('a', () => slow('a')), step('b', () => slow('b'))], onChange).run();

    expect(log).toEqual(['start a', 'end a', 'start b', 'end b']);
    expect(states.at(-1)).toEqual({ status: 'ready', progress: 1 });
  });

  it('weighs step progress and never goes backwards', async () => {
    const { states, onChange } = collect();
    const download: LoadStep['run'] = async (report) => [0.5, 0.2, 2].forEach(report);
    await createLoader([step('a'), step('download', download, 3)], onChange).run();

    expect(states.map((s) => s.progress)).toEqual([0, 0.25, 0.625, 1, 1]);
    expect(states.map((s) => s.status === 'loading' && s.end)).toEqual([0.25, 1, 1, 1, false]);
    // Only steps that report are shown with a percentage.
    expect(states.map((s) => s.status === 'loading' && s.measured)).toEqual([false, false, true, true, false]);
  });

  it('stops at a failure and retries from the failed step only', async () => {
    const first = vi.fn(async () => {});
    const flaky = vi.fn(async () => {}).mockRejectedValueOnce(new Error('disk full'));
    const last = vi.fn(async () => {});
    const { states, onChange } = collect();
    const loader = createLoader([step('a', first), step('b', flaky), step('c', last)], onChange);

    await loader.run();
    expect(states.at(-1)).toMatchObject({ status: 'error', label: 'b', message: 'disk full' });
    expect(last).not.toHaveBeenCalled();

    await loader.run();
    expect(states.at(-1)?.status).toBe('ready');
    expect([first, flaky, last].map((f) => f.mock.calls.length)).toEqual([1, 2, 1]);
  });

  it('ignores a second run while one is in progress', async () => {
    const run = vi.fn(async () => {});
    const loader = createLoader([step('a', run)], () => {});
    await Promise.all([loader.run(), loader.run()]);
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe('barStages', () => {
  it('eases towards the end of the step without reaching it', () => {
    const targets = barStages(0.1, 0.1, 0.9).map((s) => s.to);
    expect(targets).toEqual([...targets].sort((a, b) => a - b));
    expect(targets[0]).toBeGreaterThan(0.1);
    expect(targets.at(-1)).toBeLessThan(0.9);
  });

  it('first catches up with real progress', () => {
    expect(barStages(0.2, 0.5, 0.9)[0].to).toBe(0.5);
  });

  it('never goes backwards, for example after a retry', () => {
    expect(barStages(0.6, 0.1, 0.9).every((s) => s.to >= 0.6)).toBe(true);
    expect(barStages(0.95, 0.1, 0.9)).toEqual([]);
  });
});
