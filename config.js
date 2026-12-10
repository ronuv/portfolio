// Backend settings (Supabase). The anon key is public by design; the database rules protect your data.
// Fill in `key` (Project Settings > API > anon public) after running the SQL in README.md.
const LB = {
  url: 'https://ttkjxbfxuggngysgodvv.supabase.co',
  key: 'sb_publishable_YQP80flocc8bXAGa0451og_PdVPv8vT',
  table: 'scores', // leaderboard
  msgTable: 'messages', // contact messages (insert-only, only you can read them)
};
