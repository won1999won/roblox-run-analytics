import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {/* ✅ 라우팅을 쓰려면 BrowserRouter로 앱을 감싸야 함 */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);