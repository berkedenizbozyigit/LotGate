// Which verification run is on screen. Runs are ordered newest first; the
// newest one is the shipment's current result, and only it can lead to an
// action. Anything else is history.
export type RunSelection<Run> = {
  run: Run;
  isCurrent: boolean;
  // The run this one replaced, when there is one.
  previous: Run | null;
};

export function selectRun<Run extends { id: string }>(
  runsNewestFirst: readonly Run[],
  selectedId: string | null,
): RunSelection<Run> | null {
  if (runsNewestFirst.length === 0) return null;
  // An unknown id falls back to the current run rather than showing nothing.
  const found = runsNewestFirst.findIndex((run) => run.id === selectedId);
  const index = found === -1 ? 0 : found;
  return {
    run: runsNewestFirst[index],
    isCurrent: index === 0,
    previous: runsNewestFirst[index + 1] ?? null,
  };
}
