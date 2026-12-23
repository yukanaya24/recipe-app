import { Loading } from "@/components/loading";
import { MateImage } from "@/components/mate";
import { BackLink, wrap } from "@/components/ui";

const Bar = ({ className }: { className: string }) => (
  <span className={`block rounded-pill bg-milk ${className}`} />
);

export default function RecipeLoading() {
  return (
    <Loading>
      <div className="bg-milk">
        <div className="mx-auto h-[318px] px-5 pt-3 lg:h-[450px] lg:max-w-[1280px] lg:px-16 lg:pt-[30px]">
          <BackLink href="/recipes">一覧</BackLink>
          <div className="flex h-[255px] items-end justify-center lg:h-[360px] lg:justify-end">
            <MateImage mate="tamago" size={176} walking />
          </div>
        </div>
      </div>
      <div className={`${wrap} flex flex-col gap-4 pt-9`}>
        <Bar className="h-9 w-2/3" />
        <Bar className="h-4 w-full" />
        <Bar className="mt-6 h-6 w-20" />
        {[0, 1, 2, 3].map((i) => (
          <Bar key={i} className="h-10 w-full" />
        ))}
      </div>
    </Loading>
  );
}
