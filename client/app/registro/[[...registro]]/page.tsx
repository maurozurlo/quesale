import {SignUp} from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="container is-flex is-justify-content-center">
      <SignUp />
    </div>
  );
}
