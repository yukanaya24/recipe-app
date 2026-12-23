import { AuthPage } from "@/components/auth-page";
import { FormSkeleton, Loading } from "@/components/loading";

export default function SignUpPageLoading() {
  return (
    <Loading>
      <AuthPage title="登録する" color="melon" mates={["tomato", "ninjin", "corn"]}>
        <FormSkeleton />
      </AuthPage>
    </Loading>
  );
}
