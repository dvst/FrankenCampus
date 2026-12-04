import { useId, type ReactNode } from "react";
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
import { displayAssociations } from "../../lib/creatures";
import type { Translate } from "../../lib/i18n/format";
import styles from "./Creature.module.css";

// Composed comic creature (phase 6, requirement 8.1 to 8.3, 8.5). Inline SVG
// built from parts picked by lib/creature.ts: same id and associations, same
// drawing, rendered on the server or in the browser with no fetch. No hooks
// other than useId, so it works in Server and Client Components alike.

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
  t,
}: {
  id: string;
  name: string;
  associationIds: readonly string[];
  size?: number;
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
      // Clothes that follow the body: clip to the silhouette, then redraw the
      // body outline on top so the edge stays crisp.
      return (
        <g key={key}>
          <g clipPath={`url(#${clipId})`}>{shapes}</g>
          {renderShape({ ...body.silhouette, fill: "none" }, `${key}-outline`, colors)}
        </g>
      );
    }
    if (placed.side === "left") {
      return (
        <g key={key} transform={`translate(${VIEWBOX} 0) scale(-1 1)`}>
          {shapes}
        </g>
      );
    }
    return <g key={key}>{shapes}</g>;
  }

  const layers: ReactNode[] = LAYERS.map((layer) => {
    switch (layer) {
      case "body":
        return renderSilhouetted(body, "body", model.bodyColor, model.bodyColor);
      case "head":
        return renderSilhouetted(head, "head", model.headColor, model.bodyColor);
      case "eyes":
        return <g key="eyes">{renderShapes(eyes.shapes, "eyes", bodyColors)}</g>;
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

  return (
    <span className={styles.tile} data-creature>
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
          {layers}
        </g>
      </svg>
    </span>
  );
}
