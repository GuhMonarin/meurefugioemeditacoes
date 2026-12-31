CREATE TABLE public.prayer_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 person_name text NOT NULL DEFAULT '',
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
 category text NOT NULL DEFAULT 'igreja' CHECK (category IN ('pessoal','familia','igreja','saude','visita','outro')),
 notes text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'praying' CHECK (status IN ('praying','answered')),
 answered_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prayer_requests TO authenticated;
GRANT ALL ON public.prayer_requests TO service_role;
ALTER TABLE public.prayer_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY prayer_requests_select ON public.prayer_requests FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY prayer_requests_insert ON public.prayer_requests FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY prayer_requests_update ON public.prayer_requests FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY prayer_requests_delete ON public.prayer_requests FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX prayer_requests_user_status_updated_idx ON public.prayer_requests (user_id, status, updated_at DESC, id);

CREATE TABLE public.pastoral_visits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 person_name text NOT NULL CHECK (char_length(person_name) BETWEEN 1 AND 200),
 visit_type text NOT NULL DEFAULT 'familia' CHECK (visit_type IN ('familia','enfermo','idoso','interessado','afastado','outro')),
 visit_date date NOT NULL DEFAULT current_date,
 follow_up_date date,
 status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','completed')),
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pastoral_visits TO authenticated;
GRANT ALL ON public.pastoral_visits TO service_role;
ALTER TABLE public.pastoral_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY pastoral_visits_select ON public.pastoral_visits FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY pastoral_visits_insert ON public.pastoral_visits FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY pastoral_visits_update ON public.pastoral_visits FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY pastoral_visits_delete ON public.pastoral_visits FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX pastoral_visits_user_status_date_idx ON public.pastoral_visits (user_id, status, visit_date DESC, id);

CREATE TABLE public.bible_studies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 student_name text NOT NULL CHECK (char_length(student_name) BETWEEN 1 AND 200),
 series_name text NOT NULL DEFAULT '',
 current_lesson text NOT NULL DEFAULT '',
 completed_lessons integer NOT NULL DEFAULT 0 CHECK (completed_lessons >= 0),
 total_lessons integer NOT NULL DEFAULT 0 CHECK (total_lessons >= 0),
 next_meeting date,
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed')),
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bible_studies TO authenticated;
GRANT ALL ON public.bible_studies TO service_role;
ALTER TABLE public.bible_studies ENABLE ROW LEVEL SECURITY;
CREATE POLICY bible_studies_select ON public.bible_studies FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY bible_studies_insert ON public.bible_studies FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY bible_studies_update ON public.bible_studies FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY bible_studies_delete ON public.bible_studies FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX bible_studies_user_status_updated_idx ON public.bible_studies (user_id, status, updated_at DESC, id);

CREATE TABLE public.service_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
 service_type text NOT NULL DEFAULT 'sabado' CHECK (service_type IN ('sabado','quarta','domingo','especial')),
 service_date date NOT NULL DEFAULT current_date,
 preacher text NOT NULL DEFAULT '',
 elder_on_duty text NOT NULL DEFAULT '',
 worship_team text NOT NULL DEFAULT '',
 deacons text NOT NULL DEFAULT '',
 order_items text NOT NULL DEFAULT '',
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_plans TO authenticated;
GRANT ALL ON public.service_plans TO service_role;
ALTER TABLE public.service_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_plans_select ON public.service_plans FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY service_plans_insert ON public.service_plans FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY service_plans_update ON public.service_plans FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY service_plans_delete ON public.service_plans FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX service_plans_user_date_idx ON public.service_plans (user_id, service_date DESC, id);

CREATE TABLE public.board_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
 meeting_type text NOT NULL DEFAULT 'comissao' CHECK (meeting_type IN ('comissao','anciaos','outro')),
 meeting_date date NOT NULL DEFAULT current_date,
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','decided','done')),
 agenda text NOT NULL DEFAULT '',
 decisions text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.board_notes TO authenticated;
GRANT ALL ON public.board_notes TO service_role;
ALTER TABLE public.board_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY board_notes_select ON public.board_notes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY board_notes_insert ON public.board_notes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY board_notes_update ON public.board_notes FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY board_notes_delete ON public.board_notes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX board_notes_user_status_date_idx ON public.board_notes (user_id, status, meeting_date DESC, id);