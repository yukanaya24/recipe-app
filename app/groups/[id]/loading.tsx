import { Loading, RowSkeleton } from "@/components/loading";
import { Nav } from "@/components/nav";
import { wrap } from "@/components/ui";

export default function GroupLoading() {
  return (
    <>
      <Nav current="groups" />
      <Loading>
        <div className="h-[176px] bg-milk" />
        <div aria-hidden className="frill text-milk" />
        <div className={`${wrap} pt-[49px]`}>
          <span className="mb-6 block h-[50px] rounded-pill bg-milk" />
          <RowSkeleton />
        </div>
      </Loading>
    </>
  );
}
