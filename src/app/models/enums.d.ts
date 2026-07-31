type Sex = "MALE" | "FEMALE";

type MemberStatus = "ACTIVE" | "SUSPENDED" | "BANNED";

// Ciclo di vita gestionale del corso, deciso manualmente dall'admin (ADR-0004): la pienezza NON è uno
// stato ma un fatto derivato (confirmedCount >= maxParticipants), quindi niente FULL. Rispecchia l'enum
// backend CourseStatus (OPEN/COMPLETED/CANCELLED).
type CourseStatus = "OPEN" | "COMPLETED" | "CANCELLED";

type ReservationStatus = "CONFIRMED" | "CANCELLED";

// Stato gestionale del coach (ticket 16): un coach è assegnabile finché è ACTIVE, disattivato quando è
// INACTIVE. NON è MemberStatus: il coach non conosce SUSPENDED/BANNED (categorie del membre). La via
// «pulita» per ritirare un coach che ha lavorato è INACTIVE, non la DELETE fisica (vincolo FK sulle séance).
type CoachStatus = "ACTIVE" | "INACTIVE";

// Ruolo del chiamante esposto da GET /profile/me. Derivato dal tipo dell'account lato server
// (isAdmin → ADMIN, sottotipo Coach → COACH, Member → USER), senza il prefisso ROLE_ di Spring.
// Unica fonte per il guard di ruolo e il redirect post-login (21a).
type Role = "USER" | "COACH" | "ADMIN";
