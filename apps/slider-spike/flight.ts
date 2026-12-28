export interface FlightFrame {
  position: number;
  axisScale: number;
}

export interface Flight {
  target: number;
  duration: number;
  turns: number;
  recoveryScale?: (msAfterLanding: number) => number;
  sample: (progress: number) => FlightFrame;
}

export type Trajectory = (
  anchor: number,
  from: number,
  travel: number,
  precise?: boolean,
) => Flight;

const reflect = (value: number): number => 100 - Math.abs((((value % 200) + 200) % 200) - 100);

export const baseline: Trajectory = (anchor, from, travel): Flight => {
  const stretch = Math.abs(anchor - from);
  const distance = stretch + Math.abs(travel);
  const firstEdge = travel > 0 ? 100 - anchor : anchor;

  return {
    target: Math.round(reflect(anchor + travel)),
    duration: travel ? Math.max(500, Math.abs(travel) * 2.5) : 0,
    turns: Math.max(0, Math.ceil((Math.abs(travel) - firstEdge) / 100)),
    sample(progress): FlightFrame {
      const covered = distance * progress;
      const position =
        covered < stretch
          ? from + Math.sign(anchor - from) * covered
          : reflect(anchor + Math.sign(travel) * (covered - stretch));

      return { position, axisScale: 1 };
    },
  };
};

export { reflect };
