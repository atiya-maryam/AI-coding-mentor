import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

// A minimal stand-in for the parts of Supabase that the migration depends on.
const supabaseStub = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

const alice = "00000000-0000-4000-8000-00000000000a";
const bob = "00000000-0000-4000-8000-00000000000b";

async function setup() {
  const db = new PGlite();
  await db.exec(supabaseStub);
  const dir = join(import.meta.dirname, "..", "supabase", "migrations");
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, file), "utf8"));
  await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, $2), ($3, '{}')`, [
    alice,
    JSON.stringify({ full_name: "Alice" }),
    bob,
  ]);
  return db;
}

async function as(db: PGlite, user: string | null, sql: string, params: unknown[] = []) {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? ""]);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try {
    return await db.query<Record<string, unknown>>(sql, params);
  } finally {
    await db.exec("reset role");
  }
}

test("migration creates profiles on signup and enforces owner-only access", async () => {
  const db = await setup();

  const own = await as(db, alice, "select id, display_name from public.profiles");
  assert.deepEqual(own.rows, [{ id: alice, display_name: "Alice" }]);

  await as(
    db,
    alice,
    `insert into public.exercise_attempts (exercise_id, topic, passed, passed_cases, total_cases)
     values ('even', 'Conditions', false, 2, 4)`,
  );
  await as(db, alice, `insert into public.learning_progress (exercise_id) values ('even')`);
  await as(
    db,
    alice,
    `insert into public.mistakes (exercise_id, topic, input, expected, actual)
     values ('even', 'Conditions', '4', 'true', 'false')`,
  );
  const session = await as(
    db,
    alice,
    `insert into public.chat_sessions (language, goal, profile) values ('Python', 'debug', '{}') returning id`,
  );
  const sessionId = session.rows[0].id;
  await as(db, alice, `insert into public.chat_messages (session_id, role, content) values ($1, 'user', 'Hi')`, [
    sessionId,
  ]);

  for (const table of ["exercise_attempts", "learning_progress", "mistakes", "chat_sessions", "chat_messages"]) {
    assert.equal((await as(db, alice, `select * from public.${table}`)).rows.length, 1, table);
    assert.equal((await as(db, bob, `select * from public.${table}`)).rows.length, 0, table);
  }
  assert.equal((await as(db, bob, "select * from public.profiles")).rows.length, 1);

  // Bob cannot write rows for Alice or attach messages to her session.
  await assert.rejects(
    as(db, bob, `insert into public.exercise_attempts (user_id, exercise_id, topic, passed, passed_cases, total_cases)
      values ($1, 'even', 'Conditions', true, 4, 4)`, [alice]),
  );
  await assert.rejects(
    as(db, bob, `insert into public.chat_messages (session_id, role, content) values ($1, 'user', 'x')`, [sessionId]),
  );
  const updated = await as(db, bob, `update public.profiles set display_name = 'Hacked' where id = $1 returning id`, [
    alice,
  ]);
  assert.equal(updated.rows.length, 0);

  // Anonymous visitors cannot read anything.
  await assert.rejects(as(db, null, "select * from public.profiles"));
  await assert.rejects(as(db, null, "select * from public.exercise_attempts"));

  // Constraints reject invalid values.
  await assert.rejects(as(db, alice, `update public.profiles set theme = 'neon' where id = $1`, [alice]));
  await db.close();
});
