const routesByRole = {
  client: ["/search", "/messages", "/jobs", "/payments", "/contracts", "/profile"],
  fundi: ["/fundi/profile", "/messages", "/jobs", "/payments", "/internship", "/profile", "/faq"],
};

export function isWorkspaceDestination(pathname: string | null, role?: string) {
  if (!pathname || (role !== "client" && role !== "fundi")) return false;
  return routesByRole[role].some((route) => pathname === route || pathname.startsWith(`${route}/`));
}
