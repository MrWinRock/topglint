import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { containsPointer, FLOAT_GAP, type Box, type ShellTarget } from "./geometry";
import { bodyPath, SIDE_PAD, silhouetteWidth } from "./shell";
import { shellTransition } from "./springs";

interface IslandShellProps {
  /** Where the shell is heading. A new target can interrupt an animation. */
  target: ShellTarget;
  /** Shape at mount, before moving toward `target`. */
  initial: ShellTarget;
  /** 1 = normal speed; 4 = four times slower (debug). */
  timeScale: number;
  reducedMotion: boolean;
  hoverBox?: Box | null;
  onPointerEnter(): void;
  onPointerLeave(): void;
  onPress(): void;
  children?: ReactNode;
}

/** Retarget from the displayed bounds, with no momentum from the previous resize. */
export function IslandShell({
  target,
  initial,
  timeScale,
  reducedMotion,
  hoverBox,
  onPointerEnter,
  onPointerLeave,
  onPress,
  children,
}: IslandShellProps) {
  const width = useMotionValue(initial.width);
  const height = useMotionValue(initial.height);
  const topRadius = useMotionValue(initial.topRadius);
  const bottomRadius = useMotionValue(initial.bottomRadius);
  const fill = useMotionValue(initial.fill);
  const y = useMotionValue(initial.y);

  const { width: tw, height: th, topRadius: ttr, bottomRadius: tbr, fill: tfill, y: ty } = target;
  useLayoutEffect(() => {
    const values = [width, height, topRadius, bottomRadius, fill, y];
    const from = values.map(value => value.get());
    const to = [tw, th, ttr, tbr, tfill, ty];
    if (to.every((end, i) => end === from[i])) return;
    if (reducedMotion) {
      values.forEach((value, i) => value.set(to[i]));
      return;
    }
    const distance = Math.hypot(tw - from[0], th - from[1]);
    const closing = th < from[1] || (th === from[1] && tw < from[0]);
    const animation = animate(0, 1, {
      ...shellTransition(closing, reducedMotion, timeScale, distance),
      onUpdate(progress) {
        values.forEach((value, i) => value.set(from[i] + (to[i] - from[i]) * progress));
      },
    });
    return () => animation.stop();
  }, [tw, th, ttr, tbr, tfill, ty, timeScale, reducedMotion, width, height, topRadius, bottomRadius, fill, y]);

  // A shrinking shell can receive enter before the pointer reaches the compact notch.
  const pendingEnter = useRef(false);
  function tryEnter(event: PointerEvent) {
    const { clientX: x, clientY: y } = event;
    pendingEnter.current = hoverBox !== undefined && !containsPointer(hoverBox, x, y);
    if (!pendingEnter.current) onPointerEnter();
  }

  const total = useTransform(width, silhouetteWidth);
  const body = useTransform([width, height, topRadius, bottomRadius], ([w, h, t, b]: number[]) =>
    bodyPath({ width: w, height: h, topRadius: t, bottomRadius: b }),
  );

  return (
    <motion.div
      className="island"
      style={{ width: total, height, y }}
      onPointerEnter={tryEnter}
      onPointerMove={(event) => {
        if (pendingEnter.current) tryEnter(event);
      }}
      onPointerLeave={onPointerLeave}
      onClick={onPress}
    >
      {/* Preserve the screen-edge hover target above the floating shell. */}
      <div aria-hidden="true" style={{ position: "absolute", bottom: "100%", width: "100%", height: FLOAT_GAP }} />
      <svg className="island-svg" aria-hidden="true">
        <motion.g style={{ opacity: fill }}>
          <motion.path d={body} />
        </motion.g>
      </svg>
      <motion.div
        className="island-clip"
        style={{
          left: SIDE_PAD,
          width,
          height,
          borderTopLeftRadius: topRadius,
          borderTopRightRadius: topRadius,
          borderBottomLeftRadius: bottomRadius,
          borderBottomRightRadius: bottomRadius,
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
