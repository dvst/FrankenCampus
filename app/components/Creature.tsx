import { useId, type CSSProperties, type ReactNode } from "react";
// Relative imports: Vitest has no path aliases configured.
import associationsJson from "../../data/associations.json";
import {
  BODIES,
  EYES,
  HEADS,
  LAYERS,
  MOUTHS,
  PATCH_POSITIONS,
  VIEWBOX,
  accessoryById,
  patchShapes,
  type Shape,
  type Silhouetted,
} from "../../lib/creature-parts";
import {
  buildCreature,
  creatureLabel,
  type CreatureAssociation,
  type PlacedAccessory,
} from "../../lib/creature";
import {
  creatureMotionClass,
  isAnimatedStatus,
  motionOffset,
} from "../../lib/creature-motion";
import { displayAssociations } from "../../lib/creatures";
import type { Translate } from "../../lib/i18n/format";
import type { CreatureStatus } from "../../lib/types";
import CreatureMotion from "./CreatureMotion";
import styles from "./Creature.module.css";

// Composed comic creature (phase 6, requirement 8.1 to 8.3, 8.5). Inline SVG
// built from parts picked by lib/creature.ts: same id and associations, same
// drawing, rendered on the server or in the browser with no fetch. No hooks
// other than useId, so it works in Server and Client Components alike.
//
// Living creatures (Phase 8, requirement 4): the tile gets a class by status
// (`creature--alive`, `creature--stitching`, ...) and the parts the CSS moves
// get plain class names: `body-group` (breathing), `eyes` (blink),
// `accessory` (wiggle) and, only while Stitching, `seam` with its `stitch`
// marks, `needle` and `spark`. The motion itself is in Creature.module.css.

// Seam drawn while Stitching, across the belly of every body shape: thread
// from x 40 to 80 at y 92, one slanted stitch every 8 units. The needle tip
// starts at x 42 and travels 36 units to the right (see the needle keyframes).
const SEAM_Y = 92;
const STITCH_XS = [44, 52, 60, 68, 76] as const;

function StitchingParts() {
  return (
    <>
      <g className="seam">
        <path d={`M40 ${SEAM_Y} L80 ${SEAM_Y}`} fill="none" strokeWidth={1.5} />
        {STITCH_XS.map((x, i) => (
          <path
            key={x}
            className={`stitch stitch-${i + 1}`}
            d={`M${x - 3} ${SEAM_Y - 4} L${x + 3} ${SEAM_Y + 4}`}
            fill="none"
            strokeWidth={2}
          />
        ))}
      </g>
      <g className="needle">
        <path d="M30 86 Q24 81 19 86" fill="none" strokeWidth={1.5} />
        <path d={`M30 86 L42 ${SEAM_Y}`} fill="none" strokeWidth={4} />
        <path d={`M30 86 L42 ${SEAM_Y}`} fill="none" strokeWidth={2} className={styles.strokeWhite} />
      </g>
      <g className="spark">
        <path
          d="M84 81 L86 86 L91 88 L86 90 L84 95 L82 90 L77 88 L82 86 Z"
          className={styles.flame}
          strokeWidth={1.5}
        />
      </g>
    </>
  );
}

const ASSOCIATION_BY_ID = new Map<string, CreatureAssociation>(
  associationsJson.map((a) => [a.id, { id: a.id, category: a.category, color: a.color }]),
);

type Colors = { part: string; body: string };

function paint(shape: Shape, colors: Colors) {
  const props: {
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    className?: string;
  } = {};
  const classes: string[] = [];
  switch (shape.fill) {
    case "part":
      props.fill = colors.part;
      break;
    case "body":
      props.fill = colors.body;
      break;
    case "none":
      props.fill = "none";
      break;
    default:
      classes.push(styles[shape.fill]);
  }
  if (shape.stroke === "part") props.stroke = colors.part;
  else if (shape.stroke === "white") classes.push(styles.strokeWhite);
  if (shape.strokeWidth !== undefined) props.strokeWidth = shape.strokeWidth;
  if (classes.length > 0) props.className = classes.join(" ");
  return props;
}

function renderShape(shape: Shape, key: string, colors: Colors): ReactNode {
  const p = paint(shape, colors);
  switch (shape.kind) {
    case "path":
      return <path key={key} d={shape.d} {...p} />;
    case "circle":
      return <circle key={key} cx={shape.cx} cy={shape.cy} r={shape.r} {...p} />;
    case "ellipse":
      return <ellipse key={key} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} {...p} />;
    case "rect":
      return (
        <rect
          key={key}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          {...p}
        />
      );
  }
}

function renderShapes(shapes: readonly Shape[], key: string, colors: Colors): ReactNode[] {
  return shapes.map((s, i) => renderShape(s, `${key}-${i}`, colors));
}

function renderSilhouetted(part: Silhouetted, key: string, color: string, body: string): ReactNode {
  const colors = { part: color, body };
  return (
    <g key={key}>
      {renderShape(part.silhouette, `${key}-s`, colors)}
      {renderShapes(part.details, `${key}-d`, colors)}
    </g>
  );
}

