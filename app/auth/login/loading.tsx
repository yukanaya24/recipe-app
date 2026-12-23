import { AuthPage } from "@/components/auth-page";
import { FormSkeleton, Loading } from "@/components/loading";

export default function LoginPageLoading() {
  return (
    <Loading>
      <AuthPage title="ログイン" color="soda" mates={["onigiri", "tamago", "sakana"]}>
        <FormSkeleton />
      </AuthPage>
    </Loading>
  );
}
