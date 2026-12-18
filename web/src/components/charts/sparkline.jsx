"use client";;
import {
  AnimatePresence,
  animate as animateValue,
  domAnimation,
  LazyMotion,
  m,
  useReducedMotion,
  useSpring,
} from "motion/react";
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { DEFAULT_ANIMATION_EASING } from "./animation";
import { chartCssVars } from "./chart-context";
import {
  buildSparklineAreaPath,
  buildSparklineBarSegment,
  buildSparklineBarsPath,
  buildSparklineLinePath,
  computeSparklineDomain,
  computeSparklineLayout,
  describeSparkline,
  interpolateSparklineLayout,
  resolveSparklinePadding,
  resolveSparklineValues,
  sparklineBarWidth,
  sparklineIndexAtX,
} from "./sparkline-geometry";

export const DEFAULT_SPARKLINE_ANIMATION_DURATION_MS = 900;
/** Matches the main charts' data-change tween (`DEFAULT_Y_DOMAIN_TWEEN_MS`). */
export const DEFAULT_SPARKLINE_DATA_TRANSITION_MS = 500;
const DATA_TRANSITION_EASE = [0.85, 0, 0.15, 1];
/** Same as the main charts' `SeriesHoverDim` / `HighlightSegment`. */
const HOVER_FADE = "opacity 400ms ease-in-out";
const HIGHLIGHT_SPRING = { stiffness: 180, damping: 28 };
const DEFAULT_SPARKLINE_HEIGHT = 32;
const REDUCED_MOTION_FADE_MS = 200;

/**
 * Same feel as the main charts' tooltip crosshair (`tooltipSpring`). Inlined
 * so the sparkline install doesn't pull in the tooltip.
 */
export const DEFAULT_SPARKLINE_HOVER_SPRING = {
  stiffness: 300,
  damping: 30,
};

let sharedObserver = null;
const sizeListeners = new WeakMap();

function observeWidth(element, listener) {
  if (typeof ResizeObserver === "undefined") {
    listener(element.getBoundingClientRect().width);
    return () => undefined;
  }
  sharedObserver ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      sizeListeners.get(entry.target)?.(entry.contentRect.width);
    }
  });
  sizeListeners.set(element, listener);
  sharedObserver.observe(element);
  return () => {
    sizeListeners.delete(element);
    sharedObserver?.unobserve(element);
  };
}

function useSparklineWidth(ref, fixedWidth) {
  const [measured, setMeasured] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (fixedWidth !== undefined || !element) {
      return;
    }
    return observeWidth(element, (width) =>
      setMeasured(Math.round(width * 2) / 2)
    );
  }, [ref, fixedWidth]);
  return fixedWidth ?? measured;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

/**
 * Plays the enter animation once, when the sparkline first has a size.
 * Uses WAAPI so there is no per-instance animation runtime; under reduced
 * motion the reveal becomes a short opacity fade.
 */
function useEnterAnimation(
  ref,
  ready,
  options
) {
  const played = useRef(false);
  const { animate, duration, easing, keyframes } = options;
  useLayoutEffect(() => {
    const element = ref.current;
    if (!(ready && element) || played.current) {
      return;
    }
    played.current = true;
    if (!animate || duration <= 0 || typeof element.animate !== "function") {
      return;
    }
    if (prefersReducedMotion()) {
      element.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: REDUCED_MOTION_FADE_MS,
        easing: "ease-out",
      });
      return;
    }
    element.animate(keyframes, { duration, easing });
  }, [ref, ready, animate, duration, easing, keyframes]);
}

/** True when two layouts draw the same shape (e.g. a re-created `data` array). */
function sameShape(a, b) {
  if (a === b) {
    return true;
  }
  if (a.points.length !== b.points.length || a.baselineY !== b.baselineY) {
    return false;
  }
  return a.points.every((point, i) => {
    const other = b.points[i];
    return (
      other !== undefined && Object.is(point.y, other.y) && point.x === other.x
    );
  });
}

/**
 * Morphs the path(s) when the data changes, writing `d` straight to the DOM
 * each frame so React doesn't re-render. First paint and resizes snap.
 */
