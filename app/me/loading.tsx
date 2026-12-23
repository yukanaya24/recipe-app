import { FormSkeleton, Loading } from "@/components/loading";
import { Frill } from "@/components/mate";
import { Nav } from "@/components/nav";
import { BackLink, narrow } from "@/components/ui";

export default function MeLoading() {
  return (
    <>
      <Nav />
      <Loading>
        <header className="bg-soda">
          <div className={`${narrow} flex flex-col items-start gap-3 pt-3 pb-5`}>
            <BackLink href="/recipes">一覧</BackLink>
            <h1 className="text-[29px]">わたしの設定</h1>
          </div>
        </header>
        <Frill color="soda" />
        <div className={`${narrow} pt-6`}>
          <FormSkeleton />
        </div>
      </Loading>
    </>
  );
}