export default function Creature({
  id,
  name,
  associationIds,
  size = 64,
  status,
  t,
}: {
  id: string;
  name: string;
  associationIds: readonly string[];
  size?: number;
  /** Creature status; Alive and Stitching drawings move (Phase 8, req 4). */
  status?: CreatureStatus;
  /** Active t(), for the drawing's accessible name. */
  t: Translate;
}) {
  const clipId = `creature-body-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // Legacy creatures with 3 associations show only the first two (req 2.5).
  const associations = displayAssociations(associationIds)
    .map((a) => ASSOCIATION_BY_ID.get(a))
    .filter((a): a is CreatureAssociation => a !== undefined);
  const model = buildCreature(id, associations);

  const body = BODIES.find((b) => b.id === model.body) ?? BODIES[0];
  const head = HEADS.find((h) => h.id === model.head) ?? HEADS[0];
  const eyes = EYES.find((e) => e.id === model.eyes) ?? EYES[0];
  const mouth = MOUTHS.find((m) => m.id === model.mouth) ?? MOUTHS[0];
  const bodyColors = { part: model.bodyColor, body: model.bodyColor };

  function renderAccessory(placed: PlacedAccessory, key: string): ReactNode {
    const colors = { part: placed.color, body: model.bodyColor };
    if (placed.slot === "patch") {
      const pos = PATCH_POSITIONS[placed.patchIndex ?? 0];
      return <g key={key}>{renderShapes(patchShapes(pos.x, pos.y), key, colors)}</g>;
    }
    const accessory = accessoryById(placed.id);
    if (!accessory) return null;
    const shapes = renderShapes(accessory.shapes, key, colors);
    if (accessory.clipToBody) {
      // Stays still: clothes follow the body, they do not wiggle.
      // Clothes that follow the body: clip to the silhouette, then redraw the
      // body outline on top so the edge stays crisp.
      return (
        <g key={key}>
          <g clipPath={`url(#${clipId})`}>{shapes}</g>
          {renderShape({ ...body.silhouette, fill: "none" }, `${key}-outline`, colors)}
        </g>
      );
    }
    // The wiggle sits on its own group: a CSS transform would replace the
    // mirroring transform attribute of the left hand.
    if (placed.side === "left") {
      return (
        <g key={key} className="accessory">
          <g transform={`translate(${VIEWBOX} 0) scale(-1 1)`}>{shapes}</g>
        </g>
      );
    }
    return (
      <g key={key} className="accessory">
        {shapes}
      </g>
    );
  }

  const layers: ReactNode[] = LAYERS.map((layer) => {
    switch (layer) {
      case "body":
        return renderSilhouetted(body, "body", model.bodyColor, model.bodyColor);
      case "head":
        return renderSilhouetted(head, "head", model.headColor, model.bodyColor);
      case "eyes":
        return (
          <g key="eyes" className="eyes">
            {renderShapes(eyes.shapes, "eyes", bodyColors)}
          </g>
        );
      case "mouth":
        return <g key="mouth">{renderShapes(mouth.shapes, "mouth", bodyColors)}</g>;
      default:
        return (
          <g key={layer}>
            {model.accessories
              .filter((a) => a.slot === layer || (layer === "chest" && a.slot === "patch"))
              .map((a, i) => renderAccessory(a, `${layer}-${i}`))}
          </g>
        );
    }
  });

  // Stitching: seam, needle and spark go over the chest, under the head.
  if (status === "stitching") {
    layers.splice(LAYERS.indexOf("chest") + 1, 0, <StitchingParts key="stitching" />);
  }

  const animated = isAnimatedStatus(status);
  const motionClass = creatureMotionClass(status);
  return (
    <CreatureMotion
      animated={animated}
      className={motionClass ? `${styles.tile} ${motionClass}` : styles.tile}
      style={animated ? ({ "--offset": motionOffset(id) } as CSSProperties) : undefined}
    >
      <svg
        role="img"
        aria-label={creatureLabel(name, t)}
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        width={size}
        height={size}
        className={styles.svg}
      >
        <defs>
          <clipPath id={clipId}>{renderShape(body.silhouette, "clip", bodyColors)}</clipPath>
        </defs>
        {/* Full moon backdrop with a solid offset shadow (no blur). */}
        <circle cx={63} cy={61} r={50} className={styles.ink} />
        <circle cx={60} cy={58} r={50} className={styles.moon} />
        <circle cx={38} cy={34} r={6} className={styles.crater} />
        <circle cx={90} cy={78} r={4} className={styles.crater} />
        <g className={styles.figure}>
          {/* Ground shadow: solid ink ellipse, no blur. */}
          <ellipse cx={60} cy={113} rx={34} ry={4} className={styles.ink} />
          <g className="body-group">{layers}</g>
        </g>
      </svg>
    </CreatureMotion>
  );
}
