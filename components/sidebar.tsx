"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/colaboradores", label: "Colaboradores", icon: "pessoas" },
  { href: "/configuracao", label: "Configuração", icon: "ajuste" },
  { href: "/escala", label: "Escala", icon: "calendario" },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span>E</span>
        </div>
        <div className="brand-copy">
          <p className="brand-kicker">Sistema</p>
          <p className="brand-title">Escala</p>
        </div>
      </div>

      <p className="nav-label">Navegação</p>
      <nav aria-label="Principal">
        <ul className="nav-list">
          {items.map((item) => {
            const active = pathname.startsWith(item.href);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={active ? "nav-link is-active" : "nav-link"}
                  aria-current={active ? "page" : undefined}
                >
                  <span className="nav-icon" aria-hidden="true">
                    {item.icon === "pessoas" ? (
                      <IconePessoas />
                    ) : item.icon === "ajuste" ? (
                      <IconeAjuste />
                    ) : (
                      <IconeCalendario />
                    )}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="sidebar-foot">
        <p>
          <span className="pulse" aria-hidden="true" />
          Gestão de escala
        </p>
      </div>
    </aside>
  );
}

function IconePessoas() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="6" cy="5" r="2.1" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M2.4 12.2c.5-1.8 1.9-2.7 3.6-2.7s3.1.9 3.6 2.7"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="11.2" cy="5.4" r="1.6" stroke="currentColor" strokeWidth="1.3" />
      <path d="M10.2 9.6c1.3.1 2.3.7 2.8 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function IconeCalendario() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="2.4" y="3.4" width="11.2" height="10.2" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2.4 6.6h11.2M5.4 2.2v2.2M10.6 2.2v2.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function IconeAjuste() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="2.1" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 1.7v1.7M8 12.6v1.7M1.7 8h1.7M12.6 8h1.7M3.5 3.5l1.2 1.2M11.3 11.3l1.2 1.2M12.5 3.5l-1.2 1.2M4.7 11.3l-1.2 1.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
