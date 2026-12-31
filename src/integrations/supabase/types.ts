export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      bible_studies: {
        Row: {
          completed_lessons: number
          created_at: string
          current_lesson: string
          id: string
          next_meeting: string | null
          notes: string
          series_name: string
          status: string
          student_name: string
          total_lessons: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_lessons?: number
          created_at?: string
          current_lesson?: string
          id?: string
          next_meeting?: string | null
          notes?: string
          series_name?: string
          status?: string
          student_name: string
          total_lessons?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed_lessons?: number
          created_at?: string
          current_lesson?: string
          id?: string
          next_meeting?: string | null
          notes?: string
          series_name?: string
          status?: string
          student_name?: string
          total_lessons?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      board_notes: {
        Row: {
          agenda: string
          created_at: string
          decisions: string
          id: string
          meeting_date: string
          meeting_type: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agenda?: string
          created_at?: string
          decisions?: string
          id?: string
          meeting_date?: string
          meeting_type?: string
          status?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          agenda?: string
          created_at?: string
          decisions?: string
          id?: string
          meeting_date?: string
          meeting_type?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      church_events: {
        Row: {
          created_at: string
          elder_on_duty: string
          end_date: string | null
          event_date: string
          event_time: string
          event_type: string
          id: string
          location: string
          notes: string
          preacher: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          elder_on_duty?: string
          end_date?: string | null
          event_date: string
          event_time?: string
          event_type?: string
          id?: string
          location?: string
          notes?: string
          preacher?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          elder_on_duty?: string
          end_date?: string | null
          event_date?: string
          event_time?: string
          event_type?: string
          id?: string
          location?: string
          notes?: string
          preacher?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          content: string
          created_at: string
          favorite: boolean
          id: string
          kind: string
          reference: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          favorite?: boolean
          id?: string
          kind: string
          reference?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          content?: string
          created_at?: string
          favorite?: boolean
          id?: string
          kind?: string
          reference?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pastoral_visits: {
        Row: {
          created_at: string
          follow_up_date: string | null
          id: string
          notes: string
          person_name: string
          status: string
          updated_at: string
          user_id: string
          visit_date: string
          visit_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follow_up_date?: string | null
          id?: string
          notes?: string
          person_name: string
          status?: string
          updated_at?: string
          user_id?: string
          visit_date?: string
          visit_type?: string
        }
        Update: {
          created_at?: string
          follow_up_date?: string | null
          id?: string
          notes?: string
          person_name?: string
          status?: string
          updated_at?: string
          user_id?: string
          visit_date?: string
          visit_type?: string
        }
        Relationships: []
      }
      prayer_requests: {
        Row: {
          answered_at: string | null
          category: string
          created_at: string
          id: string
          notes: string
          person_name: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          category?: string
          created_at?: string
          id?: string
          notes?: string
          person_name?: string
          status?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          answered_at?: string | null
          category?: string
          created_at?: string
          id?: string
          notes?: string
          person_name?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      service_plans: {
        Row: {
          created_at: string
          deacons: string
          elder_on_duty: string
          id: string
          notes: string
          order_items: string
          preacher: string
          service_date: string
          service_type: string
          title: string
          updated_at: string
          user_id: string
          worship_team: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deacons?: string
          elder_on_duty?: string
          id?: string
          notes?: string
          order_items?: string
          preacher?: string
          service_date?: string
          service_type?: string
          title: string
          updated_at?: string
          user_id?: string
          worship_team?: string
        }
        Update: {
          created_at?: string
          deacons?: string
          elder_on_duty?: string
          id?: string
          notes?: string
          order_items?: string
          preacher?: string
          service_date?: string
          service_type?: string
          title?: string
          updated_at?: string
          user_id?: string
          worship_team?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
