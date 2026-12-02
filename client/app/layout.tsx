import type {Metadata} from "next";

import {ClerkProvider} from "@clerk/nextjs";
import {esUY} from "@clerk/localizations";

import "bulma/css/bulma.min.css";
import "bulma-list/css/bulma-list.css";
import "@/styles/globals.scss";
import "@/components/Button.scss";

import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Que sale?",
  description: "Eventos culturales en la Ciudad Autónoma de Buenos Aires",
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="es">
      <body>
        <ClerkProvider
          afterSignOutUrl="/"
          appearance={{variables: {colorPrimary: "#4e1d11"}}}
          localization={esUY}
          signInUrl="/ingresar"
          signUpFallbackRedirectUrl="/perfil"
          signUpUrl="/registro"
        >
          <Navbar />
          <section className="section site-main">{children}</section>

          <footer className="footer py-3">
            <div className="content has-text-centered">
              <p>
                <strong>Hecho con 🩸😓😢</strong> <br />
                por <a href="https://maurozurlo.com">El Miauro</a>
              </p>
            </div>
          </footer>
        </ClerkProvider>
      </body>
    </html>
  );
}
