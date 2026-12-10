# ronuv

A one-page interactive portfolio: a cat on a grassy hill.

## Files

- `index.html`: the page structure
- `style.css`: all styling
- `script.js`: scenes, interactions, smoke, weather, sound, games
- `content.js`: the text of every page (edit this to change what pages say)
- `config.js`: backend settings (Supabase URL and key)
- `assets/`: images
- `build-single-file.py`: optional, bundles everything into one HTML file

Run: open `index.html`, or `python3 -m http.server 8000`.

## Shared leaderboard and contact messages (free, Supabase)

1. Open your project, go to SQL Editor and run:

   ```sql
   create table if not exists scores(id bigint generated always as identity primary key, game text not null, name text not null, score int not null, created_at timestamptz default now());
   alter table scores enable row level security;
   create policy "scores read" on scores for select using (true);
   create policy "scores add" on scores for insert with check (score between 0 and 1000 and char_length(name) <= 12);

   create table if not exists messages(id bigint generated always as identity primary key, kind text, name text, reply text, body text not null, created_at timestamptz default now());
   alter table messages enable row level security;
   create policy "messages add" on messages for insert with check (char_length(body) between 2 and 1000 and char_length(coalesce(name,'')) <= 40 and char_length(coalesce(reply,'')) <= 80);

   grant select, insert on public.scores to anon;
   grant insert on public.messages to anon;
   ```

   The messages table has no read policy, so visitors can send but never read. You read messages in the Supabase dashboard (Table Editor > messages).

2. Click **Connect** in the Supabase dashboard (or go to Project Settings > API Keys) and copy the publishable key (`sb_publishable_...`, called `anon public` on older projects) into `key` in `config.js`. Never use a secret or `service_role` key in the page.
