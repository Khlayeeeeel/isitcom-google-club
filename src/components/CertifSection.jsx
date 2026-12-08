import { useEffect, useRef, useState } from "react";
import { submitCertifRegistration } from "../lib/supabaseRest";

const initialValues = { name: "", workshop: "", email: "" };

export default function CertifSection({ settings }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState(false);
  const firstField = useRef(null);

  // The lock comes from the database (site_settings), never from this file.
  const isOpen = settings?.certif_registration_open !== false;
  const closedMessage = settings?.certif_closed_message
    || "Certificate registration is currently closed. Follow our channels to know when it opens again.";

  // The form closes by itself when an admin locks registration.
  const isModalOpen = open && isOpen;

  useEffect(() => {
    if (!isModalOpen) return;
    document.body.classList.add("certif-open");
    const onKeyDown = event => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    firstField.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("certif-open");
    };
  }, [isModalOpen]);

  const reset = () => {
    setValues(initialValues);
    setErrors({});
    setSubmitError("");
    setSuccess(false);
  };

  const close = () => {
    setOpen(false);
    reset();
  };

  const update = event => {
    const { name, value } = event.target;
    setValues(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: "" }));
    setSubmitError("");
  };

  const validate = () => {
    const next = {};
    if (!values.name.trim()) next.name = "This field is required.";
    if (!values.workshop.trim()) next.workshop = "This field is required.";
    if (!values.email.trim()) next.email = "This field is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) next.email = "Enter a valid email address.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async event => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!validate()) {
      document.querySelector("#certif-form [aria-invalid='true']")?.focus();
      return;
    }
    setIsSubmitting(true);
    setSubmitError("");
    try {
      await submitCertifRegistration(values);
      setSuccess(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "We could not send your registration. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <section className="certif-section" id="certif" data-section="Certif">
        <div className="shell">
          <div className="certif-card">
            <div>
              <span className="eyebrow">Workshop certificate</span>
              <h2 className="certif-title">Workshop certif registration.</h2>
              <p className="certif-copy">Attended a workshop? Add your full name, the workshop name and your email so we can send your certificate.</p>
            </div>
            {isOpen ? (
              <button className="button magnetic" type="button" data-cursor="Register" onClick={() => setOpen(true)}>
                Register <span className="button-arrow" aria-hidden="true">↗</span>
              </button>
            ) : (
              <div className="certif-locked">
                <span className="certif-lock-badge">Registration locked</span>
                <p>{closedMessage}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {isModalOpen && (
        <div className="certif-backdrop" onMouseDown={event => event.target === event.currentTarget && close()}>
          <div className="certif-modal" role="dialog" aria-modal="true" aria-labelledby="certif-modal-title">
            <button className="certif-close" type="button" aria-label="Close form" onClick={close}>×</button>
            {!success ? (
              <form className="certif-form" id="certif-form" noValidate onSubmit={submit}>
                <h3 id="certif-modal-title">Certif registration</h3>
                <p className="certif-hint">Full name, workshop name and email.</p>
                <div className="field">
                  <label htmlFor="certif-name">Full name</label>
                  <input
                    id="certif-name"
                    name="name"
                    ref={firstField}
                    autoComplete="name"
                    maxLength={120}
                    value={values.name}
                    onChange={update}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby="certif-name-error"
                  />
                  <span className="error" id="certif-name-error">{errors.name || ""}</span>
                </div>
                <div className="field">
                  <label htmlFor="certif-workshop">Workshop name</label>
                  <input
                    id="certif-workshop"
                    name="workshop"
                    maxLength={160}
                    value={values.workshop}
                    onChange={update}
                    aria-invalid={Boolean(errors.workshop)}
                    aria-describedby="certif-workshop-error"
                  />
                  <span className="error" id="certif-workshop-error">{errors.workshop || ""}</span>
                </div>
                <div className="field">
                  <label htmlFor="certif-email">Email</label>
                  <input
                    id="certif-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    maxLength={320}
                    value={values.email}
                    onChange={update}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby="certif-email-error"
                  />
                  <span className="error" id="certif-email-error">{errors.email || ""}</span>
                </div>
                {submitError && <p className="form-submit-error" role="alert">{submitError}</p>}
                <button className="button certif-submit" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Sending…" : "Send registration"}
                </button>
              </form>
            ) : (
              <div className="certif-done" aria-live="polite">
                <div className="success-check">✓</div>
                <h3>Registration received.</h3>
                <p>Thank you. We will use your details for the workshop certificate.</p>
                <button className="button" type="button" onClick={close}>Close</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