function useDataTransition(
  layout,
  width,
  duration,
  draw
) {
  const displayed = useRef(null);
  const prevWidth = useRef(width);
  const running = useRef(false);
  const drawRef = useRef(draw);
  useLayoutEffect(() => {
    drawRef.current = draw;
  });

  useLayoutEffect(() => {
    const from = displayed.current;
    const resized = prevWidth.current !== width;
    prevWidth.current = width;
    displayed.current = layout;
    if (
      !from ||
      sameShape(from, layout) ||
      resized ||
      duration <= 0 ||
      prefersReducedMotion()
    ) {
      // An interrupted tween may have left the DOM mid-frame.
      if (running.current) {
        running.current = false;
        drawRef.current(layout);
      }
      return;
    }
    const frame = (t) => {
      displayed.current = interpolateSparklineLayout(from, layout, t);
      drawRef.current(displayed.current);
    };
    running.current = true;
    frame(0);
    const control = animateValue(0, 1, {
      duration: duration / 1000,
      ease: [...DATA_TRANSITION_EASE],
      onUpdate: frame,
      onComplete: () => {
        running.current = false;
        displayed.current = layout;
        drawRef.current(layout);
      },
    });
    return () => control.stop();
  }, [layout, width, duration]);
}

const wipeKeyframes = [
  { clipPath: "inset(0 100% 0 0)" },
  { clipPath: "inset(0 0% 0 0)" },
];

const drawKeyframes = [
  { strokeDashoffset: 1 },
  { strokeDashoffset: 0 },
];

function useHoverState(data, hoverIndexProp, onHoverChange) {
  const [internal, setInternal] = useState(null);
  const controlled = hoverIndexProp !== undefined;
  const hoverIndex = controlled ? hoverIndexProp : internal;
  const current = useRef(hoverIndex);
  current.current = hoverIndex;

  const setHoverIndex = useCallback(
    (index) => {
      // Pointer moves inside one slot are free: no state, no callback.
      if (index === current.current) {
        return;
      }
      current.current = index;
      if (!controlled) {
        setInternal(index);
      }
      onHoverChange?.(index, index === null ? null : (data[index] ?? null));
    },
    [controlled, data, onHoverChange]
  );

  return [hoverIndex, setHoverIndex];
}

function SparklineFrame(
  {
    config,
    kind,
    includeZero,
    defaultPadding,
    children
  }
) {
  const {
    data,
    dataKey,
    width: widthProp,
    height = DEFAULT_SPARKLINE_HEIGHT,
    color = chartCssVars.linePrimary,
    padding: paddingProp,
    yDomain,
    interactive = true,
    hoverIndex: hoverIndexProp,
    onHoverChange,
    className,
    style,
  } = config;
  const containerRef = useRef(null);
  const width = useSparklineWidth(containerRef, widthProp);
  const gradientId = useId();

  const values = useMemo(
    () => resolveSparklineValues(data, dataKey),
    [data, dataKey]
  );
  const resolvedPadding = resolveSparklinePadding(paddingProp, defaultPadding);
  const { top, right, bottom, left } = resolvedPadding;
  // Keyed on the four numbers so inline `padding={{ … }}` literals stay cheap.
  const padding = useMemo(
    () => ({ top, right, bottom, left }),
    [top, right, bottom, left]
  );
  const yMin = yDomain?.[0];
  const yMax = yDomain?.[1];
  const layout = useMemo(
    () =>
      computeSparklineLayout(values, {
        width,
        height,
        padding,
        kind,
        domain: computeSparklineDomain(values, {
          yDomain: [yMin, yMax],
          includeZero,
        }),
      }),
    [values, width, height, padding, kind, yMin, yMax, includeZero]
  );

  const [hoverIndex, setHoverIndex] = useHoverState(
    data,
    hoverIndexProp,
    onHoverChange
  );

  const handlePointerMove = useCallback(
    (event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      setHoverIndex(
        sparklineIndexAtX(event.clientX - rect.left, {
          count: values.length,
          width,
          padding,
          kind,
        })
      );
    },
    [setHoverIndex, values.length, width, padding, kind]
  );
  const handlePointerLeave = useCallback(
    () => setHoverIndex(null),
    [setHoverIndex]
  );

  const label = config["aria-label"] ?? describeSparkline(values);

  return (
    <div
      className={cn(
        "relative min-w-0",
        widthProp === undefined && "w-full",
        className
      )}
      ref={containerRef}
      style={{ width: widthProp, height, ...style }}
    >
      {width > 0 ? (
        <svg
          aria-label={label}
          className="block overflow-visible"
          height={height}
          onPointerLeave={interactive ? handlePointerLeave : undefined}
          onPointerMove={interactive ? handlePointerMove : undefined}
          role="img"
          style={interactive ? { touchAction: "pan-y" } : undefined}
          width={width}
        >
          {children({
            width,
            height,
            layout,
            values,
            hoverIndex,
            color,
            gradientId,
          })}
        </svg>
      ) : null}
    </div>
  );
}

