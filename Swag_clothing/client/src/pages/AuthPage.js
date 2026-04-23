// src/pages/AuthPage.js
import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import "./AuthPage.css";

export default function AuthPage() {
  const [isRightPanelActive, setIsRightPanelActive] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [registerForm, setRegisterForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSignIn = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      console.log("Attempting login with:", { email: loginForm.email, password: loginForm.password ? "***" : "empty" });

      // Validate fields locally
      if (!loginForm.email || !loginForm.password) {
        throw new Error("Please enter both email and password");
      }

      const result = await login(loginForm.email, loginForm.password);
      console.log("Login successful, result:", result);
      if (!result || !result.user) {
        throw new Error("Login failed: No user data returned");
      }
      if (loginForm.email === "admin@swag.com") {
        navigate("/admin-dashboard/overview");
      } else {
        navigate("/");
      }
    } catch (err) {
      // Get detailed error message from response
      const errorMsg = err?.response?.data?.message || err?.response?.data?.msg || err?.message || "Login failed";
      console.error("Login error:", errorMsg, "Full error:", err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Validate fields locally
      if (!registerForm.name || !registerForm.email || !registerForm.password) {
        throw new Error("Please fill in all fields");
      }

      if (registerForm.password.length < 6) {
        throw new Error("Password must be at least 6 characters");
      }

      console.log("Attempting registration with:", { name: registerForm.name, email: registerForm.email, password: "***" });
      await register(registerForm.name, registerForm.email, registerForm.password);
      console.log("Registration successful");
      navigate("/");
    } catch (err) {
      // Get detailed error message from response
      const errorMsg = err?.response?.data?.message || err?.response?.data?.msg || err?.message || "Registration failed";
      console.error("Register error:", errorMsg, "Full error:", err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className={`container ${isRightPanelActive ? "right-panel-active" : ""}`}>
        <div className="form-container sign-up-container">
          <form onSubmit={handleSignUp}>
            <h1>Create Account</h1>
            {error && (
              <div style={{
                background: "#fee",
                color: "#c33",
                padding: "10px 15px",
                borderRadius: "6px",
                marginBottom: "15px",
                fontSize: "14px",
                border: "1px solid #fcc"
              }}>
                {error}
              </div>
            )}
            <input
              type="text"
              placeholder="Name"
              value={registerForm.name}
              onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
              required
            />
            <input
              type="email"
              placeholder="Email"
              value={registerForm.email}
              onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={registerForm.password}
              onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
              required
            />
            <button type="submit" disabled={loading}>{loading ? "Loading..." : "Register"}</button>
          </form>
        </div>

        <div className="form-container sign-in-container">
          <form onSubmit={handleSignIn}>
            <h1>Sign In</h1>
            {error && (
              <div style={{
                background: "#fee",
                color: "#c33",
                padding: "10px 15px",
                borderRadius: "6px",
                marginBottom: "15px",
                fontSize: "14px",
                border: "1px solid #fcc"
              }}>
                {error}
              </div>
            )}
            <input
              type="email"
              placeholder="Email"
              value={loginForm.email}
              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              required
            />
            <button type="submit" disabled={loading}>{loading ? "Loading..." : "Login"}</button>
          </form>
        </div>

        <div className="overlay-container">
          <div className="overlay">
            <div className="overlay-panel overlay-left">
              <h1>Welcome Back!</h1>
              <p>Already have an account? Sign in here.</p>
              <button className="ghost" type="button" onClick={() => setIsRightPanelActive(false)}>
                Sign In
              </button>
            </div>
            <div className="overlay-panel overlay-right">
              <h1>Hello, Swaggers!</h1>
              <p>Enter your details and start your journey with us</p>
              <button className="ghost" type="button" onClick={() => setIsRightPanelActive(true)}>
                Register
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
