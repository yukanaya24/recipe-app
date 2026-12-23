import { colorClass, MateImage } from "@/components/mate";
import { COLORS, type Color, MATES, type Mate } from "@/lib/mates";

const ALL = Object.entries(MATES) as [Mate, string][];
const COLOR_NAMES: Record<Color, string> = {
  momo: "もも",
  tamago: "たまご",
  melon: "メロン",
  soda: "ソーダ",
  budou: "ぶどう",
  anzu: "あんず",
};

type Props = {
  legend: string;
  /** フォームで送るときの名前 */
  name?: string;
  defaultValue?: Mate;
  /** 複数選ぶとき。渡すと checkbox になる */
  selected?: Mate[];
  onToggle?: (mate: Mate) => void;
  max?: number;
};

/** 18人から選ぶ。1人なら radio、複数なら checkbox */
export function MatePicker({ legend, name, defaultValue, selected, onToggle, max = 3 }: Props) {
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] text-azuki-soft">{legend}</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2">
        {ALL.map(([mate, label]) => (
          <label
            key={mate}
            className="mochi relative flex cursor-pointer flex-col items-center rounded-field pt-2 pb-1.5 has-checked:bg-tamago has-disabled:cursor-default has-focus-visible:outline-3 has-focus-visible:outline-azuki"
          >
            <input
              type={selected ? "checkbox" : "radio"}
              className="absolute inset-0 opacity-0"
              {...(selected
                ? {
                    checked: selected.includes(mate),
                    disabled: !selected.includes(mate) && selected.length >= max,
                    onChange: () => onToggle?.(mate),
                  }
                : { name, value: mate, required: true, defaultChecked: mate === defaultValue })}
            />
            <MateImage mate={mate} size={54} />
            <span className="whitespace-nowrap text-[12px]">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ColorPicker({ name, defaultValue }: { name: string; defaultValue: Color }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] text-azuki-soft">色</legend>
      <div className="grid grid-cols-6 gap-1">
        {(Object.keys(COLORS) as Color[]).map((color) => (
          <label
            key={color}
            className="relative flex cursor-pointer flex-col items-center gap-1 rounded-field py-2 has-checked:bg-milk has-checked:font-bold has-focus-visible:outline-3 has-focus-visible:outline-azuki"
          >
            <input
              type="radio"
              className="absolute inset-0 opacity-0"
              name={name}
              value={color}
              required
              defaultChecked={color === defaultValue}
            />
            <span aria-hidden className={`cut-maru size-10 ${colorClass(color)}`} />
            <span className="whitespace-nowrap text-[12px]">{COLOR_NAMES[color]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
