import "@/styles/signup.scss";

import SignupForm from "@/components/SignupForm";

export default function SignupPage() {
  return (
    <div className="container is-primary-background">
      <h1 className="is-size-3 has-text-weight-semibold">Completa tu perfil</h1>
      <SignupForm />
    </div>
  );
}
