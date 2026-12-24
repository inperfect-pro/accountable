import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "../queryClient";
import { connect, offline, session, subscribe } from "./session";
import { SignInPage } from "./SignInPage";
import styles from "./SignInPage.module.css";

function Workspace({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient);
  useEffect(() => () => client.clear(), [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function SignInGate({ children }: { children: ReactNode }) {
  const current = useSyncExternalStore(subscribe, session);
  useEffect(() => {
    void connect();
  }, []);
  if (current.offline)
    return (
      <main className={styles.page}>
        <section className={`panel ${styles.card}`}>
          <p role="alert">{offline}</p>
          <button type="button" className="btn btn-primary" onClick={connect}>
            Try again
          </button>
        </section>
      </main>
    );
  if (!current.ready) return null;
  if (!current.account) return <SignInPage samples={current.samples} ended={current.ended} />;
  return <Workspace key={current.account.id}>{children}</Workspace>;
}
