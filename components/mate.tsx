import { COLORS, type Color, type Mate, mateSrc } from "@/lib/mates";

type Props = { mate: Mate; size: number; walking?: boolean; lazy?: boolean; className?: string };

/** 具材ひとり。名前は必ず文字でも書くので、絵は読み上げない */
export function MateImage({ mate, size, walking, lazy, className }: Props) {
  const img = (
    <img
      src={mateSrc(mate, walking)}
      alt=""
      loading={lazy ? "lazy" : undefined}
      width={size}
      height={Math.round(size * 1.1)}
      className={`block flex-none ${className ?? ""}`}
    />
  );
  // 絵の中の動きは「視差効果を減らす」に従わないことがあるため、止まった絵に差し替える
  return walking ? (
    <picture className="contents">
      <source media="(prefers-reduced-motion: reduce)" srcSet={mateSrc(mate)} />
      {img}
    </picture>
  ) : (
    img
  );
}

type GroupProps = {
  mates: Mate[];
  size: number;
  walking?: boolean;
  /** 詳細の上部のように、横いっぱいに広がって立つ */
  wide?: boolean;
  /** 1回だけ跳ねる具材 */
  hop?: readonly Mate[];
};

/** 具材たち。1人目がまんなかに大きく、2人目が左、3人目が右 */
export function MateGroup({ mates, size, walking, wide, hop = [] }: GroupProps) {
  const side = Math.round(size * 0.74);
  const overlap = -Math.round(size * (wide ? 0.08 : 0.3));
  // 並びは order で決める。DOMの順を変えると、跳ねる動きが最初からやり直しになる
  const place = [
    { className: "relative z-1", style: { order: 1 } },
    { className: "", style: { order: 0, marginRight: overlap } },
    { className: "", style: { order: 2, marginLeft: overlap } },
  ];
  return (
    <span className="flex items-end">
      {mates.slice(0, 3).map((mate, i) => (
        <span
          key={mate}
          className={`${place[i]?.className} ${hop.includes(mate) ? "hop" : ""}`}
          style={place[i]?.style}
        >
          <MateImage mate={mate} size={i ? side : size} walking={walking} />
        </span>
      ))}
    </span>
  );
}

// Tailwind が見つけられるよう、クラス名は組み立てずに全部書く
const FRILL = {
  momo: "text-momo",
  tamago: "text-tamago",
  melon: "text-melon",
  soda: "text-soda",
  budou: "text-budou",
  anzu: "text-anzu",
  white: "text-white",
} as const;

/** フリル。色の面の下につける。シートの上端には up */
export function Frill({ color, up }: { color: Color | "white"; up?: boolean }) {
  return <div aria-hidden className={`frill ${up ? "frill-up" : ""} ${FRILL[color]}`} />;
}

export const colorClass = (color: Color) => COLORS[color];
