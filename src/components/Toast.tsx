"use client";

import React, { useEffect } from "react";

interface ToastProps {
  message: string;
  type?: "success" | "error";
  onClose: () => void;
}

const Toast: React.FC<ToastProps> = ({
  message,
  type = "success",
  onClose,
}) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 2800);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      role="status"
      className={`fixed top-24 md:top-6 right-4 md:right-6 z-50 max-w-[calc(100vw-2rem)] md:max-w-sm rounded-xl border px-4 py-3 text-sm font-semibold text-white shadow-xl transition ${
        type === "success"
          ? "border-emerald-500 bg-emerald-600"
          : "border-rose-500 bg-rose-600"
      }`}
    >
      {message}
    </div>
  );
};

export default Toast;
