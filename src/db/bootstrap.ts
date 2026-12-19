export const BOOTSTRAP_STATEMENTS: readonly string[] = [
  `DO $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'room_status') THEN
      CREATE TYPE room_status AS ENUM ('OPEN', 'DRAWING', 'DRAWN');
    END IF;
  END $$;`,

  `CREATE TABLE IF NOT EXISTS rooms (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    budget text NOT NULL DEFAULT '',
    event_date text NOT NULL DEFAULT '',
    draw_at timestamp with time zone NOT NULL,
    timezone text NOT NULL DEFAULT 'UTC',
    status room_status NOT NULL DEFAULT 'OPEN',
    admin_token_hash text NOT NULL UNIQUE,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    drawn_at timestamp with time zone
  );`,

  `CREATE TABLE IF NOT EXISTS participants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    name text NOT NULL,
    email text NOT NULL,
    wishlist text NOT NULL DEFAULT '',
    is_verified boolean NOT NULL DEFAULT false,
    otp_code_hash text,
    otp_expires_at timestamp with time zone,
    otp_attempts integer NOT NULL DEFAULT 0,
    otp_last_sent_at timestamp with time zone,
    email_sent_at timestamp with time zone,
    opened_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL DEFAULT now()
  );`,

  `CREATE UNIQUE INDEX IF NOT EXISTS participants_room_email_idx
    ON participants (room_id, email);`,

  `CREATE TABLE IF NOT EXISTS assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    giver_id uuid NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    receiver_id uuid NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    reveal_token_hash text NOT NULL UNIQUE,
    created_at timestamp with time zone NOT NULL DEFAULT now()
  );`,

  `CREATE UNIQUE INDEX IF NOT EXISTS assignments_room_giver_idx
    ON assignments (room_id, giver_id);`,

  `CREATE UNIQUE INDEX IF NOT EXISTS assignments_room_receiver_idx
    ON assignments (room_id, receiver_id);`,
];
