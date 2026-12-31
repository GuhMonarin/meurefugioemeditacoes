CREATE TABLE public.church_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
 event_type text NOT NULL DEFAULT 'escala' CHECK (event_type IN ('escala','evento','sabado_especial','santa_ceia','semana_oracao','reuniao','outro')),
 event_date date NOT NULL,
 end_date date,
 event_time text NOT NULL DEFAULT '',
 preacher text NOT NULL DEFAULT '',
 elder_on_duty text NOT NULL DEFAULT '',
 location text NOT NULL DEFAULT '',
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.church_events TO authenticated;
GRANT ALL ON public.church_events TO service_role;
ALTER TABLE public.church_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY church_events_select ON public.church_events FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY church_events_insert ON public.church_events FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY church_events_update ON public.church_events FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY church_events_delete ON public.church_events FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX church_events_user_event_date_idx ON public.church_events (user_id, event_date ASC, id);