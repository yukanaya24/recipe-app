import { ListHeader } from "@/components/list-header";
import { GridSkeleton, Loading } from "@/components/loading";
import { Nav } from "@/components/nav";
import { wrap } from "@/components/ui";

export default function RecipesLoading() {
  return (
    <>
      <Nav current="recipes" />
      <Loading>
        <ListHeader title="わたしのレシピ" color="tamago">
          <span className="block h-[50px] rounded-pill bg-white" />
        </ListHeader>
        <div className={`${wrap} pt-[18px] lg:pt-10`}>
          <GridSkeleton />
        </div>
      </Loading>
    </>
  );
}
