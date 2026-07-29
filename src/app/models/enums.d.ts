type Sex = "MALE" | "FEMALE";

type MemberStatus = "ACTIVE" | "SUSPENDED" | "BANNED";

type CourseStatus = "OPEN" | "FULL" | "COMPLETED" | "CANCELLED";

type ReservationStatus = "CONFIRMED" | "CANCELLED";

// Ruolo del chiamante esposto da GET /profile/me. Derivato dal tipo dell'account lato server
// (isAdmin → ADMIN, sottotipo Coach → COACH, Member → USER), senza il prefisso ROLE_ di Spring.
// Unica fonte per il guard di ruolo e il redirect post-login (21a).
type Role = "USER" | "COACH" | "ADMIN";
