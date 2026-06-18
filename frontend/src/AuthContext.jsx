import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On load (or when the token changes), fetch the current user.
  useEffect(() => {
    let active = true;
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    api
      .me(token)
      .then((data) => active && setUser(data.user))
      .catch(() => {
        // Token invalid/expired — clear it.
        if (active) {
          localStorage.removeItem("token");
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token]);

  function loginSuccess({ token, user }) {
    localStorage.setItem("token", token);
    setToken(token);
    setUser(user);
  }

  function logout() {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }

  // Logs out of every device by invalidating all tokens on the server,
  // then clears this device too.
  async function logoutEverywhere() {
    if (token) {
      try {
        await api.logoutAll(token);
      } catch {
        // Even if the call fails, clear locally below.
      }
    }
    logout();
  }

  // Re-fetches the current user (e.g. after resending/confirming verification).
  async function refreshUser() {
    if (!token) return;
    try {
      const data = await api.me(token);
      setUser(data.user);
    } catch {
      logout();
    }
  }

  return (
    <AuthContext.Provider
      value={{ token, user, loading, loginSuccess, logout, logoutEverywhere, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
