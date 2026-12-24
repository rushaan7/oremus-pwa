"use client";

import type { ChapletPlan, ChapletStep } from "@/lib/rosary/engine";
import { cn } from "@/lib/utils/cn";

interface BeadPosition {
  step: ChapletStep;
  cx: number;
  cy: number;
  r: number;
  hitR: number;
  shape: "cross" | "circle" | "diamond";
}

interface BeadRingSVGProps {
  plan: ChapletPlan;
  currentIndex: number;
  onSelectStep: (index: number) => void;
  onSelectGroup: (groupNumber: number) => void;
  className?: string;
}

function computeBeadLayout(steps: readonly ChapletStep[]): BeadPosition[] {
  const opening = steps.filter((s) => s.section === "opening");
  const groupSteps = steps.filter((s) => s.section === "group");
  const closing = steps.filter((s) => s.section === "closing");

  const positions: BeadPosition[] = [];
  const centerX = 160;
  const ringCenterY = 126;
  const ringRadius = 102;

  // Opening pendant: spans vertically below the medal (y = 324 -> 244)
  if (opening.length > 0) {
    const startY = 322;
    const endY = 248;
    const denom = Math.max(1, opening.length - 1);
    opening.forEach((step, idx) => {
      const cy =
        opening.length === 1 ? 286 : startY - (idx / denom) * (startY - endY);
      const isCross = step.beadKind === "cross" && idx === 0;
      positions.push({
        step,
        cx: centerX,
        cy,
        r: isCross ? 7.5 : step.beadKind === "large" ? 5.2 : 3.8,
        hitR: 11,
        shape: isCross ? "cross" : "circle",
      });
    });
  }

  // Main ring: clockwise from just left of bottom medal (104 deg) to just right (436 deg)
  if (groupSteps.length > 0) {
    const startDeg = 104;
    const sweepDeg = 332;
    const denom = Math.max(1, groupSteps.length - 1);
    groupSteps.forEach((step, idx) => {
      const angleDeg = startDeg + (idx / denom) * sweepDeg;
      const rad = (angleDeg * Math.PI) / 180;
      // Round: trig precision differs between server (V8) and WebKit,
      // which otherwise hydration-mismatches cx/cy attributes (React #418).
      const cx = Math.round((centerX + ringRadius * Math.cos(rad)) * 1000) / 1000;
      const cy = Math.round((ringCenterY + ringRadius * Math.sin(rad)) * 1000) / 1000;

      const isAnnouncement = step.beadKind === "announcement";
      const isLarge = step.beadKind === "large";

      positions.push({
        step,
        cx,
        cy,
        r: isLarge ? 5.6 : isAnnouncement ? 4.1 : step.beadKind === "small" ? 3.5 : 2.8,
        hitR: 9,
        shape: isAnnouncement ? "diamond" : "circle",
      });
    });
  }

  // Closing beads: arranged horizontally along the medal anchor bar (y = 228)
  if (closing.length > 0) {
    const span = Math.min(76, Math.max(24, (closing.length - 1) * 15));
    const startX = centerX - span / 2;
    const denom = Math.max(1, closing.length - 1);
    closing.forEach((step, idx) => {
      const cx = closing.length === 1 ? centerX : startX + (idx / denom) * span;
      positions.push({
        step,
        cx,
        cy: 229,
        r: 4.2,
        hitR: 10,
        shape: "circle",
      });
    });
  }

  return positions;
}

/**
 * Minimalist Sacred Editorial chaplet bead ring SVG.
 * Shows completed, active, and remaining steps with click-to-jump and decade quick selectors.
 */
