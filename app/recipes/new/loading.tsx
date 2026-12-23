import Link from "next/link";
import { FormSkeleton, Loading } from "@/components/loading";
import { button, narrow } from "@/components/ui";

export default function NewRecipeLoading() {
  return (
    <Loading>
      <div className="bg-anzu">
        <div className={`${narrow} flex h-[221px] flex-col items-start gap-3 pt-3`}>
          <Link href="/recipes" className={button.text}>
            やめる
          </Link>
          <h1 className="text-[29px]">レシピを追加</h1>
        </div>
      </div>
      <div aria-hidden className="frill text-anzu" />
      <div className={`${narrow} pt-4`}>
        <span className="mx-auto mb-24 block h-[164px] w-[196px] rounded-[82px_82px_40px_40px] bg-milk" />
        <FormSkeleton />
      </div>
    </Loading>
  );
}
