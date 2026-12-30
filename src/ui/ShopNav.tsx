const icons = {
  Home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  Search: "M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0 M15 15L21 21",
  Cart: "M2 3H5L8 15H19L22 6H6 M10 20a1 1 0 1 1-2 0a1 1 0 1 1 2 0 M20 20a1 1 0 1 1-2 0a1 1 0 1 1 2 0",
  "Shopping list": "M4 3H20V21H4Z M8 8H16 M8 12H16 M8 16H13",
};
export function ShopNav({
  active,
  count = 0,
  open,
  t = (s) => s,
  guest = false,
}: {
  active: string;
  count?: number;
  open: (key: string) => void;
  t?: (key: string) => string;
  guest?: boolean;
}) {
  return (
    <nav
      aria-label={guest ? "Guest shortcuts" : "Shopping"}
      className={(guest ? "guestNav" : "customerNav") + " shopNav"}
    >
      {Object.entries(icons).map(([name, path]) => (
        <button
          type="button"
          key={name}
          aria-label={t(name)}
          aria-current={name === active ? "page" : undefined}
          aria-description={name === "Cart" ? count + " items" : undefined}
          onClick={() => {
            open(name);
            if (name === "Search")
              requestAnimationFrame(() => {
                const input =
                  document.querySelector<HTMLInputElement>(
                    "input[type=search]",
                  );
                input?.focus();
                input?.scrollIntoView({ block: "center" });
              });
          }}
        >
          <svg
            width="21"
            height="21"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={path} />
          </svg>
          {t(name === "Shopping list" ? "My List" : name)}
          {name === "Cart" && count > 0 && (
            <span aria-hidden="true">{count}</span>
          )}
        </button>
      ))}
    </nav>
  );
}