export function BeadRingSVG({
  plan,
  currentIndex,
  onSelectStep,
  onSelectGroup,
  className,
}: BeadRingSVGProps) {
  const positions = computeBeadLayout(plan.steps);
  const currentStep = plan.steps[currentIndex];

  const groupNumbers = Array.from(
    { length: plan.groupCount },
    (_, i) => i + 1,
  );

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <svg
        viewBox="0 0 320 340"
        role="group"
        aria-label={`${plan.title.en} chaplet progress ring: step ${currentIndex + 1} of ${plan.totalSteps}`}
        className="h-auto w-full max-w-[280px] select-none sm:max-w-[300px]"
      >
        {/* Main chaplet ring hairline */}
        <circle
          cx={160}
          cy={126}
          r={102}
          fill="none"
          stroke="var(--border-hairline)"
          strokeWidth={1.25}
        />

        {/* Progress arc */}
        <circle cx={160} cy={126} r={102} fill="none" stroke="var(--liturgical-active)" strokeWidth={2}
          strokeLinecap="round" transform="rotate(-90 160 126)"
          strokeDasharray={2 * Math.PI * 102}
          strokeDashoffset={2 * Math.PI * 102 * (1 - (plan.totalSteps > 1 ? currentIndex / (plan.totalSteps - 1) : 0))}
          style={{ transition: "stroke-dashoffset 320ms var(--ease-calm)" }} />
        {/* Pendant stem hairline */}
        <line
          x1={160}
          y1={229}
          x2={160}
          y2={324}
          stroke="var(--border-hairline)"
          strokeWidth={1.25}
        />

        {/* Centerpiece medal outline */}
        <circle
          cx={160}
          cy={229}
          r={10}
          fill="var(--bg-card)"
          stroke="var(--border-hairline)"
          strokeWidth={1.25}
        />

        {/* Interactive beads */}
        {positions.map((pos) => {
          const isCompleted = pos.step.index < currentIndex;
          const isActive = pos.step.index === currentIndex;

          const fillColor = isActive
            ? "var(--rubric)"
            : isCompleted
              ? "var(--liturgical-active)"
              : "var(--bg-page)";

          const strokeColor = isActive
            ? "var(--rubric)"
            : isCompleted
              ? "var(--liturgical-active)"
              : pos.step.beadKind === "large" || pos.step.beadKind === "cross"
                ? "var(--ink-secondary)"
                : "var(--border-hairline)";

          return (
            <g
              key={pos.step.id}
              role="button"
              tabIndex={0}
              aria-label={`Jump to step ${pos.step.index + 1}: ${pos.step.roleTitle.en}`}
              aria-pressed={isActive}
              onClick={() => onSelectStep(pos.step.index)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectStep(pos.step.index);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              {/* Active outer hairline ring */}
              {isActive ? (
                <circle
                  cx={pos.cx}
                  cy={pos.cy}
                  r={pos.r + 4.2}
                  fill="none"
                  stroke="var(--rubric)"
                  strokeWidth={1.3}
                  className="oremus-halo"
                  style={{ transformBox: "fill-box", transformOrigin: "center" }}
                />
              ) : null}

              {pos.shape === "cross" ? (
                <g>
                  <line
                    x1={pos.cx}
                    y1={pos.cy - 8}
                    x2={pos.cx}
                    y2={pos.cy + 8}
                    stroke={strokeColor}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                  <line
                    x1={pos.cx - 5.5}
                    y1={pos.cy - 2.5}
                    x2={pos.cx + 5.5}
                    y2={pos.cy - 2.5}
                    stroke={strokeColor}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </g>
              ) : pos.shape === "diamond" ? (
                <polygon
                  points={`${pos.cx},${pos.cy - pos.r} ${pos.cx + pos.r},${pos.cy} ${pos.cx},${pos.cy + pos.r} ${pos.cx - pos.r},${pos.cy}`}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={1.25}
                />
              ) : (
                <circle
                  cx={pos.cx}
                  cy={pos.cy}
                  r={pos.r}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={1.25}
                />
              )}

              {/* Generous invisible hit area for accurate touch/click */}
              <circle
                cx={pos.cx}
                cy={pos.cy}
                r={pos.hitR}
                fill="transparent"
              />
            </g>
          );
        })}

        {/* Center ring summary readout */}
        <text
          x={160}
          y={114}
          textAnchor="middle"
          fill="var(--ink-secondary)"
          fontSize="10"
          letterSpacing="1.6"
          className="uppercase"
        >
          {currentStep?.section === "opening"
            ? "Opening"
            : currentStep?.section === "closing"
              ? "Closing"
              : plan.chapletId === "seven-sorrows"
                ? `Sorrow ${currentStep?.groupNumber ?? 1}`
                : `Decade ${currentStep?.groupNumber ?? 1}`}
        </text>
        <text
          x={160}
          y={140}
          textAnchor="middle"
          fill="var(--ink-primary)"
          fontSize="22"
          fontFamily="var(--font-eb-garamond), Georgia, serif"
          className="tabular-nums"
        >
          {currentStep?.beadInGroup != null && currentStep.groupBeadTotal != null
            ? `${currentStep.beadInGroup} / ${currentStep.groupBeadTotal}`
            : `${currentIndex + 1} / ${plan.totalSteps}`}
        </text>
      </svg>

      {/* Thumb-friendly decade/sorrow jump buttons */}
      <div
        role="group"
        aria-label={
          plan.chapletId === "seven-sorrows"
            ? "Jump to sorrow"
            : "Jump to decade"
        }
        className="flex flex-wrap items-center justify-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => onSelectStep(0)}
          className={cn(
            "min-h-[38px] cursor-pointer rounded-md border px-2.5 text-xs tabular-nums transition-colors",
            currentStep?.section === "opening"
              ? "border-liturgical bg-page font-medium text-ink"
              : "border-hairline bg-card text-muted hover:text-ink",
          )}
        >
          Open
        </button>

        {groupNumbers.map((num) => {
          const isCurrentGroup = currentStep?.groupNumber === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => onSelectGroup(num)}
              aria-label={`Jump to ${plan.chapletId === "seven-sorrows" ? "Sorrow" : "Decade"} ${num}`}
              aria-current={isCurrentGroup ? "step" : undefined}
              className={cn(
                "min-h-[38px] min-w-[38px] cursor-pointer rounded-md border px-2 text-xs tabular-nums transition-colors",
                isCurrentGroup
                  ? "border-liturgical bg-page font-medium text-ink"
                  : "border-hairline bg-card text-muted hover:text-ink",
              )}
            >
              {num}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            const firstClosing = plan.steps.find((s) => s.section === "closing");
            if (firstClosing) onSelectStep(firstClosing.index);
          }}
          className={cn(
            "min-h-[38px] cursor-pointer rounded-md border px-2.5 text-xs tabular-nums transition-colors",
            currentStep?.section === "closing"
              ? "border-liturgical bg-page font-medium text-ink"
              : "border-hairline bg-card text-muted hover:text-ink",
          )}
        >
          Close
        </button>
      </div>
    </div>
  );
}
