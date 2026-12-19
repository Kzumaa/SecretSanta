import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const roomStatusEnum = pgEnum('room_status', ['OPEN', 'DRAWING', 'DRAWN']);

export const rooms = pgTable('rooms', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  budget: text('budget').notNull().default(''),
  eventDate: text('event_date').notNull().default(''),
  drawAt: timestamp('draw_at', { withTimezone: true }).notNull(),
  timezone: text('timezone').notNull().default('UTC'),
  status: roomStatusEnum('status').notNull().default('OPEN'),
  adminTokenHash: text('admin_token_hash').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  drawnAt: timestamp('drawn_at', { withTimezone: true }),
});

export const participants = pgTable(
  'participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email').notNull(),
    wishlist: text('wishlist').notNull().default(''),
    isVerified: boolean('is_verified').notNull().default(false),
    otpCodeHash: text('otp_code_hash'),
    otpExpiresAt: timestamp('otp_expires_at', { withTimezone: true }),
    otpAttempts: integer('otp_attempts').notNull().default(0),
    otpLastSentAt: timestamp('otp_last_sent_at', { withTimezone: true }),
    emailSentAt: timestamp('email_sent_at', { withTimezone: true }),
    openedAt: timestamp('opened_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('participants_room_email_idx').on(table.roomId, table.email),
  ]
);

export const assignments = pgTable(
  'assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    giverId: uuid('giver_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    receiverId: uuid('receiver_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    revealTokenHash: text('reveal_token_hash').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('assignments_room_giver_idx').on(table.roomId, table.giverId),
    uniqueIndex('assignments_room_receiver_idx').on(table.roomId, table.receiverId),
  ]
);

export type Room = typeof rooms.$inferSelect;
export type Participant = typeof participants.$inferSelect;
export type Assignment = typeof assignments.$inferSelect;
