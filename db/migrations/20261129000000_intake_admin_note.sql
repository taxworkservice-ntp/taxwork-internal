-- Staff-only internal note on a prospect intake submission. Kept separate from
-- the prospect's own `notes` and never shown in client-facing evidence.
-- Apply manually (psql / Neon SQL editor), see MASTER.md §10.

alter table public.intake_submissions
  add column if not exists admin_note text,
  add column if not exists admin_note_updated_at timestamptz,
  add column if not exists admin_note_updated_by text;
