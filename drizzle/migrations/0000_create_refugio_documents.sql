CREATE TABLE public.documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 kind text NOT NULL CHECK (kind IN ('meditation','sermon')),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
 reference text NOT NULL DEFAULT '',
 content text NOT NULL DEFAULT '',
 favorite boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY documents_select ON public.documents FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY documents_insert ON public.documents FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY documents_update ON public.documents FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY documents_delete ON public.documents FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX documents_user_updated_idx ON public.documents (user_id, updated_at DESC, id);
CREATE INDEX documents_user_kind_idx ON public.documents (user_id, kind, updated_at DESC, id);