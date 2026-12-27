-- SAFE REFERENCE SEED ONLY
-- Contains zero personal student data, zero passwords, zero live user identities.

insert into public.organisations (id, slug, name, short_name, tradition_summary, dojo_kun)
values (
  '00000000-0000-4000-8000-000000000001',
  'koms-india',
  'Okinawa Shorin Ryu Karate Do - India',
  'KOMS',
  'Traditional Okinawan Shorin Ryu Karate Do cultivating discipline, kata precision, self-defense, mental fortitude, and moral character.',
  '[
    "Seek perfection of character (人格完成に努むること)",
    "Be faithful and sincere (誠の道を守ること)",
    "Endeavor to excel and persevere (努力の精神を養うこと)",
    "Respect etiquette and seniors (礼儀を重んずること)",
    "Refrain from violent behavior (血気の勇を戒むること)"
  ]'::jsonb
)
on conflict (slug) do nothing;

-- Official KOMS Belt Hierarchy (8 canonical levels from White to Black 1st Dan)
insert into public.belt_levels (organisation_id, rank_order, kyu_dan_label, belt_name, japanese_name, color_hex, text_color_hex, min_tenure_months, syllabus_summary, requirements)
values
  ('00000000-0000-4000-8000-000000000001', 1, '10th & 9th Kyu', 'White Belt', 'Shiro Obi', '#FFFFFF', '#121212', 3, 'Junbi Undo, basic stances (Zenkutsu / Shiko), balance, and etiquette.', '["Dojo etiquette & bow", "Basic stances", "Straight punch (Choku Zuki)"]'::jsonb),
  ('00000000-0000-4000-8000-000000000001', 2, '8th Kyu', 'Yellow Belt', 'Kiiro Obi', '#FACC15', '#121212', 3, 'Fukyugata Ichi, Gedan Barai, Jodan Uke, front kick.', '["Fukyugata Ichi", "Gedan Barai & Jodan Uke", "Mae Geri"]'::jsonb),
  ('00000000-0000-4000-8000-000000000001', 3, '7th Kyu', 'Orange Belt', 'Daidaiiro Obi', '#FB923C', '#FFFFFF', 4, 'Fukyugata Ni, Neko Ashi Dachi, five-step partner drills.', '["Fukyugata Ni", "Neko Ashi Dachi", "Gohon Kumite"]'::jsonb),
  ('00000000-0000-4000-8000-000000000001', 4, '6th Kyu', 'Green Belt', 'Midori Obi', '#16A34A', '#FFFFFF', 4, 'Pinan Shodan, side kicks, defensive evasion, basic kumite.', '["Pinan Shodan", "Yoko Geri", "Basic Kumite"]'::jsonb),
  ('00000000-0000-4000-8000-000000000001', 5, '5th Kyu', 'Blue Belt', 'Aoiro Obi', '#2563EB', '#FFFFFF', 5, 'Pinan Nidan, fluid combinations, sweeping blocks, rhythm.', '["Pinan Nidan", "Intermediate Kumite", "Mawashi Geri"]'::jsonb),
  ('00000000-0000-4000-8000-000000000001', 6, '4th Kyu', 'Purple Belt', 'Murasakiiro Obi', '#9333EA', '#FFFFFF', 6, 'Pinan Sandan, counter offense, close-quarter strikes, breathing.', '["Pinan Sandan", "Wrist releases", "Counter drills"]'::jsonb),
  ('00000000-0000-4000-8000-000000000001', 7, '3rd–1st Kyu', 'Brown Belt', 'Chairo Obi', '#854D0E', '#FFFFFF', 9, 'Pinan Yondan/Godan, Naihanchi Shodan, advanced Bunkai applications.', '["Pinan Yondan & Godan", "Naihanchi Shodan", "Bunkai analysis"]'::jsonb),
  ('00000000-0000-4000-8000-000000000001', 8, '1st Dan (Shodan)', 'Black Belt', 'Kuro Obi', '#121212', '#C8A951', 12, 'Passai Dai, Kusanku, Kobudo fundamentals, leadership & Shorin Ryu tradition.', '["Passai Dai", "Kusanku", "Teaching assistance"]'::jsonb)
on conflict (organisation_id, rank_order) do nothing;
