# ronuv

My developer portfolio, in two versions you can switch between with a pull cord.

**Live:** https://ronuv.github.io/portfolio/

## The two versions

- **Playful** (`playful.html`): a one-page interactive scene with a smoking cat on a grassy hill.
  Pages for about, now, skills, side projects and contact, plus day and night, weather, fireflies,
  ambient sound, two mini games with a shared leaderboard, and a settings page (press `S`) for
  sound, animations, smoke, wind and rain or snow.
- **Friendly** (`index.html`, the page you land on): a calm, formal one-pager for recruiters. A tile menu (selected
  work, profile, toolkit, contact) where each section opens in place, with a contact form that
  sends to the same inbox as the playful version.

## Pull cord

A cord hangs from the top of each page: on the left edge of the playful version and on the right
edge of the friendly one. Pull it (or click it, or use the keyboard) to switch versions with a
sweep transition. It is a drop-in script, configured with `data-` attributes:

```html
<link rel="stylesheet" href="cord.css" />
<script
  src="cord.js"
  data-href="index.html"
  data-side="left"
  data-color="#f5efe3"
  data-label="Switch to the friendly version of this portfolio"
  data-tip="Pull me"
></script>
```

Load it in `<head>` without `defer`, so the arrival transition covers the page before it paints.

## Files

- `playful.html`, `style.css`, `script.js`: the playful version (scenes, interactions, smoke,
  weather, sound, games, settings)
- `content.js`: the text of every page in the playful version (edit this to change what pages say)
- `contact-text.js`: the contact box text in the playful version (topic buttons, placeholder
  ideas and error messages)
- `index.html`, `friendly.css`, `friendly.js`: the friendly version (the landing page)
- `friendly.html`: redirects to `index.html`, so old links still work
- `cord.js`, `cord.css`: the pull cord that switches between the two
- `config.js`: backend settings (Supabase URL and key), shared by both versions
- `assets/`: images
- `build-single-file.py`: optional, bundles the playful version into one HTML file

Run: open `index.html`, or `python3 -m http.server 8000`. The live site is served by GitHub Pages.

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
