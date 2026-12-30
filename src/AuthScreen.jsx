import React, { useState } from "react";
import { api } from "./api.js";

const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRENGTH = ["Muito fraca", "Fraca", "Razoável", "Boa", "Forte"];

function passwordScore(password) {
  if (password.length < 8) return 0;
  return [
    true,
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password) && /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
}

function validate(mode, form) {
  const errors = {};
  if (mode === "register" && form.name.trim().length < 2) errors.name = "Informe seu nome.";
  if (!EMAIL_RE.test(form.email.trim())) errors.email = "Informe um e-mail válido.";
  if (!form.password) errors.password = "Informe a senha.";
  if (mode === "register") {
    if (form.password.length < 8) errors.password = "Use pelo menos 8 caracteres.";
    else if (form.password.length > 72) errors.password = "Senha longa demais.";
    if (form.confirm !== form.password) errors.confirm = "As senhas não são iguais.";
  }
  return errors;
}

/** Pequena grade de demonstração: cada clique alterna trabalho/folga. */
function DemoWeek() {
  const [rows, setRows] = useState([
    { name: "Ana", off: [2, 6] },
    { name: "Bruno", off: [0, 5] },
    { name: "Carla", off: [3, 4] },
  ]);

  const toggle = (row, day) =>
    setRows((prev) =>
      prev.map((r, i) =>
        i !== row ? r : { ...r, off: r.off.includes(day) ? r.off.filter((d) => d !== day) : [...r.off, day] }
      )
    );

  return (
    <div className="demo">
      <div className="demo-row demo-head">
        <span />
        {DAYS.map((d) => <span key={d}>{d}</span>)}
      </div>
      {rows.map((r, row) => (
        <div className="demo-row" key={r.name}>
          <span className="demo-name">{r.name}</span>
          {DAYS.map((d, day) => {
            const off = r.off.includes(day);
            return (
              <button type="button" key={d} className={`demo-cell ${off ? "off" : ""}`}
                aria-label={`${r.name}, ${d}: ${off ? "folga" : "trabalho"}`}
                onClick={() => toggle(row, day)}>
                {off ? "F" : "T"}
              </button>
            );
          })}
        </div>
      ))}
      <div className="demo-row demo-total">
        <span className="demo-name">Efetivo</span>
        {DAYS.map((d, day) => (
          <span key={d}>{rows.filter((r) => !r.off.includes(day)).length}</span>
        ))}
      </div>
    </div>
  );
}

function Field({ id, label, error, children }) {
  return (
    <div className={`auth-field ${error ? "invalid" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <span className="field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

export default function AuthScreen({ notice, onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");

  const isRegister = mode === "register";
  const errors = validate(mode, form);
  const score = passwordScore(form.password);

  const inputProps = (name) => ({
    id: name,
    name,
    value: form[name],
    disabled: busy,
    "aria-invalid": Boolean(touched[name] && errors[name]),
    onChange: (e) => {
      setForm((f) => ({ ...f, [name]: e.target.value }));
      setServerError("");
    },
    onBlur: () => form[name] && setTouched((t) => ({ ...t, [name]: true })),
  });

  const passwordKeys = {
    onKeyDown: (e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false),
    onKeyUp: (e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false),
  };

  const switchMode = (next) => {
    setMode(next);
    setTouched({});
    setServerError("");
    setForm((f) => ({ ...f, password: "", confirm: "" }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, confirm: true });
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    setBusy(true);
    setServerError("");
    try {
      const email = form.email.trim();
      const user = isRegister
        ? await api.register({ name: form.name.trim(), email, password: form.password })
        : await api.login({ email, password: form.password });
      onAuthenticated(user);
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  };

  const shown = (name) => (touched[name] ? errors[name] : undefined);

  return (
    <div className="auth-page">
      <section className="auth-aside">
        <div className="auth-brand"><span className="brand-icon">EA</span> Escala App</div>
        <h1>Escalas e férias da equipe em um só lugar.</h1>
        <p>Experimente: clique nos dias para alternar entre trabalho e folga.</p>
        <DemoWeek />
      </section>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-tabs">
            <button type="button" className={!isRegister ? "active" : ""} disabled={busy}
              onClick={() => switchMode("login")}>Entrar</button>
            <button type="button" className={isRegister ? "active" : ""} disabled={busy}
              onClick={() => switchMode("register")}>Criar conta</button>
          </div>

          <h2>{isRegister ? "Crie sua conta" : "Bem-vindo de volta"}</h2>

          {notice && !serverError && <div className="auth-notice" role="status">{notice}</div>}
          {serverError && <div className="auth-error" role="alert">{serverError}</div>}

          <form onSubmit={submit} noValidate>
            {isRegister && (
              <Field id="name" label="Nome" error={shown("name")}>
                <input {...inputProps("name")} autoComplete="name" />
              </Field>
            )}

            <Field id="email" label="E-mail" error={shown("email")}>
              <input {...inputProps("email")} type="email" autoComplete="username" placeholder="voce@empresa.com" />
            </Field>

            <Field id="password" label="Senha" error={shown("password")}>
              <div className="password-wrap">
                <input {...inputProps("password")} {...passwordKeys}
                  type={showPassword ? "text" : "password"}
                  autoComplete={isRegister ? "new-password" : "current-password"} />
                <button type="button" className="reveal" onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? "Ocultar" : "Mostrar"}
                </button>
              </div>
            </Field>
            {capsLock && <div className="caps-warning">Caps Lock está ativado.</div>}

            {isRegister && (
              <>
                <div className={`strength level-${score}`}>
                  <div className="strength-bars"><i /><i /><i /><i /></div>
                  <span>{form.password ? STRENGTH[score] : "Mínimo de 8 caracteres"}</span>
                </div>
                <Field id="confirm" label="Confirmar senha" error={shown("confirm")}>
                  <input {...inputProps("confirm")} {...passwordKeys}
                    type={showPassword ? "text" : "password"} autoComplete="new-password" />
                </Field>
              </>
            )}

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy && <span className="spinner" />}
              {busy ? "Aguarde..." : isRegister ? "Criar conta" : "Entrar"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}