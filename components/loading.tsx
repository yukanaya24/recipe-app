import { MateImage } from "@/components/mate";
import { cutFor } from "@/components/ui";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const Bar = ({ className }: { className: string }) => (
  <span className={`block rounded-pill bg-milk ${className}`} />
);

/** 読み込み中の一覧。実物と同じ寸法 */
export function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-6 pb-9 lg:grid-cols-4 lg:gap-8">
      {range(8).map((i) => (
        <div key={i} className="relative flex flex-col gap-2.5 even:top-9">
          <span className={`flex aspect-square w-full items-end justify-center bg-milk pb-2.5 ${cutFor(i)}`}>
            {i === 0 && <MateImage mate="tamago" size={103} walking />}
          </span>
          <span className="flex flex-col gap-[3px]">
            <Bar className="my-1 h-[15px] w-3/4" />
            <Bar className="my-1 h-3 w-1/2" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function RowSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-16">
      {range(5).map((i) => (
        <div key={i} className="flex items-center gap-4">
          <span
            className={`flex size-[84px] flex-none items-end justify-center bg-milk pb-[5px] ${cutFor(i)}`}
          >
            {i === 0 && <MateImage mate="tamago" size={54} walking />}
          </span>
          <span className="flex flex-1 flex-col gap-2">
            <Bar className="h-[18px] w-1/2" />
            <Bar className="h-3.5 w-1/3" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="flex flex-col gap-[26px]">
      {range(4).map((i) => (
        <span key={i} className="block h-[52px] rounded-field bg-milk" />
      ))}
    </div>
  );
}

/** 読み上げ用の「読み込み中」 */
export const Loading = ({ children }: { children: React.ReactNode }) => (
  <div aria-busy="true">
    <p role="status" className="sr-only">
      読み込み中
    </p>
    {children}
  </div>
);
