type Sex = "MALE" | "FEMALE";

type MemberStatus = "ACTIVE" | "SUSPENDED" | "BANNED";

// Stato di una séance, come nel backend. "Piena" non è uno stato: si calcola dai posti.
type CourseStatus = "OPEN" | "COMPLETED" | "CANCELLED";

type ReservationStatus = "CONFIRMED" | "CANCELLED";

// Stato di un coach. Un coach che lascia il club diventa INACTIVE (non si cancella: ha delle séance).
type CoachStatus = "ACTIVE" | "INACTIVE";

// Ruolo restituito da GET /profile/me.
type Role = "USER" | "COACH" | "ADMIN";
