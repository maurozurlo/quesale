import type {Metadata} from "next";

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
        <Navbar />
        <section className="section">{children}</section>

        <footer className="footer">
          <div className="content has-text-centered">
            <p>
              <strong>Hecho con 🩸😓😢</strong> <br />
              por <a href="https://maurozurlo.com">El Miauro</a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
