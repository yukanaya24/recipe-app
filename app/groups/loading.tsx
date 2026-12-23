import { ListHeader } from "@/components/list-header";
import { Loading, RowSkeleton } from "@/components/loading";
import { Nav } from "@/components/nav";
import { wrap } from "@/components/ui";

export default function GroupsLoading() {
  return (
    <>
      <Nav current="groups" />
      <Loading>
        <ListHeader title="グループ" color="melon" />
        <div className={`${wrap} pt-7`}>
          <RowSkeleton />
        </div>
      </Loading>
    </>
  );
}