function SparklineCrosshairLine({
  x,
  height,
  padding,
  variant,
  gradientId
}) {
  const id = `${gradientId}-crosshair`;
  return (
    <m.g aria-hidden pointerEvents="none" style={{ x }}>
      {variant === "gradient" ? (
        <>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop
                offset="0"
                stopColor={chartCssVars.crosshair}
                stopOpacity="0"
              />
              <stop
                offset="0.5"
                stopColor={chartCssVars.crosshair}
                stopOpacity="1"
              />
              <stop
                offset="1"
                stopColor={chartCssVars.crosshair}
                stopOpacity="0"
              />
            </linearGradient>
          </defs>
          {/* Gradient strokes need a non-zero bbox width, so draw a 1px rect. */}
          <rect fill={`url(#${id})`} height={height} width={1} x={-0.5} y={0} />
        </>
      ) : (
        <line
          stroke={chartCssVars.crosshair}
          strokeDasharray={variant === "dashed" ? "2 2" : undefined}
          strokeWidth={1}
          x1={0}
          x2={0}
          y1={padding.top / 2}
          y2={height - padding.bottom / 2}
        />
      )}
    </m.g>
  );
}

function SparklineDot({
  x,
  y,
  color
}) {
  return (
    <m.circle
      aria-hidden
      cx={x}
      cy={y}
      fill={color}
      pointerEvents="none"
      r={3}
      stroke={chartCssVars.background}
      strokeWidth={1.5}
    />
  );
}

function HoverMarksView({
  x,
  y,
  showDot,
  height,
  padding,
  crosshair,
  dot,
  color,
  gradientId
}) {
  return (
    <>
      {crosshair ? (
        <SparklineCrosshairLine
          gradientId={gradientId}
          height={height}
          padding={padding}
          variant={crosshair}
          x={x}
        />
      ) : null}
      {dot && showDot ? <SparklineDot color={color} x={x} y={y} /> : null}
    </>
  );
}

/**
 * Crosshair + dot follow the pointer on the same spring as the main charts'
 * tooltip. Only mounted while hovering, so idle sparklines create no springs;
 * the springs start at the first hovered point rather than sliding in.
 */
function SpringHoverMarks({
  point,
  fallbackY,
  spring,
  ...rest
}) {
  const targetY = Number.isFinite(point.y) ? point.y : fallbackY;
  const x = useSpring(point.x, spring);
  const y = useSpring(targetY, spring);
  useLayoutEffect(() => {
    x.set(point.x);
    y.set(targetY);
  }, [x, y, point.x, targetY]);
  return (
    <HoverMarksView showDot={Number.isFinite(point.y)} x={x} y={y} {...rest} />
  );
}

function HoverMarks({
  spring,
  point,
  fallbackY,
  ...rest
}) {
  const reducedMotion = useReducedMotion();
  if (spring && !reducedMotion) {
    return (
      <SpringHoverMarks
        fallbackY={fallbackY}
        point={point}
        spring={spring}
        {...rest}
      />
    );
  }
  return (
    <HoverMarksView
      showDot={Number.isFinite(point.y)}
      x={point.x}
      y={point.y}
      {...rest}
    />
  );
}

/**
 * Re-strokes the series path clipped to a band from the previous to the next
 * point; the band springs as the hovered index moves. Only mounted while
 * hovering, so idle sparklines carry no springs.
 */
