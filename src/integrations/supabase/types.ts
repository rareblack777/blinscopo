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
      clientes: {
        Row: {
          created_at: string
          email: string | null
          id: string
          nome: string
          observacoes: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      configuracoes: {
        Row: {
          cnpj_cpf: string | null
          created_at: string
          email: string | null
          empresa: string | null
          endereco: string | null
          id: string
          logo_data_url: string | null
          nome_prestador: string | null
          telefone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnpj_cpf?: string | null
          created_at?: string
          email?: string | null
          empresa?: string | null
          endereco?: string | null
          id?: string
          logo_data_url?: string | null
          nome_prestador?: string | null
          telefone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cnpj_cpf?: string | null
          created_at?: string
          email?: string | null
          empresa?: string | null
          endereco?: string | null
          id?: string
          logo_data_url?: string | null
          nome_prestador?: string | null
          telefone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contratos: {
        Row: {
          ai_enabled: boolean
          cliente_id: string
          created_at: string
          has_watermark: boolean
          id: string
          modulos_json: NonNullable<Json>
          texto_contrato: string | null
          titulo: string
          user_id: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          ai_enabled?: boolean
          cliente_id: string
          created_at?: string
          has_watermark?: boolean
          id?: string
          modulos_json?: NonNullable<Json>
          texto_contrato?: string | null
          titulo: string
          user_id?: string
          valor_total?: number
        }
        Update: {
          ai_enabled?: boolean
          cliente_id?: string
          created_at?: string
          has_watermark?: boolean
          id?: string
          modulos_json?: NonNullable<Json>
          texto_contrato?: string | null
          titulo?: string
          user_id?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      modulos_escopo: {
        Row: {
          clausula_ia: string | null
          created_at: string
          descricao: string | null
          id: string
          titulo: string
          user_id: string
          valor_padrao: number
        }
        ComputedFields: never
        Insert: {
          clausula_ia?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          titulo: string
          user_id?: string
          valor_padrao?: number
        }
        Update: {
          clausula_ia?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          titulo?: string
          user_id?: string
          valor_padrao?: number
        }
        Relationships: []
      }
      pagamentos: {
        Row: {
          checkout_url: string | null
          created_at: string
          credits_granted: number
          id: string
          last_check_at: string | null
          metodo: string
          mp_payment_id: string | null
          mp_preapproval_id: string | null
          next_payment_date: string | null
          paid_at: string | null
          pix_expires_at: string | null
          pix_qr_base64: string | null
          pix_qr_code: string | null
          produto: string
          status: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          checkout_url?: string | null
          created_at?: string
          credits_granted?: number
          id?: string
          last_check_at?: string | null
          metodo: string
          mp_payment_id?: string | null
          mp_preapproval_id?: string | null
          next_payment_date?: string | null
          paid_at?: string | null
          pix_expires_at?: string | null
          pix_qr_base64?: string | null
          pix_qr_code?: string | null
          produto: string
          status?: string
          user_id: string
          valor: number
        }
        Update: {
          checkout_url?: string | null
          created_at?: string
          credits_granted?: number
          id?: string
          last_check_at?: string | null
          metodo?: string
          mp_payment_id?: string | null
          mp_preapproval_id?: string | null
          next_payment_date?: string | null
          paid_at?: string | null
          pix_expires_at?: string | null
          pix_qr_base64?: string | null
          pix_qr_code?: string | null
          produto?: string
          status?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avulso_credits: number
          contracts_generated_count: number
          contracts_period_start: string
          created_at: string
          email: string | null
          id: string
          plan_type: string
          pro_until: string | null
        }
        ComputedFields: never
        Insert: {
          avulso_credits?: number
          contracts_generated_count?: number
          contracts_period_start?: string
          created_at?: string
          email?: string | null
          id: string
          plan_type?: string
          pro_until?: string | null
        }
        Update: {
          avulso_credits?: number
          contracts_generated_count?: number
          contracts_period_start?: string
          created_at?: string
          email?: string | null
          id?: string
          plan_type?: string
          pro_until?: string | null
        }
        Relationships: []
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
      vip_courtesies: {
        Row: {
          granted_at: string
          granted_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vip_courtesies_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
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
      fulfil_pagamento: {
        Args: { _id: string; _mp_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      refund_pagamento: {
        Args: { _id: string; _mp_id: string }
        Returns: boolean
      }
      sync_preapproval: {
        Args: {
          _id: string
          _next_payment_date: string
          _preapproval_id: string
          _status: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
