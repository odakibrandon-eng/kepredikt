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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      market_snapshots: {
        Row: {
          created_at: string
          id: number
          market_id: string
          yes_prob: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          market_id: string
          yes_prob: number
        }
        Update: {
          created_at?: string
          id?: number
          market_id?: string
          yes_prob?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_snapshots_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      markets: {
        Row: {
          category: string
          closes_at: string
          created_at: string
          description: string
          display_order: number
          featured: boolean
          id: string
          no_pool: number
          outcome: boolean | null
          question: string
          status: string
          traders: number
          volume: number
          yes_pool: number
        }
        ComputedFields: never
        Insert: {
          category: string
          closes_at: string
          created_at?: string
          description?: string
          display_order?: number
          featured?: boolean
          id?: string
          no_pool?: number
          outcome?: boolean | null
          question: string
          status?: string
          traders?: number
          volume?: number
          yes_pool?: number
        }
        Update: {
          category?: string
          closes_at?: string
          created_at?: string
          description?: string
          display_order?: number
          featured?: boolean
          id?: string
          no_pool?: number
          outcome?: boolean | null
          question?: string
          status?: string
          traders?: number
          volume?: number
          yes_pool?: number
        }
        Relationships: []
      }
      predictions: {
        Row: {
          created_at: string
          currency: string
          id: string
          market_id: string
          network: string | null
          odds: number
          payout_units: number | null
          potential_payout: number
          request_key: string | null
          settled_at: string | null
          side: boolean
          stake: number
          stake_units: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          market_id: string
          network?: string | null
          odds: number
          payout_units?: number | null
          potential_payout: number
          request_key?: string | null
          settled_at?: string | null
          side: boolean
          stake: number
          stake_units?: number | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          market_id?: string
          network?: string | null
          odds?: number
          payout_units?: number | null
          potential_payout?: number
          request_key?: string | null
          settled_at?: string | null
          side?: boolean
          stake?: number
          stake_units?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "predictions_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "predictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          balance: number
          bio: string | null
          created_at: string
          full_name: string | null
          id: string
          location: string | null
          points: number
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          balance?: number
          bio?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          location?: string | null
          points?: number
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          balance?: number
          bio?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          location?: string | null
          points?: number
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      solana_challenges: {
        Row: {
          address: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          message: string
          network: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          message: string
          network: string
          user_id: string
        }
        Update: {
          address?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          message?: string
          network?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solana_challenges_network_fkey"
            columns: ["network"]
            isOneToOne: false
            referencedRelation: "solana_config"
            referencedColumns: ["network"]
          },
          {
            foreignKeyName: "solana_challenges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      solana_config: {
        Row: {
          authorization_complete: boolean
          deposits_enabled: boolean
          max_units: number
          min_units: number
          mint: string
          network: string
          predictions_enabled: boolean
          treasury_address: string | null
          withdrawal_fee_units: number
          withdrawals_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          authorization_complete?: boolean
          deposits_enabled?: boolean
          max_units?: number
          min_units?: number
          mint: string
          network: string
          predictions_enabled?: boolean
          treasury_address?: string | null
          withdrawal_fee_units?: number
          withdrawals_enabled?: boolean
        }
        Update: {
          authorization_complete?: boolean
          deposits_enabled?: boolean
          max_units?: number
          min_units?: number
          mint?: string
          network?: string
          predictions_enabled?: boolean
          treasury_address?: string | null
          withdrawal_fee_units?: number
          withdrawals_enabled?: boolean
        }
        Relationships: []
      }
      solana_operation_audit: {
        Row: {
          approved_by: string | null
          created_at: string
          id: number
          operation_id: string
          signature: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          id?: never
          operation_id: string
          signature?: string | null
          status: string
          user_id: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          id?: never
          operation_id?: string
          signature?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solana_operation_audit_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "solana_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      solana_operations: {
        Row: {
          address: string
          amount_units: number
          approved_at: string | null
          approved_by: string | null
          blockhash: string | null
          completed_at: string | null
          created_at: string
          error_code: string | null
          fee_units: number
          id: string
          kind: string
          last_valid_height: number | null
          network: string
          request_key: string
          signature: string | null
          signed_transaction: string | null
          source_address: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          amount_units: number
          approved_at?: string | null
          approved_by?: string | null
          blockhash?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          fee_units?: number
          id?: string
          kind: string
          last_valid_height?: number | null
          network: string
          request_key: string
          signature?: string | null
          signed_transaction?: string | null
          source_address: string
          status?: string
          user_id: string
        }
        Update: {
          address?: string
          amount_units?: number
          approved_at?: string | null
          approved_by?: string | null
          blockhash?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          fee_units?: number
          id?: string
          kind?: string
          last_valid_height?: number | null
          network?: string
          request_key?: string
          signature?: string | null
          signed_transaction?: string | null
          source_address?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solana_operations_network_fkey"
            columns: ["network"]
            isOneToOne: false
            referencedRelation: "solana_config"
            referencedColumns: ["network"]
          },
          {
            foreignKeyName: "solana_operations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      solana_request_limits: {
        Row: {
          action: string
          requests: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          action: string
          requests?: number
          user_id: string
          window_start: string
        }
        Update: {
          action?: string
          requests?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      solana_wallets: {
        Row: {
          address: string
          network: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          network: string
          user_id: string
          verified_at?: string
        }
        Update: {
          address?: string
          network?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solana_wallets_network_fkey"
            columns: ["network"]
            isOneToOne: false
            referencedRelation: "solana_config"
            referencedColumns: ["network"]
          },
          {
            foreignKeyName: "solana_wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      usdc_entries: {
        Row: {
          account: string
          amount_units: number
          created_at: string
          id: number
          journal_id: string
          network: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account: string
          amount_units: number
          created_at?: string
          id?: never
          journal_id: string
          network: string
          user_id?: string | null
        }
        Update: {
          account?: string
          amount_units?: number
          created_at?: string
          id?: never
          journal_id?: string
          network?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usdc_entries_journal_id_fkey"
            columns: ["journal_id"]
            isOneToOne: false
            referencedRelation: "usdc_journals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usdc_entries_network_fkey"
            columns: ["network"]
            isOneToOne: false
            referencedRelation: "solana_config"
            referencedColumns: ["network"]
          },
          {
            foreignKeyName: "usdc_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      usdc_journals: {
        Row: {
          created_at: string
          event_key: string
          id: string
          kind: string
          network: string
          operation_id: string | null
          prediction_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_key: string
          id?: string
          kind: string
          network: string
          operation_id?: string | null
          prediction_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_key?: string
          id?: string
          kind?: string
          network?: string
          operation_id?: string | null
          prediction_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usdc_journals_network_fkey"
            columns: ["network"]
            isOneToOne: false
            referencedRelation: "solana_config"
            referencedColumns: ["network"]
          },
          {
            foreignKeyName: "usdc_journals_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "solana_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usdc_journals_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usdc_journals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          amount_units: number | null
          created_at: string
          currency: string
          id: string
          kind: string
          network: string | null
          prediction_id: string | null
          reference: string | null
          signature: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          amount_units?: number | null
          created_at?: string
          currency?: string
          id?: string
          kind: string
          network?: string | null
          prediction_id?: string | null
          reference?: string | null
          signature?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          amount_units?: number | null
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          network?: string | null
          prediction_id?: string | null
          reference?: string | null
          signature?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_market_ids: { Args: { _limit?: number }; Returns: string[] }
      admin_create_market: {
        Args: {
          _category: string
          _closes_at: string
          _description: string
          _publish_now: boolean
          _question: string
          _yes_chance: number
        }
        Returns: string
      }
      admin_list_predictions: {
        Args: { _limit?: number; _status?: string }
        Returns: {
          created_at: string
          id: string
          market_id: string
          odds: number
          potential_payout: number
          question: string
          settled_at: string
          side: boolean
          stake: number
          status: string
          user_email: string
          user_id: string
          user_name: string
        }[]
      }
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          balance: number
          created_at: string
          email: string
          full_name: string
          id: string
          is_admin: boolean
          lost_count: number
          open_count: number
          username: string
          won_count: number
        }[]
      }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_resolve_market: {
        Args: { _market_id: string; _outcome: boolean }
        Returns: number
      }
      get_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          balance: number
          bio: string
          created_at: string
          full_name: string
          id: string
          is_admin: boolean
          location: string
          username: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      place_prediction: {
        Args: { _market_id: string; _side: boolean; _stake: number }
        Returns: {
          created_at: string
          currency: string
          id: string
          market_id: string
          network: string | null
          odds: number
          payout_units: number | null
          potential_payout: number
          request_key: string | null
          settled_at: string | null
          side: boolean
          stake: number
          stake_units: number | null
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "predictions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_market: {
        Args: { _market_id: string; _outcome: boolean }
        Returns: number
      }
      solana_admin_operations: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          amount_units: number
          approved_at: string | null
          approved_by: string | null
          blockhash: string | null
          completed_at: string | null
          created_at: string
          error_code: string | null
          fee_units: number
          id: string
          kind: string
          last_valid_height: number | null
          network: string
          request_key: string
          signature: string | null
          signed_transaction: string | null
          source_address: string
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "solana_operations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      solana_approve_withdrawal: { Args: { _id: string }; Returns: undefined }
      solana_finalize: {
        Args: {
          _error?: string
          _id: string
          _signature: string
          _success: boolean
        }
        Returns: undefined
      }
      solana_rate_limit: {
        Args: { _action: string; _uid: string }
        Returns: undefined
      }
      solana_request: {
        Args: {
          _address: string
          _amount: number
          _key: string
          _kind: string
          _network: string
          _uid: string
        }
        Returns: {
          address: string
          amount_units: number
          approved_at: string | null
          approved_by: string | null
          blockhash: string | null
          completed_at: string | null
          created_at: string
          error_code: string | null
          fee_units: number
          id: string
          kind: string
          last_valid_height: number | null
          network: string
          request_key: string
          signature: string | null
          signed_transaction: string | null
          source_address: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "solana_operations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      solana_store_transaction: {
        Args: {
          _blockhash: string
          _height: number
          _id: string
          _raw: string
          _signature: string
        }
        Returns: undefined
      }
      solana_verify_wallet: {
        Args: { _challenge: string; _uid: string }
        Returns: undefined
      }
      usdc_balance: {
        Args: { _account: string; _network: string; _uid: string }
        Returns: number
      }
      usdc_fund_collateral: {
        Args: { _key: string; _network: string; _units: number }
        Returns: undefined
      }
      usdc_overview: { Args: { _network: string }; Returns: Json }
      usdc_place_prediction: {
        Args: {
          _key: string
          _market: string
          _network: string
          _side: boolean
          _uid: string
          _units: number
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