function SparklineHighlight({
  layout,
  hoverIndex,
  height,
  lineRef,
  stroke,
  strokeWidth
}) {
  const clipId = useId();
  const highlightRef = useRef(null);
  const { points } = layout;
  const start = points[Math.max(0, hoverIndex - 1)]?.x ?? 0;
  const end = points[Math.min(points.length - 1, hoverIndex + 1)]?.x ?? 0;
  const x = useSpring(start, HIGHLIGHT_SPRING);
  const width = useSpring(end - start, HIGHLIGHT_SPRING);

  useLayoutEffect(() => {
    // Reuse the base stroke's `d` — it may be mid data-transition.
    highlightRef.current?.setAttribute(
      "d",
      lineRef.current?.getAttribute("d") ?? ""
    );
    if (prefersReducedMotion()) {
      x.jump(start);
      width.jump(end - start);
    } else {
      x.set(start);
      width.set(end - start);
    }
  });

  return (
    <g aria-hidden pointerEvents="none">
      <defs>
        <clipPath id={clipId}>
          {/* Bleed by strokeWidth so strokes at the min/max keep full width. */}
          <m.rect
            height={height + strokeWidth * 2}
            width={width}
            x={x}
            y={-strokeWidth}
          />
        </clipPath>
      </defs>
      <m.path
        animate={{ opacity: 1 }}
        clipPath={`url(#${clipId})`}
        fill="none"
        initial={{ opacity: 0 }}
        ref={highlightRef}
        stroke={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        transition={{ duration: 0.4, ease: "easeInOut" }}
      />
    </g>
  );
}

function HoverOverlay({
  layout,
  hoverIndex,
  spring,
  ...rest
}) {
  const point = hoverIndex === null ? undefined : layout.points[hoverIndex];
  if (!point) {
    return null;
  }
  return (
    <HoverMarks
      fallbackY={layout.baselineY}
      point={point}
      spring={spring}
      {...rest}
    />
  );
}

/** Resolves the hover spring: `null` means snap. */
function resolveHoverSpring(hoverTransition, springConfig) {
  return hoverTransition
    ? { ...DEFAULT_SPARKLINE_HOVER_SPRING, ...springConfig }
    : null;
}

function LineOrArea(
  {
    config,
    variant
  }
) {
  const {
    curve = "monotone",
    strokeWidth = 1.5,
    endDot = false,
    fill = "gradient",
    fillOpacity = variant === "area" ? 0.3 : 0,
    animate = true,
    animationDuration = DEFAULT_SPARKLINE_ANIMATION_DURATION_MS,
    animationEasing = DEFAULT_ANIMATION_EASING,
    dataTransitionDuration = DEFAULT_SPARKLINE_DATA_TRANSITION_MS,
    crosshair = "dashed",
    dot = true,
    hoverTransition = true,
    springConfig,
    showHighlight = true,
    inactiveOpacity = 0.5,
  } = config;
  const spring = resolveHoverSpring(hoverTransition, springConfig);
  const padding = resolveSparklinePadding(config.padding, 4);
  const groupRef = useRef(null);
  const lineRef = useRef(null);

  return (
    <SparklineFrame
      config={config}
      defaultPadding={4}
      includeZero={false}
      kind="point"
    >
      {({ width, height, layout, hoverIndex, color, gradientId }) => (
        <LineOrAreaPaths
          animate={animate}
          animationDuration={animationDuration}
          animationEasing={animationEasing}
          color={color}
          crosshair={crosshair}
          curve={curve}
          dataTransitionDuration={animate ? dataTransitionDuration : 0}
          dot={dot}
          endDot={endDot}
          fill={fill}
          fillOpacity={fillOpacity}
          gradientId={gradientId}
          groupRef={groupRef}
          height={height}
          hoverIndex={hoverIndex}
          inactiveOpacity={showHighlight ? inactiveOpacity : 1}
          layout={layout}
          lineRef={lineRef}
          padding={padding}
          showHighlight={showHighlight}
          spring={spring}
          strokeWidth={strokeWidth}
          variant={variant}
          width={width}
        />
      )}
    </SparklineFrame>
  );
}

function LineOrAreaPaths({
  variant,
  layout,
  width,
  height,
  padding,
  curve,
  strokeWidth,
  color,
  fill,
  fillOpacity,
  endDot,
  hoverIndex,
  crosshair,
  dot,
  gradientId,
  animate,
  animationDuration,
  animationEasing,
  dataTransitionDuration,
  groupRef,
  lineRef,
  spring,
  showHighlight,
  inactiveOpacity
}) {
  const linePath = useMemo(
    () => buildSparklineLinePath(layout.points, curve),
    [layout, curve]
  );
  const areaPath = useMemo(
    () =>
      variant === "area"
        ? buildSparklineAreaPath(layout.points, curve, layout.baselineY)
        : "",
    [variant, layout, curve]
  );

  const areaRef = useRef(null);
  useDataTransition(layout, width, dataTransitionDuration, (frame) => {
    lineRef.current?.setAttribute(
      "d",
      buildSparklineLinePath(frame.points, curve)
    );
    areaRef.current?.setAttribute(
      "d",
      buildSparklineAreaPath(frame.points, curve, frame.baselineY)
    );
  });

  // Line draws in along its stroke; area wipes in left → right.
  useEnterAnimation(variant === "line" ? lineRef : groupRef, width > 0, {
    animate,
    duration: animationDuration,
    easing: animationEasing,
    keyframes: variant === "line" ? drawKeyframes : wipeKeyframes,
  });

  const fillId = `${gradientId}-fill`;
  let last;
  for (let i = layout.points.length - 1; i >= 0 && !last; i--) {
    const point = layout.points[i];
    if (point && Number.isFinite(point.y)) {
      last = point;
    }
  }

  return (
    <>
      <g
        aria-hidden
        ref={groupRef}
        style={{
          opacity: hoverIndex === null ? 1 : inactiveOpacity,
          transition: HOVER_FADE,
        }}
      >
        {variant === "area" ? (
          <>
            {fill === "gradient" ? (
              <defs>
                <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                  <stop
                    offset="0"
                    stopColor={color}
                    stopOpacity={fillOpacity}
                  />
                  <stop offset="1" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
            ) : null}
            <path
              d={areaPath}
              fill={fill === "gradient" ? `url(#${fillId})` : color}
              fillOpacity={fill === "gradient" ? 1 : fillOpacity}
              ref={areaRef}
            />
          </>
        ) : null}
        <path
          d={linePath}
          fill="none"
          pathLength={1}
          ref={lineRef}
          stroke={color}
          strokeDasharray={variant === "line" ? 1 : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
      </g>
      {showHighlight && hoverIndex !== null ? (
        <SparklineHighlight
          height={height}
          hoverIndex={hoverIndex}
          layout={layout}
          lineRef={lineRef}
          stroke={color}
          strokeWidth={strokeWidth}
        />
      ) : null}
      {endDot && hoverIndex === null && last ? (
        <SparklineDot color={color} x={last.x} y={last.y} />
      ) : null}
      <HoverOverlay
        color={color}
        crosshair={crosshair}
        dot={dot}
        gradientId={gradientId}
        height={height}
        hoverIndex={hoverIndex}
        layout={layout}
        padding={padding}
        spring={spring}
      />
    </>
  );
}

function LineSparklineImpl(
  {
    data,
    ...rest
  }
) {
  const props = { ...rest, data };
  return (
    <LazyMotion features={domAnimation}>
      <LineOrArea config={props} variant="line" />
    </LazyMotion>
  );
}

function AreaSparklineImpl(
  {
    data,
    ...rest
  }
) {
  const props = { ...rest, data };
  return (
    <LazyMotion features={domAnimation}>
      <LineOrArea config={props} variant="area" />
    </LazyMotion>
  );
}

function BarSparklineImpl(
  {
    data,
    ...rest
  }
) {
  const props = { ...rest, data };
  const {
    barGap = 2,
    barRadius = 1,
    inactiveOpacity = 0.4,
    animate = true,
    animationDuration = DEFAULT_SPARKLINE_ANIMATION_DURATION_MS,
    animationEasing = DEFAULT_ANIMATION_EASING,
    dataTransitionDuration = DEFAULT_SPARKLINE_DATA_TRANSITION_MS,
    crosshair = "dashed",
    dot = true,
    hoverTransition = true,
    springConfig,
  } = props;
  const spring = resolveHoverSpring(hoverTransition, springConfig);
  const padding = resolveSparklinePadding(props.padding, 2);
  const groupRef = useRef(null);

  return (
    <LazyMotion features={domAnimation}>
      <SparklineFrame config={props} defaultPadding={2} includeZero kind="band">
        {({ width, height, layout, hoverIndex, color, gradientId }) => (
          <BarPaths
            animate={animate}
            animationDuration={animationDuration}
            animationEasing={animationEasing}
            barGap={barGap}
            barRadius={barRadius}
            color={color}
            crosshair={crosshair}
            dataTransitionDuration={animate ? dataTransitionDuration : 0}
            dot={dot}
            gradientId={gradientId}
            groupRef={groupRef}
            height={height}
            hoverIndex={hoverIndex}
            inactiveOpacity={inactiveOpacity}
            layout={layout}
            padding={padding}
            spring={spring}
            width={width}
          />
        )}
      </SparklineFrame>
    </LazyMotion>
  );
}

function BarPaths({
  layout,
  width,
  height,
  padding,
  barGap,
  barRadius,
  inactiveOpacity,
  color,
  hoverIndex,
  crosshair,
  dot,
  gradientId,
  animate,
  animationDuration,
  animationEasing,
  dataTransitionDuration,
  groupRef,
  spring
}) {
  const barsRef = useRef(null);
  useDataTransition(layout, width, dataTransitionDuration, (frame) => {
    barsRef.current?.setAttribute(
      "d",
      buildSparklineBarsPath(frame, { gap: barGap, radius: barRadius })
    );
  });
  const barsPath = useMemo(
    () => buildSparklineBarsPath(layout, { gap: barGap, radius: barRadius }),
    [layout, barGap, barRadius]
  );

  // Bars grow from the baseline while a left → right wipe staggers them.
  const keyframes = useMemo(() => [
    {
      clipPath: "inset(0 100% 0 0)",
      transform: "scaleY(0)",
      transformOrigin: `0 ${layout.baselineY}px`,
    },
    {
      clipPath: "inset(0 0% 0 0)",
      transform: "scaleY(1)",
      transformOrigin: `0 ${layout.baselineY}px`,
    },
  ], [layout.baselineY]);
  useEnterAnimation(groupRef, width > 0, {
    animate,
    duration: animationDuration,
    easing: animationEasing,
    keyframes,
  });

  const hovered = hoverIndex === null ? undefined : layout.points[hoverIndex];

  return (
    <>
      <g aria-hidden ref={groupRef}>
        <path
          d={barsPath}
          fill={color}
          ref={barsRef}
          style={{
            opacity: hovered ? inactiveOpacity : 1,
            transition: HOVER_FADE,
          }}
        />
        {/* The focused bar sits on top at full strength; moving between bars
            cross-fades it, and the rest fade with the base path above. */}
        <AnimatePresence>
          {hovered && hoverIndex !== null && Number.isFinite(hovered.y) ? (
            <m.path
              animate={{ opacity: 1 }}
              d={buildSparklineBarSegment(
                hovered.x,
                sparklineBarWidth(layout.band, barGap),
                hovered.y,
                layout.baselineY,
                barRadius
              )}
              exit={{ opacity: 0 }}
              fill={color}
              initial={{ opacity: inactiveOpacity }}
              key={hoverIndex}
              transition={{ duration: 0.2, ease: "easeInOut" }}
            />
          ) : null}
        </AnimatePresence>
      </g>
      <HoverOverlay
        color={color}
        crosshair={crosshair}
        dot={dot}
        gradientId={gradientId}
        height={height}
        hoverIndex={hoverIndex}
        layout={layout}
        padding={padding}
        spring={spring}
      />
    </>
  );
}

/** Tiny line chart — one path, no axes, minimal hover crosshair + dot. */
export const LineSparkline = memo(LineSparklineImpl);
/** Tiny area chart — line over a gradient or solid fill. */
export const AreaSparkline = memo(AreaSparklineImpl);
/** Tiny bar chart — all bars drawn as a single path. */
export const BarSparkline = memo(BarSparklineImpl);

/**
 * Lift a sparkline's hover state so you can display the hovered value.
 * Spread `sparklineProps` onto one sparkline — or several to sync their
 * crosshairs.
 *
 * ```tsx
 * const hover = useSparklineHover<Row>();
 * <span>{hover.datum?.value ?? latest}</span>
 * <LineSparkline data={rows} dataKey="value" {...hover.sparklineProps} />
 * ```
 */
export function useSparklineHover() {
  const [state, setState] = useState({ index: null, datum: null });
  const onHoverChange = useCallback(
    (index, datum) => setState({ index, datum }),
    []
  );
  const sparklineProps = useMemo(
    () => ({ hoverIndex: state.index, onHoverChange }),
    [state.index, onHoverChange]
  );
  return {
    index: state.index,
    datum: state.datum,
    isHovering: state.index !== null,
    sparklineProps,
  };
}
