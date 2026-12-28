// The Chiron pages, shared by the navbar menu and the footer. The menu only renders its links
// while open, so the footer is what lets search engines find these pages from every page.
export const CHIRON_LINKS = [
  { to: "/chiron-taxi-software", label: "Chiron Taxi Software" },
  { to: "/chiron-ritregistratie", label: "Chiron Ritregistratie" },
  { to: "/chiron-ready-taxi", label: "Chiron Ready Checklist" },
  { to: "/chiron-wetgeving", label: "Chiron Wetgeving" },
  { to: "/chiron-koppeling", label: "Chiron API Koppeling" },
] as const;
