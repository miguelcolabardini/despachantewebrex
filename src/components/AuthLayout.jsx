import React from "react";
import MarcaWebrex from "@/components/shared/MarcaWebrex";

export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex mb-4">
            <MarcaWebrex altura="h-12" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary mb-2">DespachanteWebrex</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center justify-center gap-2">
            {Icon && <Icon className="w-5 h-5 text-muted-foreground shrink-0" aria-hidden="true" />}
            <span>{title}</span>
          </h1>
          {subtitle && <p className="text-muted-foreground mt-2">{subtitle}</p>}
        </div>
        <div className="bg-card rounded-2xl shadow-sm border border-border p-8">
          {children}
        </div>
        {footer && (
          <p className="text-center text-sm text-muted-foreground mt-6">{footer}</p>
        )}
      </div>
    </div>
  );
}