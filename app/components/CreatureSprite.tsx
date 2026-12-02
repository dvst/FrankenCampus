import { GRID, buildSprite, cellColor } from "@/lib/sprite";
import styles from "./CreatureSprite.module.css";

export default function CreatureSprite({
  id,
  associationIds,
  title,
  size = 64,
  alive = false,
}: {
  alive?: boolean;
  id: string;
  associationIds: readonly string[];
  title: string;
  size?: number;
}) {
  const sprite = buildSprite(id, associationIds);
  const rects: React.ReactNode[] = [];
  sprite.grid.forEach((row, y) =>
    row.forEach((cell, x) => {
      const fill = cellColor(cell, y, sprite.colors);
      if (fill) {
        rects.push(
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />,
        );
      }
    }),
  );
  return (
    <span
      className={alive ? `${styles.wrap} alive-anim` : styles.wrap}
      data-sprite
    >
      <svg
        role="img"
        aria-label={`Pixel sprite of ${title}`}
        viewBox={`0 0 ${GRID} ${GRID}`}
        width={size}
        height={size}
        shapeRendering="crispEdges"
        className={styles.svg}
      >
        {rects}
      </svg>
      <span className={styles.emojis} aria-hidden="true">
        {sprite.emojis.join("")}
      </span>
    </span>
  );
}
