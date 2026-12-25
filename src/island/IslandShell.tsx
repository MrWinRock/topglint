import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { containsPointer, FLOAT_GAP, type Box, type ShellTarget } from "./geometry";
import { bodyPath, SIDE_PAD, silhouetteWidth } from "./shell";
import { DURATIONS, slowed, SPRINGS, type Spring } from "./springs";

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

/**
 * Resize from the current bounds without inheriting spring velocity when a
 * hover or rapid tab switch interrupts a transition. The clip follows the same values.
 */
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
  useEffect(() => {
    const spring = (s: Spring, zeroVelocity = false) =>
      reducedMotion
        ? { type: "tween" as const, duration: 0.1, ease: "easeOut" as const }
        : { ...slowed(s, timeScale), ...(zeroVelocity ? { velocity: 0 } : {}) };
    const tween = (seconds: number) => ({
      duration: (reducedMotion ? 0.08 : seconds) * timeScale,
      ease: "easeOut" as const,
    });
    // Zero initial velocity on retargeting lets critically damped springs reverse
    // cleanly on rapid hover or tab switches without inheriting opposing momentum.
    const resize = spring(SPRINGS.shell, true);
    animate(width, tw, resize);
    animate(height, th, resize);
    animate(topRadius, ttr, resize);
    animate(bottomRadius, tbr, resize);
    animate(y, ty, spring(SPRINGS.y));
    animate(fill, tfill, tween(DURATIONS.fill));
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
