import {SignIn} from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="container is-flex is-justify-content-center">
      <SignIn />
    </div>
  );
}
