import { FormSkeleton, Loading } from "@/components/loading";
import { narrow } from "@/components/ui";

export default function EditRecipeLoading() {
  return (
    <Loading>
      <div className="bg-milk">
        <div className={`${narrow} h-[126px] pt-[68px]`}>
          <h1 className="text-[29px]">レシピを編集</h1>
        </div>
      </div>
      <div aria-hidden className="frill text-milk" />
      <div className={`${narrow} pt-4`}>
        <span className="mx-auto mb-24 block h-[164px] w-[196px] rounded-[82px_82px_40px_40px] bg-milk" />
        <FormSkeleton />
      </div>
    </Loading>
  );
}
