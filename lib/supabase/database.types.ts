// Generated from the database schema: npm run db:types. Do not edit by hand.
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
      activity_events: {
        Row: {
          actor_member_id: string | null
          created_at: string
          entity_id: string | null
          group_id: string
          id: number
          kind: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_member_id?: string | null
          created_at?: string
          entity_id?: string | null
          group_id: string
          id?: never
          kind: string
          payload?: NonNullable<Json>
        }
        Update: {
          actor_member_id?: string | null
          created_at?: string
          entity_id?: string | null
          group_id?: string
          id?: never
          kind?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "my_group_balances"
            referencedColumns: ["group_id"]
          },
        ]
      }
      currencies: {
        Row: {
          code: string
          minor_units: number
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          minor_units: number
          name: string
        }
        Update: {
          code?: string
          minor_units?: number
          name?: string
        }
        Relationships: []
      }
      expense_splits: {
        Row: {
          expense_id: string
          group_id: string
          member_id: string
          percent_bp: number | null
          share_minor: number
        }
        ComputedFields: never
        Insert: {
          expense_id: string
          group_id: string
          member_id: string
          percent_bp?: number | null
          share_minor: number
        }
        Update: {
          expense_id?: string
          group_id?: string
          member_id?: string
          percent_bp?: number | null
          share_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "expense_splits_expense_id_group_id_fkey"
            columns: ["expense_id", "group_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id", "group_id"]
          },
          {
            foreignKeyName: "expense_splits_group_id_member_id_fkey"
            columns: ["group_id", "member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "expense_splits_group_id_member_id_fkey"
            columns: ["group_id", "member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount_minor: number
          category: string
          created_at: string
          created_by_member_id: string
          currency: string
          description: string
          expense_date: string
          group_id: string
          id: string
          notes: string | null
          paid_by_member_id: string
          split_method: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          category?: string
          created_at?: string
          created_by_member_id: string
          currency: string
          description: string
          expense_date?: string
          group_id: string
          id?: string
          notes?: string | null
          paid_by_member_id: string
          split_method: string
          updated_at?: string
        }
        Update: {
          amount_minor?: number
          category?: string
          created_at?: string
          created_by_member_id?: string
          currency?: string
          description?: string
          expense_date?: string
          group_id?: string
          id?: string
          notes?: string | null
          paid_by_member_id?: string
          split_method?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "expenses_group_id_created_by_member_id_fkey"
            columns: ["group_id", "created_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "expenses_group_id_created_by_member_id_fkey"
            columns: ["group_id", "created_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
          {
            foreignKeyName: "expenses_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "my_group_balances"
            referencedColumns: ["group_id"]
          },
          {
            foreignKeyName: "expenses_group_id_paid_by_member_id_fkey"
            columns: ["group_id", "paid_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "expenses_group_id_paid_by_member_id_fkey"
            columns: ["group_id", "paid_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
        ]
      }
      group_invites: {
        Row: {
          created_at: string
          created_by_member_id: string
          expires_at: string
          group_id: string
          id: string
          revoked_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_member_id: string
          expires_at?: string
          group_id: string
          id?: string
          revoked_at?: string | null
          token: string
        }
        Update: {
          created_at?: string
          created_by_member_id?: string
          expires_at?: string
          group_id?: string
          id?: string
          revoked_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_group_id_created_by_member_id_fkey"
            columns: ["group_id", "created_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "group_invites_group_id_created_by_member_id_fkey"
            columns: ["group_id", "created_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
          {
            foreignKeyName: "group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "my_group_balances"
            referencedColumns: ["group_id"]
          },
        ]
      }
      group_members: {
        Row: {
          display_name: string
          group_id: string
          id: string
          joined_at: string
          left_at: string | null
          placeholder: boolean
          role: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          display_name: string
          group_id: string
          id?: string
          joined_at?: string
          left_at?: string | null
          placeholder?: boolean
          role?: string
          user_id?: string | null
        }
        Update: {
          display_name?: string
          group_id?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          placeholder?: boolean
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "my_group_balances"
            referencedColumns: ["group_id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          cover: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          name: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover?: string | null
          created_at?: string
          created_by?: string | null
          currency: string
          id?: string
          name: string
          type?: string
          updated_at?: string
        }
        Update: {
          cover?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          name?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          default_currency: string
          display_name: string
          id: string
          locale: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          default_currency?: string
          display_name: string
          id: string
          locale?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          default_currency?: string
          display_name?: string
          id?: string
          locale?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_default_currency_fkey"
            columns: ["default_currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
      settlements: {
        Row: {
          amount_minor: number
          cancelled_at: string | null
          cancelled_by_member_id: string | null
          created_at: string
          created_by_member_id: string
          currency: string
          from_member_id: string
          group_id: string
          id: string
          note: string | null
          settled_on: string
          to_member_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          cancelled_at?: string | null
          cancelled_by_member_id?: string | null
          created_at?: string
          created_by_member_id: string
          currency: string
          from_member_id: string
          group_id: string
          id?: string
          note?: string | null
          settled_on?: string
          to_member_id: string
        }
        Update: {
          amount_minor?: number
          cancelled_at?: string | null
          cancelled_by_member_id?: string | null
          created_at?: string
          created_by_member_id?: string
          currency?: string
          from_member_id?: string
          group_id?: string
          id?: string
          note?: string | null
          settled_on?: string
          to_member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "settlements_group_id_cancelled_by_member_id_fkey"
            columns: ["group_id", "cancelled_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "settlements_group_id_cancelled_by_member_id_fkey"
            columns: ["group_id", "cancelled_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
          {
            foreignKeyName: "settlements_group_id_created_by_member_id_fkey"
            columns: ["group_id", "created_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "settlements_group_id_created_by_member_id_fkey"
            columns: ["group_id", "created_by_member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
          {
            foreignKeyName: "settlements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "my_group_balances"
            referencedColumns: ["group_id"]
          },
          {
            foreignKeyName: "settlements_group_id_from_member_id_fkey"
            columns: ["group_id", "from_member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "settlements_group_id_from_member_id_fkey"
            columns: ["group_id", "from_member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
          {
            foreignKeyName: "settlements_group_id_to_member_id_fkey"
            columns: ["group_id", "to_member_id"]
            isOneToOne: false
            referencedRelation: "group_member_balances"
            referencedColumns: ["group_id", "member_id"]
          },
          {
            foreignKeyName: "settlements_group_id_to_member_id_fkey"
            columns: ["group_id", "to_member_id"]
            isOneToOne: false
            referencedRelation: "group_members"
            referencedColumns: ["group_id", "id"]
          },
        ]
      }
    }
    Views: {
      group_feed: {
        Row: {
          actor_member_id: string | null
          amount_minor: number | null
          cancelled_at: string | null
          category: string | null
          created_at: string | null
          currency: string | null
          entity_id: string | null
          from_member_id: string | null
          group_id: string | null
          kind: string | null
          occurred_on: string | null
          payload: Json | null
          title: string | null
          to_member_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      group_member_balances: {
        Row: {
          consumed_minor: number | null
          group_id: string | null
          member_id: string | null
          net_minor: number | null
          paid_minor: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "my_group_balances"
            referencedColumns: ["group_id"]
          },
        ]
      }
      my_group_balances: {
        Row: {
          currency: string | null
          group_id: string | null
          group_name: string | null
          group_type: string | null
          member_id: string | null
          net_minor: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "groups_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Functions: {
      accept_invite: {
        Args: { p_claim_member_id?: string; p_token: string }
        Returns: string
      }
      add_placeholder_member: {
        Args: { p_group_id: string; p_name: string }
        Returns: {
          display_name: string
          group_id: string
          id: string
          joined_at: string
          left_at: string | null
          placeholder: boolean
          role: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "group_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_settlement: {
        Args: { p_id: string }
        Returns: {
          amount_minor: number
          cancelled_at: string | null
          cancelled_by_member_id: string | null
          created_at: string
          created_by_member_id: string
          currency: string
          from_member_id: string
          group_id: string
          id: string
          note: string | null
          settled_on: string
          to_member_id: string
        }
        SetofOptions: {
          from: "*"
          to: "settlements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_expense: {
        Args: {
          p_amount_minor: number
          p_category: string
          p_description: string
          p_expense_date: string
          p_group_id: string
          p_id: string
          p_notes?: string
          p_paid_by: string
          p_split_method: string
          p_splits: Json
        }
        Returns: {
          amount_minor: number
          category: string
          created_at: string
          created_by_member_id: string
          currency: string
          description: string
          expense_date: string
          group_id: string
          id: string
          notes: string | null
          paid_by_member_id: string
          split_method: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_group: {
        Args: {
          p_cover?: string
          p_currency: string
          p_name: string
          p_type: string
        }
        Returns: {
          cover: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          name: string
          type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_expense: { Args: { p_id: string }; Returns: undefined }
      delete_group: { Args: { p_group_id: string }; Returns: undefined }
      get_or_reset_invite: {
        Args: { p_group_id: string; p_reset?: boolean }
        Returns: {
          expires_at: string
          token: string
        }[]
      }
      leave_group: { Args: { p_group_id: string }; Returns: undefined }
      preview_invite: { Args: { p_token: string }; Returns: Json }
      record_settlement: {
        Args: {
          p_amount_minor: number
          p_from: string
          p_group_id: string
          p_id: string
          p_note?: string
          p_settled_on?: string
          p_to: string
        }
        Returns: {
          amount_minor: number
          cancelled_at: string | null
          cancelled_by_member_id: string | null
          created_at: string
          created_by_member_id: string
          currency: string
          from_member_id: string
          group_id: string
          id: string
          note: string | null
          settled_on: string
          to_member_id: string
        }
        SetofOptions: {
          from: "*"
          to: "settlements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remove_member: { Args: { p_member_id: string }; Returns: undefined }
      update_expense: {
        Args: {
          p_amount_minor: number
          p_category: string
          p_description: string
          p_expected_updated_at: string
          p_expense_date: string
          p_id: string
          p_notes?: string
          p_paid_by: string
          p_split_method: string
          p_splits: Json
        }
        Returns: {
          amount_minor: number
          category: string
          created_at: string
          created_by_member_id: string
          currency: string
          description: string
          expense_date: string
          group_id: string
          id: string
          notes: string | null
          paid_by_member_id: string
          split_method: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_group: {
        Args: {
          p_cover?: string
          p_currency: string
          p_group_id: string
          p_name: string
          p_type: string
        }
        Returns: {
          cover: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          name: string
          type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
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
