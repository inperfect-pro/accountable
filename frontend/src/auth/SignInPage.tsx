import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Field } from "../components/Form";
import rail from "../components/IconRail.module.css";
import { signIn, type Samples } from "./session";
import styles from "./SignInPage.module.css";

export function SignInPage({ samples, ended }: { samples?: Samples; ended?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | undefined>(
    ended ? "You've been signed out. Sign in again." : undefined,
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    setMessage(undefined);
    if (!email.trim() || !password) return;
    setPending(true);
    setMessage(await signIn(email, password));
    setPending(false);
  }

  return (
    <main className={styles.page}>
      <section className={`panel ${styles.card}`}>
        <span className={rail.mark}>
          <Check size={18} strokeWidth={3} aria-hidden />
        </span>
        <h1>Sign in to Accountable</h1>
        <p className={styles.accent}>Your customers and sales in one place</p>
        <form onSubmit={submit} noValidate>
          <Field label="Email" error={attempted && !email.trim() ? "Enter your email." : undefined}>
            {(input) => (
              <input
                {...input}
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <Field label="Password" error={attempted && !password ? "Enter your password." : undefined}>
            {(input) => (
              <input
                {...input}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
          {message && <p role="alert">{message}</p>}
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Signing in" : "Sign in"}
          </button>
        </form>
        <p className={styles.help}>No account, or forgot your password? Ask the person who runs your Accountable.</p>
        {samples && (
          <div className={styles.samples}>
            <h2>Sample teammates</h2>
            {samples.teammates.map((address) => (
              <button
                key={address}
                type="button"
                disabled={pending}
                onClick={() => {
                  setEmail(address);
                  setPassword(samples.password);
                  setMessage(undefined);
                }}
              >
                {address}
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
