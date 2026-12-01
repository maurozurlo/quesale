"use client";

import {useRouter} from "next/navigation";
import {useState} from "react";
import classNames from "classnames";

import "./Login.scss";

/** Mock login: both providers just send you to the signup form, as in the Astro site. */
export default function LoginModal() {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  const close = () => setIsOpen(false);
  const goToSignup = () => {
    close();
    router.push("/signup");
  };

  return (
    <>
      <button className="primary-button" type="button" onClick={() => setIsOpen(true)}>
        Ingresar
      </button>

      <div className={classNames("modal", {"is-active": isOpen})}>
        <div className="modal-background" onClick={close} />
        <div className="modal-content animate">
          <div className="modal-header">
            <span />
            <button aria-label="Cerrar" className="close-modal" onClick={close}>
              &times;
            </button>
          </div>

          <div className="form-group">
            <h3>Ingresar con</h3>
            <button className="facebook-button" type="button" onClick={goToSignup}>
              Facebook
            </button>
            <button className="google-button" type="button" onClick={goToSignup}>
              Google
            </button>
          </div>

          <div className="modal-footer">
            <button className="outline-button" type="button" onClick={close}>
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
