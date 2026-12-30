import React, { useEffect, useState } from "react";
import App from "./App.jsx";
import AuthScreen from "./AuthScreen.jsx";
import { api, SESSION_EXPIRED } from "./api.js";
import "./auth.css";

/** Decide entre a tela de login e o sistema. */
export default function Root() {
  const [user, setUser] = useState(undefined); // undefined = verificando sessão
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api
      .me()
      .then((me) => setUser(me))
      .catch(() => {
        setUser(null);
        setNotice("Não foi possível falar com o servidor.");
      });

    const onExpired = () => {
      setUser(null);
      setNotice("Sua sessão expirou. Entre novamente.");
    };
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, []);

  const logout = async () => {
    try {
      await api.logout();
      setUser(null);
      setNotice("Você saiu da sua conta.");
    } catch (err) {
      window.alert(`Não foi possível sair: ${err.message}`);
    }
  };

  if (user === undefined) {
    return <div className="empty-state" style={{ paddingTop: 120 }}>Carregando...</div>;
  }
  if (!user) {
    return (
      <AuthScreen
        notice={notice}
        onAuthenticated={(logged) => {
          setNotice("");
          setUser(logged);
        }}
      />
    );
  }
  return <App key={user.id} user={user} onLogout={logout} />;
}